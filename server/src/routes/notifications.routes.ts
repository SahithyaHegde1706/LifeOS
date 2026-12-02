import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { generateReminderNotifications, isValidTimeZone, mongoNotificationRepository, type NotificationRepository } from "../services/notifications.js";
import { isValidId } from "./api.utils.js";

type NotificationRouteDependencies = {
  repository?: NotificationRepository;
  generate?: (userId: string, timezone: string) => Promise<void>;
  now?: () => Date;
};

export function createNotificationsRouter(dependencies: NotificationRouteDependencies = {}) {
  const router = Router();
  const repository = dependencies.repository ?? mongoNotificationRepository;
  const generate = dependencies.generate ?? ((userId, timezone) => generateReminderNotifications(userId, timezone, dependencies.now?.()));
  const now = dependencies.now ?? (() => new Date());
  router.use(requireAuth);

  function timezoneFrom(request: import("express").Request): string | undefined {
    const timezone = request.query.timezone;
    return isValidTimeZone(timezone) ? timezone : undefined;
  }

  router.get("/", async (request, response) => {
    const timezone = timezoneFrom(request);
    if (!timezone) {
      response.status(400).json({ success: false, message: "Provide a valid IANA timezone" });
      return;
    }
    const userId = request.auth!.userId;
    await generate(userId, timezone);
    const data = await repository.list(userId);
    response.json({ success: true, data });
  });

  router.get("/unread-count", async (request, response) => {
    const timezone = timezoneFrom(request);
    if (!timezone) {
      response.status(400).json({ success: false, message: "Provide a valid IANA timezone" });
      return;
    }
    const userId = request.auth!.userId;
    await generate(userId, timezone);
    response.json({ success: true, data: { count: await repository.unreadCount(userId) } });
  });

  router.post("/read-all", async (request, response) => {
    const count = await repository.markAllRead(request.auth!.userId, now());
    response.json({ success: true, data: { markedRead: count } });
  });

  router.patch("/:id/read", async (request, response) => {
    if (!isValidId(request.params.id)) {
      response.status(404).json({ success: false, message: "Notification not found" });
      return;
    }
    const item = await repository.markRead(request.auth!.userId, request.params.id);
    if (!item) {
      response.status(404).json({ success: false, message: "Notification not found" });
      return;
    }
    response.json({ success: true, data: item });
  });

  return router;
}

const notificationsRoutes = createNotificationsRouter();
export default notificationsRoutes;
