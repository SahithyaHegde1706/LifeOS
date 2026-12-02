import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { localDateKey } from "../analytics/analyticsData";
import AppIcon from "./AppIcon";

type Recommendation = { title: string; category: string; reasoning: string; action: string };
type CoachHabit = { title: string; consistencyPercent: number | null; completedOccurrences: number; expectedOccurrences: number; currentStreak: number; frequency: string; completedToday: boolean; scheduledToday: boolean };
type CoachGoal = { title: string; priority: string; targetDate: string; daysUntilDeadline: number; progressPercent: number; milestonesCompleted: number; milestonesTotal: number };
type CoachTask = { title: string; category: string; priority: string; startTime: string; endTime: string; isCompleted: boolean };
type CoachSnapshot = { completedTasks: number; pendingTasks: number; completedHabitsToday: number; scheduledHabitsToday: number; activeGoals: number; goalsDueWithinSevenDays: number };
type Summary = { overview: string; priorities: string[]; recommendations: Recommendation[]; snapshot: CoachSnapshot; activity: { recordedTodayCount: number; recordedTodayMinutes: number; recordedMinutes: number; recordedCount: number; recentEntries: { date: string; title: string; category: string; minutes: number }[] }; habits: CoachHabit[]; goals: CoachGoal[]; todayTasks: CoachTask[]; asOf: string };
type CoachMessage = { role: "user" | "assistant"; content: string; createdAt: string };
type Conversation = { id: string; title: string; updatedAt: string; messages?: CoachMessage[] };

const promptIdeas = ["What should I prioritize today?", "Which habits could use attention?", "How can I make progress on my active goals?", "Where did I spend most of my recorded time?"];
const localToday = () => localDateKey(new Date());

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unwrapData(value: unknown): unknown {
  if (!isRecord(value) || value.success !== true || !("data" in value)) throw new Error("The server returned an invalid AI Coach response.");
  return value.data;
}

function validateSummary(value: unknown): Summary {
  if (!isRecord(value) || typeof value.overview !== "string" || !Array.isArray(value.priorities) ||
      !Array.isArray(value.recommendations) || !isRecord(value.snapshot) || !isRecord(value.activity) ||
      !Array.isArray(value.habits) || !Array.isArray(value.goals) || !Array.isArray(value.todayTasks) || typeof value.asOf !== "string") {
    throw new Error("The server returned an invalid AI Coach summary.");
  }
  return value as unknown as Summary;
}

function validateConversation(value: unknown): Conversation {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.title !== "string" || typeof value.updatedAt !== "string") {
    throw new Error("The server returned an invalid conversation.");
  }
  return value as unknown as Conversation;
}

function validateMessages(value: unknown): CoachMessage[] {
  if (!Array.isArray(value) || !value.every((item) => isRecord(item) && (item.role === "user" || item.role === "assistant") && typeof item.content === "string" && typeof item.createdAt === "string")) {
    throw new Error("The server returned an invalid conversation history.");
  }
  return value as CoachMessage[];
}

function formatMinutes(minutes: number) {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const remainder = total % 60;
  return hours ? `${hours}h ${remainder}m` : `${remainder}m`;
}

function formatDeadline(days: number, date: string) {
  if (days < 0) return `Overdue · ${date}`;
  if (days === 0) return `Due today · ${date}`;
  if (days === 1) return `Due tomorrow · ${date}`;
  return `Due in ${days} days · ${date}`;
}

