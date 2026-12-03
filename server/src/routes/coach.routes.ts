import { Router, type Request, type RequestHandler, type Response } from "express";
import { isRecord, isValidDateKey, isValidId } from "./api.utils.js";
import type { CoachContext } from "../services/coachContext.js";
import { coachContextPrompt, loadCoachContext } from "../services/coachContext.js";
import {
  mongoCoachConversationRepository,
  selectConversationContext,
  type CoachConversationRepository,
  type StoredCoachMessage,
} from "../services/coachConversations.js";
import { CoachServiceError, GeminiProvider } from "../services/gemini.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const messageLimit = 2000;
const rateLimit = 12;
const rateWindowMs = 10 * 60 * 1000;

type CoachProvider = Pick<GeminiProvider, "createSummary" | "createReply"> & { isConfigured?: boolean };
type CoachRouteDependencies = {
  authenticate?: RequestHandler;
  conversations?: CoachConversationRepository;
  provider?: CoachProvider;
  loadContext?: (userId: string, today: string) => Promise<CoachContext>;
  now?: () => Date;
};

function cleanMessage(value: string): string {
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
}

function errorResponse(error: unknown, response: Response): void {
  if (error instanceof CoachServiceError) {
    response.status(error.status).json({ success: false, message: error.message });
    return;
  }
  throw error;
}

function createClientDisconnectSignal(request: Request, response: Response) {
  const controller = new AbortController();
  const abort = () => controller.abort(new DOMException("Client disconnected", "AbortError"));
  const onResponseClose = () => {
    // `close` also fires after a normal response; only an unfinished response means disconnect.
    if (!response.writableEnded) abort();
  };
  request.once("aborted", abort);
  response.once("close", onResponseClose);
  if (request.aborted || (response.destroyed && !response.writableEnded)) abort();

  return {
    signal: controller.signal,
    cleanup: () => {
      request.removeListener("aborted", abort);
      response.removeListener("close", onResponseClose);
    },
  };
}

export function createCoachRouter(dependencies: CoachRouteDependencies = {}) {
  const router = Router();
  const repository = dependencies.conversations ?? mongoCoachConversationRepository;
  const provider = dependencies.provider ?? new GeminiProvider();
  const getContext = dependencies.loadContext ?? loadCoachContext;
  const now = dependencies.now ?? (() => new Date());
  const limits = new Map<string, { start: number; count: number }>();
  const authenticate = dependencies.authenticate;
  if (authenticate) router.use(authenticate);
  else {
    // The production router always uses the session middleware.
    throw new Error("createCoachRouter requires an authentication middleware");
  }

  function allowAiRequest(userId: string, response: import("express").Response): boolean {
    const timestamp = now().getTime();
    const current = limits.get(userId);
    if (!current || timestamp - current.start >= rateWindowMs) {
      limits.set(userId, { start: timestamp, count: 1 });
      return true;
    }
    if (current.count >= rateLimit) {
      response.setHeader("Retry-After", String(Math.max(1, Math.ceil((rateWindowMs - (timestamp - current.start)) / 1000))));
      response.status(429).json({ success: false, message: "The AI coach request limit was reached. Please try again later." });
      return false;
    }
    current.count += 1;
    return true;
  }

  router.get("/summary", async (request, response) => {
    const today = request.query.today;
    if (!isValidDateKey(today)) {
      response.status(400).json({ success: false, message: "A valid local date is required" });
      return;
    }
    const userId = request.auth!.userId;
    if (!allowAiRequest(userId, response)) return;
    if (provider.isConfigured === false) {
      response.status(503).json({ success: false, message: "AI coaching is not configured on the server yet." });
      return;
    }
    const context = await getContext(userId, today);
    const clientDisconnect = createClientDisconnectSignal(request, response);
    try {
      const generated = await provider.createSummary(coachContextPrompt(context), clientDisconnect.signal);
      if (!clientDisconnect.signal.aborted) {
        response.json({ success: true, data: { ...generated, snapshot: context.snapshot, activity: context.activity, habits: context.habits, goals: context.goals, todayTasks: context.todayTasks, asOf: context.asOf } });
      }
    } catch (error) {
      if (!clientDisconnect.signal.aborted) errorResponse(error, response);
    } finally {
      clientDisconnect.cleanup();
    }
  });

  router.get("/conversations", async (request, response) => {
    const userId = request.auth!.userId;
    const conversations = await repository.list(userId);
    response.json({ success: true, data: conversations.map(({ id, title, updatedAt }) => ({ id, title, updatedAt })) });
  });

  router.get("/conversations/:id", async (request, response) => {
    if (!isValidId(request.params.id)) {
      response.status(404).json({ success: false, message: "Conversation not found" });
      return;
    }
    const conversation = await repository.find(request.auth!.userId, request.params.id);
    if (!conversation) {
      response.status(404).json({ success: false, message: "Conversation not found" });
      return;
    }
    response.json({ success: true, data: conversation });
  });

  router.post("/chat", async (request, response) => {
    const body: unknown = request.body;
    if (!isRecord(body) || Object.keys(body).some((key) => !["message", "today", "conversationId"].includes(key)) ||
      typeof body.message !== "string" || !body.message.trim() || body.message.length > messageLimit ||
      (body.today !== undefined && !isValidDateKey(body.today)) ||
      (body.conversationId !== undefined && (typeof body.conversationId !== "string" || !isValidId(body.conversationId)))) {
      response.status(400).json({ success: false, message: "Provide a message up to 2,000 characters and a valid local date" });
      return;
    }
    const userId = request.auth!.userId;
    if (!allowAiRequest(userId, response)) return;
    if (provider.isConfigured === false) {
      response.status(503).json({ success: false, message: "AI coaching is not configured on the server yet." });
      return;
    }
    const message = cleanMessage(body.message);
    if (!message) {
      response.status(400).json({ success: false, message: "Message cannot be empty" });
      return;
    }
    const today = typeof body.today === "string" ? body.today : now().toISOString().slice(0, 10);
    let conversation = null;
    if (typeof body.conversationId === "string") {
      conversation = await repository.find(userId, body.conversationId);
      if (!conversation) {
        response.status(404).json({ success: false, message: "Conversation not found" });
        return;
      }
    }
    const context = await getContext(userId, today);
    const history = conversation ? selectConversationContext(conversation.messages) : [];
    const clientDisconnect = createClientDisconnectSignal(request, response);
    try {
      const reply = await provider.createReply(coachContextPrompt(context), history, message, clientDisconnect.signal);
      const createdAt = now();
      const newMessages: StoredCoachMessage[] = [
        { role: "user", content: message, createdAt },
        { role: "assistant", content: reply, createdAt },
      ];
      const saved = conversation
        ? await repository.append(userId, conversation.id, newMessages)
        : await repository.create(userId, message.slice(0, 80), newMessages);
      if (!saved) {
        response.status(404).json({ success: false, message: "Conversation not found" });
        return;
      }
      if (!clientDisconnect.signal.aborted) {
        response.json({ success: true, data: { reply, conversation: { id: saved.id, title: saved.title, updatedAt: saved.updatedAt }, messages: saved.messages } });
      }
    } catch (error) {
      if (!clientDisconnect.signal.aborted) errorResponse(error, response);
    } finally {
      clientDisconnect.cleanup();
    }
  });

  return router;
}

const coachRoutes = createCoachRouter({ authenticate: requireAuth });
export default coachRoutes;
