import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ApiError, apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { dateKeyInZone, formatDateKey, getCalendarRange, moveCalendarDate, readCalendarEvents, type CalendarEvent, type CalendarView } from "../calendar/calendarData";
import AppIcon from "./AppIcon";

const taskCategories = ["Work", "Learning", "Fitness", "Personal", "Other"] as const;
const priorities = ["Low", "Medium", "High"] as const;
const eventFilters = ["All categories", "Work", "Learning", "Fitness", "Health", "Career", "Personal", "Other"] as const;
type EventFilter = (typeof eventFilters)[number];

function apiMessage(error: unknown): string {
  return error instanceof ApiError || error instanceof Error ? error.message : "Calendar data could not be loaded. Please retry.";
}

function eventModule(type: CalendarEvent["type"]): string {
  return type === "planner" ? "/planner" : type === "habit" ? "/habits" : "/goals";
}

function eventLabel(type: CalendarEvent["type"]): string {
  return type === "planner" ? "Planner task" : type === "habit" ? "Habit" : "Goal deadline";
}

function defaultTimes() {
  return { startTime: "09:00", endTime: "10:00" };
}

export default function CalendarPage() {
  const { user, expireSession } = useAuth();
  const timezone = user?.preferences?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const [view, setView] = useState<CalendarView>("month");
  const [selectedDate, setSelectedDate] = useState(() => dateKeyInZone(new Date(), timezone));
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [filter, setFilter] = useState<EventFilter>("All categories");
  const [selectedEventId, setSelectedEventId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [task, setTask] = useState({ title: "", description: "", category: "Personal" as (typeof taskCategories)[number], priority: "Medium" as (typeof priorities)[number], ...defaultTimes() });
  const [savingTask, setSavingTask] = useState(false);
  const [actionError, setActionError] = useState("");
  const [createdMessage, setCreatedMessage] = useState("");
  const range = useMemo(() => getCalendarRange(selectedDate, view), [selectedDate, view]);
  const today = dateKeyInZone(new Date(), timezone);
  const visibleEvents = useMemo(() => events.filter((item) => filter === "All categories" || item.category === filter), [events, filter]);
  const selectedEvent = visibleEvents.find((item) => item.id === selectedEventId) ?? null;
  const selectedDateEvents = visibleEvents.filter((item) => item.dateKey === selectedDate);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setCreatedMessage("");
    apiRequest(`/calendar?startDate=${range.startDate}&endDate=${range.endDate}&timezone=${encodeURIComponent(timezone)}`)
      .then((response) => {
        if (typeof response !== "object" || response === null || !("success" in response) || response.success !== true || !("data" in response) || typeof response.data !== "object" || response.data === null || !("events" in response.data)) {
          throw new Error("The server returned invalid calendar data.");
        }
        const parsed = readCalendarEvents({ data: response.data.events });
        if (active) setEvents(parsed);
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        setError(apiMessage(requestError));
        if (requestError instanceof ApiError && requestError.status === 401) expireSession();
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [expireSession, range.endDate, range.startDate, retry, timezone]);

  useEffect(() => {
    if (filter !== "All categories" && selectedEvent && selectedEvent.category !== filter) setSelectedEventId("");
  }, [filter, selectedEvent]);

  const navigateDate = (direction: -1 | 1) => {
    setSelectedDate((current) => moveCalendarDate(current, view, direction));
    setSelectedEventId("");
  };

  const createTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSavingTask(true); setActionError(""); setCreatedMessage("");
    if (task.endTime <= task.startTime) { setActionError("End time must be later than start time."); setSavingTask(false); return; }
    try {
      await apiRequest("/planner", { method: "POST", body: { ...task, title: task.title.trim(), dateKey: selectedDate } });
      setShowCreate(false); setTask({ title: "", description: "", category: "Personal", priority: "Medium", ...defaultTimes() });
      setCreatedMessage("Planner task added to this date."); setRetry((value) => value + 1);
    } catch (requestError) {
      setActionError(apiMessage(requestError));
      if (requestError instanceof ApiError && requestError.status === 401) expireSession();
    } finally { setSavingTask(false); }
  };

  const monthHeading = formatDateKey(selectedDate, { month: "long", year: "numeric" });
  const heading = view === "month" ? monthHeading : view === "week"
    ? `${formatDateKey(range.startDate, { month: "short", day: "numeric" })} – ${formatDateKey(range.endDate, { month: "short", day: "numeric", year: "numeric" })}`
    : formatDateKey(selectedDate);

  return (
    <section className="calendar-page" aria-labelledby="calendar-title">
      <header className="calendar-heading">
        <div><span className="app-kicker">YOUR PLANS AND IMPORTANT DATES</span><h2 id="calendar-title">Calendar</h2><p>Planner tasks, scheduled habits, and goal deadlines from your LifeOS records.</p></div>
        <button type="button" className="button button-primary button-small" onClick={() => { setActionError(""); setShowCreate(true); }}><AppIcon name="plus" size={15} />Add planner task</button>
      </header>

      <div className="calendar-toolbar">
        <div className="calendar-date-controls">
          <button type="button" className="calendar-nav-button" aria-label="Previous period" onClick={() => navigateDate(-1)}>‹</button>
          <button type="button" className="calendar-nav-button" aria-label="Next period" onClick={() => navigateDate(1)}>›</button>
          <button type="button" className="button button-quiet button-small" onClick={() => { setSelectedDate(today); setSelectedEventId(""); }}>Today</button>
          <h3 aria-live="polite">{heading}</h3>
        </div>
        <div className="calendar-view-controls" role="group" aria-label="Calendar view">
          {([ ["month", "Month"], ["week", "Week"], ["day", "Day"] ] as const).map(([value, label]) => <button key={value} type="button" className={view === value ? "calendar-view-active" : ""} aria-pressed={view === value} onClick={() => { setView(value); setSelectedEventId(""); }}>{label}</button>)}
        </div>
        <label className="calendar-filter">Category <select value={filter} onChange={(event) => setFilter(event.target.value as EventFilter)}>{eventFilters.map((value) => <option key={value}>{value}</option>)}</select></label>
      </div>

      {createdMessage && <p className="calendar-notice" role="status">{createdMessage}</p>}
      {error && <div className="calendar-feedback calendar-error" role="alert"><p>{error}</p><button className="button button-quiet button-small" type="button" onClick={() => setRetry((value) => value + 1)}>Retry</button></div>}
      {loading && <div className="calendar-feedback" role="status">Loading your calendar…</div>}

      {!loading && !error && <div className="calendar-layout">
        <div className="calendar-main">
          {view !== "day" && <div className="calendar-weekday-row">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}</div>}
          <div className={`calendar-grid calendar-grid-${view}`} aria-label={`${view} calendar`}>
            {range.dates.map((dateKey) => {
              const dayEvents = visibleEvents.filter((item) => item.dateKey === dateKey);
              const outsideMonth = view === "month" && dateKey.slice(0, 7) !== selectedDate.slice(0, 7);
              return <article key={dateKey} className={`calendar-day${dateKey === today ? " calendar-day-today" : ""}${dateKey === selectedDate ? " calendar-day-selected" : ""}${outsideMonth ? " calendar-day-outside" : ""}`}>
                <button type="button" className="calendar-day-number" aria-label={`Select ${formatDateKey(dateKey)}`} aria-pressed={dateKey === selectedDate} onClick={() => { setSelectedDate(dateKey); setSelectedEventId(""); }}>{formatDateKey(dateKey, { day: "numeric" })}</button>
                <div className="calendar-day-events">
                  {dayEvents.map((item) => <button type="button" key={item.id} className={`calendar-event calendar-event-${item.type}${item.completed ? " calendar-event-completed" : ""}${item.id === selectedEventId ? " calendar-event-selected" : ""}`} onClick={() => { setSelectedDate(item.dateKey); setSelectedEventId(item.id); }} aria-label={`${eventLabel(item.type)}: ${item.title}`}>
                    <span>{item.startTime ? `${item.startTime} ` : ""}{item.title}</span>
                  </button>)}
                  {view === "month" && dayEvents.length > 3 && <span className="calendar-more-events">+{dayEvents.length - 3} more</span>}
                </div>
              </article>;
            })}
          </div>
          {visibleEvents.length === 0 && <p className="calendar-empty-note">No records match this category in the selected period.</p>}
        </div>

        <aside className="calendar-details" aria-label="Selected date details">
          <div className="calendar-details-heading"><div><span className="app-kicker">SELECTED DATE</span><h3>{formatDateKey(selectedDate, { weekday: "short", month: "short", day: "numeric" })}</h3></div><button className="calendar-add-date" type="button" aria-label="Add task to selected date" onClick={() => setShowCreate(true)}><AppIcon name="plus" size={15} /></button></div>
          {selectedEvent ? <article className="calendar-event-detail">
            <span className={`calendar-detail-type calendar-event-${selectedEvent.type}`}>{eventLabel(selectedEvent.type)}</span>
            <h4>{selectedEvent.title}</h4>
            <p>{selectedEvent.category}{selectedEvent.startTime ? ` · ${selectedEvent.startTime}–${selectedEvent.endTime}` : ""}</p>
            {selectedEvent.description && <p>{selectedEvent.description}</p>}
            {selectedEvent.type === "habit" && <p className="calendar-status-line">{selectedEvent.completed ? "Completed" : "Not marked complete"} · {selectedEvent.frequency}</p>}
            {selectedEvent.type === "planner" && <p className="calendar-status-line">{selectedEvent.completed ? "Completed" : "Scheduled"}</p>}
            {selectedEvent.type === "goal_deadline" && <div className="calendar-milestones"><strong>Milestones (not individually dated)</strong>{selectedEvent.milestones?.length ? <ul>{selectedEvent.milestones.map((milestone) => <li key={milestone.id} className={milestone.completed ? "milestone-done" : ""}>{milestone.completed ? "✓ " : "○ "}{milestone.title}</li>)}</ul> : <p>No milestones for this goal.</p>}</div>}
            <Link className="calendar-module-link" to={eventModule(selectedEvent.type)}>Open {selectedEvent.type === "planner" ? "Daily Planner" : selectedEvent.type === "habit" ? "Habits" : "Goals"} <AppIcon name="arrow" size={13} /></Link>
          </article> : selectedDateEvents.length ? <div className="calendar-agenda-list">{selectedDateEvents.map((item) => <button type="button" key={item.id} onClick={() => setSelectedEventId(item.id)}>{item.startTime && <time>{item.startTime}</time>}<span>{item.title}</span><small>{eventLabel(item.type)}</small></button>)}</div>
            : <div className="calendar-empty-date"><AppIcon name="calendar" size={20} /><p>No matching events for this date.</p><button type="button" className="button button-quiet button-small" onClick={() => setShowCreate(true)}>Add planner task</button></div>}
          <p className="calendar-timezone-note">Dates use {timezone}. Habit occurrences follow their saved schedule; goal milestones are shown with their parent deadline because they have no individual due date.</p>
        </aside>
      </div>}

      {showCreate && <div className="calendar-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingTask) setShowCreate(false); }}>
        <section className="calendar-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-task-title">
          <header><div><span className="app-kicker">DAILY PLANNER</span><h3 id="calendar-task-title">Add a task</h3><p>{formatDateKey(selectedDate)}</p></div><button type="button" className="planner-icon-button" onClick={() => setShowCreate(false)} aria-label="Close task form" disabled={savingTask}><AppIcon name="close" size={16} /></button></header>
          {actionError && <p className="settings-error" role="alert">{actionError}</p>}
          <form className="calendar-task-form" onSubmit={(event) => void createTask(event)}>
            <label>Title<input required maxLength={160} value={task.title} onChange={(event) => setTask({ ...task, title: event.target.value })} autoFocus /></label>
            <label>Description<input maxLength={2000} value={task.description} onChange={(event) => setTask({ ...task, description: event.target.value })} /></label>
            <div className="calendar-form-row"><label>Category<select value={task.category} onChange={(event) => setTask({ ...task, category: event.target.value as typeof task.category })}>{taskCategories.map((value) => <option key={value}>{value}</option>)}</select></label><label>Priority<select value={task.priority} onChange={(event) => setTask({ ...task, priority: event.target.value as typeof task.priority })}>{priorities.map((value) => <option key={value}>{value}</option>)}</select></label></div>
            <div className="calendar-form-row"><label>Start<input type="time" required value={task.startTime} onChange={(event) => setTask({ ...task, startTime: event.target.value })} /></label><label>End<input type="time" required value={task.endTime} onChange={(event) => setTask({ ...task, endTime: event.target.value })} /></label></div>
            <footer><button type="button" className="button button-quiet button-small" onClick={() => setShowCreate(false)} disabled={savingTask}>Cancel</button><button type="submit" className="button button-primary button-small" disabled={savingTask}>{savingTask ? "Saving…" : "Add to planner"}</button></footer>
          </form>
        </section>
      </div>}
    </section>
  );
}
