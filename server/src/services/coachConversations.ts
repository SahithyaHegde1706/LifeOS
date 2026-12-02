import { Types } from "mongoose";
import CoachConversation from "../models/coach-conversation.model.js";

export const MAX_STORED_MESSAGES = 80;
export const MAX_CONTEXT_MESSAGES = 12;
export type StoredCoachMessage = { role: "user" | "assistant"; content: string; createdAt: Date };
export type StoredConversation = { id: string; title: string; updatedAt: Date; messages: StoredCoachMessage[] };

export interface CoachConversationRepository {
  list(userId: string): Promise<StoredConversation[]>;
  find(userId: string, conversationId: string): Promise<StoredConversation | null>;
  create(userId: string, title: string, messages: StoredCoachMessage[]): Promise<StoredConversation>;
  append(userId: string, conversationId: string, messages: StoredCoachMessage[]): Promise<StoredConversation | null>;
}

export function conversationScope(userId: string, conversationId?: string) {
  return {
    user: new Types.ObjectId(userId),
    ...(conversationId ? { _id: new Types.ObjectId(conversationId) } : {}),
  };
}

function toStored(value: { _id: Types.ObjectId; title: string; updatedAt: Date; messages: { role: string; content: string; createdAt: Date }[] }): StoredConversation {
  return {
    id: String(value._id),
    title: value.title,
    updatedAt: value.updatedAt,
    messages: value.messages.map((message) => ({ role: message.role as "user" | "assistant", content: message.content, createdAt: message.createdAt })),
  };
}

export const mongoCoachConversationRepository: CoachConversationRepository = {
  async list(userId) {
    const records = await CoachConversation.find(conversationScope(userId)).sort({ updatedAt: -1 }).limit(20).select("title updatedAt messages").lean();
    return records.map((record) => ({
      id: String(record._id),
      title: record.title,
      updatedAt: record.updatedAt,
      messages: [],
    }));
  },
  async find(userId, conversationId) {
    const record = await CoachConversation.findOne(conversationScope(userId, conversationId)).select("title updatedAt messages").lean();
    return record ? toStored(record as never) : null;
  },
  async create(userId, title, messages) {
    const record = await CoachConversation.create({ user: new Types.ObjectId(userId), title, messages });
    return toStored(record.toObject() as never);
  },
  async append(userId, conversationId, messages) {
    const record = await CoachConversation.findOneAndUpdate(
      conversationScope(userId, conversationId),
      { $push: { messages: { $each: messages, $slice: -MAX_STORED_MESSAGES } } },
      { returnDocument: "after", runValidators: true },
    );
    return record ? toStored(record.toObject() as never) : null;
  },
};

export function selectConversationContext(messages: StoredCoachMessage[]): { role: "user" | "assistant"; content: string }[] {
  const selected = messages.slice(-MAX_CONTEXT_MESSAGES);
  if (selected[0]?.role === "assistant") selected.shift();
  return selected.map(({ role, content }) => ({ role, content }));
}
