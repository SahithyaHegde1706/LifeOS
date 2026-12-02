import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { ApiError, apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import AppIcon, { type AppIconName } from "./AppIcon";

type NotificationType = "habit_reminder" | "goal_upcoming" | "goal_overdue" | "planner_task";
type RelatedType = "Habit" | "Goal" | "PlannerTask";
type NotificationItem = {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedEntity: { type: RelatedType; id: string };
  isRead: boolean;
  createdAt: string;
  scheduledFor?: string;
};
type NotificationLayoutContext = { refreshUnreadCount?: () => Promise<void> };

const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseItems(value: unknown): NotificationItem[] {
  if (!isRecord(value) || value.success !== true || !Array.isArray(value.data) || !value.data.every((item) =>
    isRecord(item) && typeof item.id === "string" && typeof item.title === "string" && typeof item.message === "string" &&
    typeof item.isRead === "boolean" && typeof item.createdAt === "string" &&
    ["habit_reminder", "goal_upcoming", "goal_overdue", "planner_task"].includes(String(item.type)) &&
    isRecord(item.relatedEntity) && ["Habit", "Goal", "PlannerTask"].includes(String(item.relatedEntity.type)) && typeof item.relatedEntity.id === "string")) {
    throw new Error("The server returned an invalid notification response.");
  }
  return value.data as NotificationItem[];
}

function typeLabel(type: NotificationType): string {
  if (type === "habit_reminder") return "Habit reminder";
  if (type === "goal_upcoming") return "Upcoming goal";
  if (type === "goal_overdue") return "Overdue goal";
  return "Planner reminder";
}

function typeIcon(type: NotificationType): AppIconName {
  if (type === "habit_reminder") return "habits";
  if (type === "goal_upcoming" || type === "goal_overdue") return "goals";
  return "calendar";
}

function formatTimestamp(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Recently" : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export default function NotificationsPage() {
  const { expireSession } = useAuth();
  const outletContext = useOutletContext<NotificationLayoutContext | undefined>();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [retry, setRetry] = useState(0);
  const [markingId, setMarkingId] = useState("");
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiRequest(`/notifications?timezone=${encodeURIComponent(timezone())}`)
      .then(parseItems)
      .then((data) => { if (active) setItems(data); })
      .catch((requestError: unknown) => {
        if (!active) return;
        setError(requestError instanceof ApiError ? requestError.message : requestError instanceof Error ? requestError.message : "Notifications could not be loaded. Please retry.");
        if (requestError instanceof ApiError && requestError.status === 401) expireSession();
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [expireSession, retry]);

  useEffect(() => {
    const refresh = () => setRetry((value) => value + 1);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 5 * 60 * 1000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(interval); window.removeEventListener("focus", refresh); };
  }, []);

  const refreshCount = outletContext?.refreshUnreadCount ?? (async () => undefined);
  const unreadCount = items.filter((item) => !item.isRead).length;

  const markRead = async (id: string) => {
    setActionError("");
    setMarkingId(id);
    try {
      await apiRequest(`/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" });
      setItems((current) => current.map((item) => item.id === id ? { ...item, isRead: true } : item));
      await refreshCount();
    } catch (requestError) {
      setActionError(requestError instanceof ApiError ? requestError.message : "Could not update this notification. Please retry.");
      if (requestError instanceof ApiError && requestError.status === 401) expireSession();
    } finally {
      setMarkingId("");
    }
  };

  const markAllRead = async () => {
    setActionError("");
    setMarkingAll(true);
    try {
      await apiRequest("/notifications/read-all", { method: "POST" });
      setItems((current) => current.map((item) => ({ ...item, isRead: true })));
      await refreshCount();
    } catch (requestError) {
      setActionError(requestError instanceof ApiError ? requestError.message : "Could not update notifications. Please retry.");
      if (requestError instanceof ApiError && requestError.status === 401) expireSession();
    } finally {
      setMarkingAll(false);
    }
  };

  if (loading && items.length === 0) return <div className="notifications-feedback" role="status">Loading your notifications…</div>;
  if (error && items.length === 0) return <div className="notifications-feedback" role="alert"><p>{error}</p><button type="button" className="button button-quiet button-small" onClick={() => setRetry((value) => value + 1)}>Retry</button></div>;

  return (
    <section className="notifications-page" aria-labelledby="notifications-title">
      <header className="notifications-page-heading">
        <div><span className="app-kicker">YOUR NEXT STEPS, AT THE RIGHT TIME</span><h2 id="notifications-title">Notifications</h2><p>Reminders from your habits, goals, and daily plan.</p></div>
        <button type="button" className="button button-quiet button-small" onClick={() => void markAllRead()} disabled={unreadCount === 0 || markingAll || Boolean(markingId)}>
          {markingAll ? "Marking…" : "Mark all as read"}
        </button>
      </header>
      <p className="notifications-delivery-note">Reminder checks run when LifeOS is open. Background delivery is not enabled.</p>
      {error && <p className="notifications-action-error" role="alert">{error} <button type="button" className="notification-retry-link" onClick={() => setRetry((value) => value + 1)}>Retry</button></p>}
      {actionError && <p className="notifications-action-error" role="alert">{actionError}</p>}
      {items.length === 0 ? (
        <div className="notifications-empty"><span className="notifications-empty-icon"><AppIcon name="notifications" size={20} /></span><h3>You’re all caught up</h3><p>Habit, goal, and planner reminders will appear here when they’re due.</p></div>
      ) : (
        <div className="notifications-list" aria-label="Notification list">
          {items.map((item) => (
            <article className={`notification-card${item.isRead ? " notification-card-read" : ""}`} key={item.id}>
              <span className={`notification-type-icon notification-type-${item.type}`}><AppIcon name={typeIcon(item.type)} size={16} /></span>
              <div className="notification-content"><div className="notification-card-heading"><span>{typeLabel(item.type)}</span><time dateTime={item.createdAt}>{formatTimestamp(item.createdAt)}</time></div><h3>{item.title}</h3><p>{item.message}</p></div>
              {!item.isRead && <button type="button" className="notification-mark-read" onClick={() => void markRead(item.id)} disabled={markingAll || markingId === item.id} aria-label={`Mark ${item.title} as read`}>{markingId === item.id ? "Saving…" : "Mark read"}</button>}
              {!item.isRead && <span className="notification-unread-dot" aria-label="Unread" />}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