export default function CoachPage() {
  const { expireSession } = useAuth();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState("");
  const [summaryAttempt, setSummaryAttempt] = useState(0);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const messagesEnd = useRef<HTMLDivElement | null>(null);
  const sessionExpired = useRef(false);
  const expireUnauthorized = (error: unknown) => {
    if (error instanceof ApiError && error.status === 401 && !sessionExpired.current) {
      sessionExpired.current = true;
      expireSession();
    }
  };

  useEffect(() => {
    let active = true;
    setSummaryLoading(true);
    setSummaryError("");
    apiRequest(`/coach/summary?today=${encodeURIComponent(localToday())}`)
      .then((result) => { if (active) setSummary(validateSummary(unwrapData(result))); })
      .catch((error: unknown) => {
        if (!active) return;
        setSummaryError(error instanceof Error ? error.message : "AI summary is unavailable. Please retry.");
        expireUnauthorized(error);
      })
      .finally(() => { if (active) setSummaryLoading(false); });
    return () => { active = false; };
  }, [expireSession, summaryAttempt]);

  useEffect(() => {
    let active = true;
    apiRequest("/coach/conversations")
      .then((result) => {
        const data = unwrapData(result);
        if (!Array.isArray(data)) throw new Error("The server returned an invalid conversation list.");
        if (active) setConversations(data.map(validateConversation));
      })
      .catch((error: unknown) => {
        if (!active) return;
        setHistoryError(error instanceof Error ? error.message : "Conversation history is unavailable.");
        expireUnauthorized(error);
      });
    return () => { active = false; };
  }, [expireSession]);

  useEffect(() => { messagesEnd.current?.scrollIntoView?.({ behavior: "smooth", block: "end" }); }, [messages]);

  const loadConversation = async (conversationId: string) => {
    setSelectedId(conversationId);
    setMessages([]);
    setHistoryLoading(true);
    setHistoryError("");
    setChatError("");
    try {
      const result = unwrapData(await apiRequest(`/coach/conversations/${encodeURIComponent(conversationId)}`));
      if (!isRecord(result)) throw new Error("The server returned an invalid conversation.");
      setMessages(validateMessages(result.messages));
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : "Conversation could not be loaded.");
      expireUnauthorized(error);
    } finally {
      setHistoryLoading(false);
    }
  };

  const startConversation = () => {
    setSelectedId("");
    setMessages([]);
    setHistoryError("");
    setChatError("");
    setMessage("");
  };

  const submitMessage = async (event: FormEvent) => {
    event.preventDefault();
    const clean = message.trim();
    if (!clean || sending) return;
    setSending(true);
    setChatError("");
    try {
      const result = unwrapData(await apiRequest("/coach/chat", {
        method: "POST",
        body: { message: clean, today: localToday(), ...(selectedId ? { conversationId: selectedId } : {}) },
      }));
      if (!isRecord(result) || !isRecord(result.conversation)) throw new Error("The server returned an invalid coach reply.");
      const conversation = validateConversation(result.conversation);
      const nextMessages = validateMessages(result.messages);
      if (typeof result.reply !== "string") throw new Error("The server returned an invalid coach reply.");
      setSelectedId(conversation.id);
      setMessages(nextMessages);
      setConversations((current) => [conversation, ...current.filter((item) => item.id !== conversation.id)].slice(0, 20));
      setMessage("");
    } catch (error) {
      setChatError(error instanceof Error ? error.message : "The coach could not reply. Please try again.");
      expireUnauthorized(error);
    } finally {
      setSending(false);
    }
  };

  const recentPriorityGoals = summary?.goals.filter((goal) => goal.daysUntilDeadline <= 7).slice(0, 4) ?? [];
  const hasCoachData = Boolean(summary && (summary.activity.recordedCount || summary.habits.length || summary.goals.length || summary.todayTasks.length));

  return (
    <div className="coach-page">
      <div className="coach-preview-notice coach-live-notice"><span className="sample-indicator" /><strong>Connected to your LifeOS data</strong><span>AI guidance is generated from your records. Nothing is changed automatically.</span></div>
      <header className="coach-page-heading"><div><span className="app-kicker">THOUGHTFUL GUIDANCE, GROUNDED IN YOUR GOALS</span><h2>AI Life Coach</h2><p>Reflect on your routines, find a next step, and keep moving at your own pace.</p></div><span className="coach-preview-badge"><AppIcon name="spark" size={14} /> Gemini AI</span></header>

      <section className="coach-daily-section" aria-labelledby="coach-daily-title">
        <div className="coach-section-heading"><div><span className="app-kicker">YOUR RECORDS · {localToday()}</span><h3 id="coach-daily-title">Your day, in perspective</h3></div><span className="coach-sample-tag">ACTUAL RECORDS + AI GUIDANCE</span></div>
        {summaryLoading && <div className="coach-feedback" role="status">Preparing your personalized daily summary…</div>}
        {!summaryLoading && summaryError && <div className="coach-feedback coach-feedback-error" role="alert"><span>{summaryError}</span><button className="button button-quiet button-small" onClick={() => setSummaryAttempt((attempt) => attempt + 1)}>Retry summary</button></div>}
        {!summaryLoading && !summaryError && summary && <>
          <div className="coach-summary-grid">
            <article className="coach-summary-card"><span className="coach-summary-icon coach-color-blue"><AppIcon name="clock" size={16} /></span><div><span>Recorded activity today</span><strong>{formatMinutes(summary.activity.recordedTodayMinutes)}</strong></div></article>
            <article className="coach-summary-card"><span className="coach-summary-icon coach-color-violet"><AppIcon name="check" size={16} /></span><div><span>Planner tasks done</span><strong>{summary.snapshot.completedTasks} / {summary.snapshot.completedTasks + summary.snapshot.pendingTasks}</strong></div></article>
            <article className="coach-summary-card"><span className="coach-summary-icon coach-color-green"><AppIcon name="habits" size={16} /></span><div><span>Habits completed today</span><strong>{summary.snapshot.completedHabitsToday} / {summary.snapshot.scheduledHabitsToday}</strong></div></article>
            <article className="coach-summary-card"><span className="coach-summary-icon coach-color-pink"><AppIcon name="goals" size={16} /></span><div><span>Goals due within a week</span><strong>{summary.snapshot.goalsDueWithinSevenDays}</strong></div></article>
          </div>
          {!hasCoachData && <p className="coach-empty-state">There isn’t enough LifeOS history yet for a detailed pattern. Add activities, habits, goals, or planner tasks and your summaries will grow with your records.</p>}
          <article className="coach-overview-card"><div className="coach-section-heading"><div><span className="app-kicker">GEMINI SUMMARY</span><h4>Today’s overview</h4></div></div><p>{summary.overview}</p>{summary.priorities.length > 0 && <><strong className="coach-subheading">Suggested priorities</strong><ol className="coach-priority-list">{summary.priorities.map((priority, index) => <li key={`${index}-${priority}`}>{priority}</li>)}</ol></>}</article>
          <article className="coach-overview-card coach-today-tasks"><div className="coach-section-heading"><div><span className="app-kicker">TODAY’S RECORDS</span><h4>Activities and planner tasks</h4></div></div><ul>{summary.activity.recentEntries.filter((activity) => activity.date === summary.asOf).slice(0, 5).map((activity, index) => <li key={`activity-${index}`}><span><i>◦</i>{activity.title}</span><small>{activity.category} · {formatMinutes(activity.minutes)} recorded</small></li>)}{summary.todayTasks.slice(0, 5).map((task, index) => <li key={`task-${index}`}><span className={task.isCompleted ? "is-complete" : ""}><i>{task.isCompleted ? "✓" : "·"}</i>{task.title}</span><small>{task.startTime} · {task.priority}{task.isCompleted ? " · completed" : " · pending"}</small></li>)}</ul>{!summary.activity.recordedTodayCount && !summary.todayTasks.length && <p>No activities or planner tasks are recorded for today.</p>}</article>
        </>}
      </section>

      <section className="coach-recommendations-section" aria-labelledby="coach-recommendations-title">
        <div className="coach-section-heading"><div><span className="app-kicker">SMALL, PRACTICAL IDEAS</span><h3 id="coach-recommendations-title">Recommendations</h3></div><span className="coach-sample-tag">PERSONALIZED BY GEMINI</span></div>
        {summary?.recommendations.length ? <div className="coach-recommendation-grid">{summary.recommendations.map((recommendation, index) => <article className="coach-recommendation-card" key={`${recommendation.title}-${index}`}><div className="coach-recommendation-top"><span className="coach-recommendation-icon coach-color-violet"><AppIcon name={recommendation.category === "Habits" ? "habits" : recommendation.category === "Goals" ? "goals" : recommendation.category === "Learning" ? "analytics" : "activities"} size={16} /></span><span className="coach-category-label">{recommendation.category}</span></div><h4>{recommendation.title}</h4><p>{recommendation.reasoning}</p><div className="coach-suggested-action"><span>A POSSIBLE NEXT STEP</span><strong>{recommendation.action}</strong></div></article>)}</div> : !summaryLoading && !summaryError ? <p className="coach-empty-state">No recommendations were generated from the available records.</p> : null}
      </section>

      <section className="coach-insights-grid" aria-label="Habit and goal context">
        <article className="coach-panel" aria-labelledby="coach-goal-title"><div className="coach-section-heading"><div><span className="app-kicker">UPCOMING DEADLINES</span><h3 id="coach-goal-title">Goals needing attention</h3></div><span className="coach-panel-icon"><AppIcon name="goals" size={16} /></span></div>
          {summaryLoading ? <p className="coach-panel-intro">Loading active goals…</p> : recentPriorityGoals.length ? <div className="coach-goal-list">{recentPriorityGoals.map((goal) => <div className="coach-goal-row" key={goal.title}><div className="coach-goal-row-heading"><strong>{goal.title}</strong><span>{goal.progressPercent}%</span></div><div className="coach-progress-track"><i style={{ width: `${goal.progressPercent}%` }} /></div><p>{formatDeadline(goal.daysUntilDeadline, goal.targetDate)} · {goal.milestonesCompleted} of {goal.milestonesTotal} milestones complete</p></div>)}</div> : <p className="coach-panel-intro">No active goal is due in the next seven days.</p>}
        </article>
        <article className="coach-panel" aria-labelledby="coach-habit-title"><div className="coach-section-heading"><div><span className="app-kicker">NOTICE YOUR RHYTHM</span><h3 id="coach-habit-title">Habit consistency</h3></div><span className="coach-panel-icon coach-panel-icon-green"><AppIcon name="habits" size={16} /></span></div>
          {summaryLoading ? <p className="coach-panel-intro">Loading habit history…</p> : summary?.habits.length ? <><div className="coach-habit-list">{summary.habits.slice(0, 6).map((habit) => <div className="coach-habit-row" key={habit.title}><div className="coach-habit-heading"><strong>{habit.title}</strong><span>{habit.consistencyPercent === null ? "No history" : `${habit.consistencyPercent}%`}</span></div>{habit.consistencyPercent !== null && <div className="coach-habit-track"><i style={{ width: `${habit.consistencyPercent}%` }} /></div>}<span className="coach-habit-note">{habit.completedOccurrences} of {habit.expectedOccurrences} expected in 30 days · {habit.currentStreak} {habit.frequency === "Weekly" ? "week" : "day"} streak · {habit.completedToday ? "completed today" : habit.scheduledToday ? "scheduled today" : "not scheduled today"}</span></div>)}</div><div className="coach-habit-tip"><AppIcon name="spark" size={14} /><span>Consistency reflects recorded completions against the habit’s schedule. It is a coaching signal, not a judgment.</span></div></> : <p className="coach-panel-intro">No active habits yet. Add one to start seeing your consistency patterns.</p>}
        </article>
      </section>

      <section className="coach-chat-section" aria-labelledby="coach-chat-title">
        <div className="coach-chat-heading"><div><span className="app-kicker">A CONVERSATION GROUNDED IN YOUR DATA</span><h3 id="coach-chat-title">Coach conversation</h3><p>Ask about your recent activities, routines, goals, or today’s tasks.</p></div><span className="coach-preview-badge"><AppIcon name="spark" size={13} /> Live chat</span></div>
        <div className="coach-chat-layout">
          <aside className="coach-history" aria-label="Conversation history"><button className="button button-primary button-small coach-new-chat" type="button" onClick={startConversation}><AppIcon name="plus" size={14} /> New conversation</button><span className="coach-history-label">RECENT CONVERSATIONS</span>{historyError && <p className="coach-inline-error" role="alert">{historyError}</p>}{conversations.map((conversation) => <button type="button" key={conversation.id} className={`coach-history-item${selectedId === conversation.id ? " is-selected" : ""}`} onClick={() => void loadConversation(conversation.id)}>{conversation.title}<small>{new Date(conversation.updatedAt).toLocaleDateString()}</small></button>)}</aside>
          <div className="coach-chat-window"><div className="coach-chat-messages" aria-live="polite" aria-label="Conversation messages">
            {historyLoading && <p className="coach-chat-state" role="status">Loading conversation…</p>}
            {!historyLoading && messages.length === 0 && <div className="coach-chat-empty"><span className="coach-message-avatar"><AppIcon name="spark" size={15} /></span><div><strong>Start with what’s on your mind</strong><p>Your coach can help you review patterns and choose a practical next step.</p></div></div>}
            {messages.map((item, index) => <article className={`coach-message${item.role === "user" ? " coach-message-user" : " coach-message-assistant"}`} key={`${item.createdAt}-${index}`}>{item.role === "assistant" && <span className="coach-message-avatar"><AppIcon name="spark" size={15} /></span>}<div className="coach-message-body"><div className="coach-message-meta"><strong>{item.role === "user" ? "You" : "LifeOS Coach"}</strong><time>{new Date(item.createdAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</time></div><p>{item.content}</p></div>{item.role === "user" && <span className="coach-message-user-avatar">You</span>}</article>)}
            {sending && <p className="coach-typing" role="status"><i /><i /><i /> Coach is thinking…</p>}
            <div ref={messagesEnd} />
          </div>
          <div className="coach-prompt-section"><span>Try asking</span><div className="coach-prompt-list">{promptIdeas.map((prompt) => <button type="button" key={prompt} onClick={() => setMessage(prompt)}>{prompt}</button>)}</div></div>
          {chatError && <p className="coach-inline-error" role="alert">{chatError}</p>}
          <form className="coach-chat-form" onSubmit={(event) => void submitMessage(event)}><label className="coach-chat-input-wrap"><span className="sr-only">Message the LifeOS Coach</span><input type="text" value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Ask about habits, goals, or priorities…" maxLength={2000} disabled={sending || historyLoading} /></label><button type="submit" disabled={sending || historyLoading || !message.trim()} aria-label="Send message"><AppIcon name="arrow" size={16} /></button></form>
          <p className="coach-integration-note"><AppIcon name="clock" size={13} /> Gemini receives a concise summary of your recent records to answer. Conversations are saved to your LifeOS account.</p></div>
        </div>
      </section>
      <p className="coach-disclaimer">AI suggestions may be imperfect. They do not update your saved records. Sparse records are identified as such, and no missing activity or completion data is filled in.</p>
    </div>
  );
}
