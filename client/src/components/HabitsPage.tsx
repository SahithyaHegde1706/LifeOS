import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "../auth/AuthContext";
import { ApiError, apiRequest } from "../api/client";
import AppIcon from "./AppIcon";

const categories = ["Learning", "Fitness", "Health", "Personal", "Other"] as const;
const weekdays = [
  { short: "Sun", label: "Sunday", value: 0 },
  { short: "Mon", label: "Monday", value: 1 },
  { short: "Tue", label: "Tuesday", value: 2 },
  { short: "Wed", label: "Wednesday", value: 3 },
  { short: "Thu", label: "Thursday", value: 4 },
  { short: "Fri", label: "Friday", value: 5 },
  { short: "Sat", label: "Saturday", value: 6 },
];

type Frequency = "Daily" | "Weekly" | "Selected Days";
type Habit = {
  id: string;
  name: string;
  description: string;
  category: (typeof categories)[number];
  frequency: Frequency;
  selectedDays: number[];
  completedDates: string[];
  createdAt: string;
};
type HabitFormValue = Pick<Habit, "name" | "description" | "category" | "frequency" | "selectedDays">;

type HabitCompletion = { dateKey: string; completed: boolean };

function dateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftDate(value: string, days: number) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return dateString(date);
}

function weekdayOf(value: string) {
  return new Date(`${value}T12:00:00`).getDay();
}

function weekStart(value: string) {
  return shiftDate(value, -((weekdayOf(value) + 6) % 7));
}

const emptyForm = (): HabitFormValue => ({
  name: "",
  description: "",
  category: "Learning",
  frequency: "Daily",
  selectedDays: [],
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFrequency(value: unknown): value is Frequency {
  return value === "Daily" || value === "Weekly" || value === "Selected Days";
}

function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function parseHabit(value: unknown, completedDates: string[] = []): Habit {
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    !categories.includes(value.category as (typeof categories)[number]) ||
    !isFrequency(value.frequency) ||
    typeof value.createdAt !== "string" ||
    Number.isNaN(Date.parse(value.createdAt)) ||
    (value.description !== undefined && typeof value.description !== "string") ||
    (value.selectedDays !== undefined &&
      (!Array.isArray(value.selectedDays) ||
        !value.selectedDays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)))
  ) {
    throw new ApiError("The server returned an invalid habit response.", 0);
  }
  const selectedDays = (value.selectedDays as number[] | undefined) ?? [];
  if (value.frequency === "Selected Days" && selectedDays.length === 0) {
    throw new ApiError("The server returned a selected-days habit without any selected days.", 0);
  }
  return {
    id: value._id,
    name: value.title,
    description: value.description ?? "",
    category: value.category as Habit["category"],
    frequency: value.frequency,
    selectedDays,
    completedDates,
    createdAt: dateString(new Date(value.createdAt)),
  };
}

function parsePaginatedResponse(value: unknown): { data: unknown[]; total: number } {
  if (
    !isRecord(value) ||
    value.success !== true ||
    !Array.isArray(value.data) ||
    !isRecord(value.pagination) ||
    typeof value.pagination.total !== "number" ||
    !Number.isInteger(value.pagination.total) ||
    value.pagination.total < 0
  ) {
    throw new ApiError("The server returned an invalid habits response.", 0);
  }
  return { data: value.data, total: value.pagination.total };
}

async function fetchAllPages(path: string): Promise<unknown[]> {
  const pageSize = 100;
  const result: unknown[] = [];
  let page = 1;
  let total = 0;
  do {
    const response = parsePaginatedResponse(await apiRequest(`${path}${path.includes("?") ? "&" : "?"}page=${page}&limit=${pageSize}`));
    if (response.data.length === 0 && result.length < response.total) {
      throw new ApiError("The server returned an incomplete paginated response.", 0);
    }
    result.push(...response.data);
    total = response.total;
    page += 1;
  } while (result.length < total);
  return result;
}

async function fetchHabitCompletions(habitId: string): Promise<string[]> {
  const entries = await fetchAllPages(`/habits/${encodeURIComponent(habitId)}/completions`);
  const dates: string[] = [];
  for (const entry of entries) {
    if (!isRecord(entry) || !isDateKey(entry.dateKey) || typeof entry.completed !== "boolean") {
      throw new ApiError("The server returned invalid habit completion history.", 0);
    }
    if (entry.completed) dates.push(entry.dateKey);
  }
  return [...new Set(dates)].sort();
}

async function fetchHabits(): Promise<Habit[]> {
  const records = await fetchAllPages("/habits?isActive=true");
  const habits = records.map((record) => parseHabit(record));
  const histories = await Promise.all(habits.map((habit) => fetchHabitCompletions(habit.id)));
  return habits.map((habit, index) => ({ ...habit, completedDates: histories[index] }));
}

function parseHabitResponse(value: unknown): Habit {
  if (!isRecord(value) || value.success !== true) {
    throw new ApiError("The server returned an invalid habit response.", 0);
  }
  return parseHabit(value.data);
}

function apiErrorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

function isDueOn(habit: Habit, date: string) {
  if (date < habit.createdAt) return false;
  if (habit.frequency === "Daily") return true;
  if (habit.frequency === "Selected Days") return habit.selectedDays.includes(weekdayOf(date));

  const start = weekStart(date);
  const completedThisWeek = habit.completedDates.some((completedDate) => completedDate >= start && completedDate < date);
  return !completedThisWeek || isCompleted(habit, date);
}

function isCompleted(habit: Habit, date: string) {
  return habit.completedDates.includes(date);
}

function currentStreak(habit: Habit, today: string) {
  let date = isCompleted(habit, today) ? today : shiftDate(today, -1);
  if (habit.frequency === "Weekly") {
    const thisWeek = weekStart(today);
    const completedThisWeek = habit.completedDates.some((completedDate) => completedDate >= thisWeek && completedDate <= today);
    date = completedThisWeek ? today : shiftDate(thisWeek, -1);
  }

  let streak = 0;
  if (habit.frequency === "Weekly") {
    let start = weekStart(date);
    while (start >= weekStart(habit.createdAt)) {
      const end = shiftDate(start, 6);
      if (!habit.completedDates.some((completedDate) => completedDate >= start && completedDate <= end)) break;
      streak += 1;
      start = shiftDate(start, -7);
    }
    return streak;
  }

  while (date >= habit.createdAt) {
    if (habit.frequency === "Daily" || habit.selectedDays.includes(weekdayOf(date))) {
      if (!isCompleted(habit, date)) break;
      streak += 1;
    }
    date = shiftDate(date, -1);
  }
  return streak;
}

function longestStreak(habit: Habit, today: string) {
  if (habit.frequency === "Weekly") {
    let longest = 0;
    let current = 0;
    let start = weekStart(habit.createdAt);
    const end = weekStart(today);
    while (start <= end) {
      const weekEnd = shiftDate(start, 6);
      if (habit.completedDates.some((date) => date >= start && date <= weekEnd)) {
        current += 1;
        longest = Math.max(longest, current);
      } else {
        current = 0;
      }
      start = shiftDate(start, 7);
    }
    return longest;
  }

  let longest = 0;
  let current = 0;
  for (let date = habit.createdAt; date <= today; date = shiftDate(date, 1)) {
    const scheduled = habit.frequency === "Daily" || habit.selectedDays.includes(weekdayOf(date));
    if (!scheduled) continue;
    if (isCompleted(habit, date)) {
      current += 1;
      longest = Math.max(longest, current);
    } else {
      current = 0;
    }
  }
  return longest;
}

function frequencyLabel(habit: Habit) {
  if (habit.frequency !== "Selected Days") return habit.frequency;
  return habit.selectedDays
    .map((day) => weekdays.find((weekday) => weekday.value === day)?.short)
    .filter(Boolean)
    .join(", ") || "No days selected";
}

function getWeeklyStats(habits: Habit[], today: string) {
  return Array.from({ length: 7 }, (_, index) => {
    const date = shiftDate(today, index - 6);
    const due = habits.filter((habit) => isDueOn(habit, date));
    const completed = due.filter((habit) => isCompleted(habit, date)).length;
    return {
      day: new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" }),
      percent: due.length === 0 ? 0 : Math.round((completed / due.length) * 100),
      completed,
      due: due.length,
    };
  });
}

function HabitModal({
  initialValue,
  isEditing,
  isSubmitting,
  error,
  onClose,
  onSave,
}: {
  initialValue: HabitFormValue;
  isEditing: boolean;
  isSubmitting: boolean;
  error: string;
  onClose: () => void;
  onSave: (value: HabitFormValue) => Promise<void>;
}) {
  const [form, setForm] = useState(initialValue);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isSubmitting, onClose]);

  const toggleDay = (day: number) => {
    setForm((current) => ({
      ...current,
      selectedDays: current.selectedDays.includes(day)
        ? current.selectedDays.filter((selected) => selected !== day)
        : [...current.selectedDays, day].sort((a, b) => a - b),
    }));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (form.frequency === "Selected Days" && form.selectedDays.length === 0) return;
    void onSave(form);
  };

  return (
    <div className="habit-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSubmitting) onClose(); }}>
      <section className="habit-modal" role="dialog" aria-modal="true" aria-labelledby="habit-modal-title">
        <div className="habit-modal-header">
          <div>
            <span className="app-kicker">{isEditing ? "REFINE YOUR ROUTINE" : "MAKE SPACE FOR A NEW RITUAL"}</span>
            <h2 id="habit-modal-title">{isEditing ? "Edit habit" : "Create a habit"}</h2>
            <p>Your habits and check-ins are saved to your account.</p>
          </div>
          <button type="button" className="habit-modal-close" onClick={onClose} disabled={isSubmitting} aria-label="Close habit form"><AppIcon name="close" size={17} /></button>
        </div>
        <form className="habit-form" onSubmit={submit}>
          <label className="habit-form-field habit-form-wide">
            <span>Habit name</span>
            <input autoFocus required maxLength={160} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Take a mindful break" />
          </label>
          <label className="habit-form-field">
            <span>Category</span>
            <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as HabitFormValue["category"] })}>
              {categories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label className="habit-form-field">
            <span>Frequency</span>
            <select value={form.frequency} onChange={(event) => setForm({ ...form, frequency: event.target.value as Frequency })}>
              <option>Daily</option><option>Weekly</option><option>Selected Days</option>
            </select>
          </label>
          {form.frequency === "Selected Days" && (
            <fieldset className="habit-days-field habit-form-wide">
              <legend>Choose your days</legend>
              <div className="habit-day-options">
                {weekdays.map(({ short, label, value }) => (
                  <label key={value} title={label} className={form.selectedDays.includes(value) ? "habit-day-selected" : ""}>
                    <input type="checkbox" checked={form.selectedDays.includes(value)} onChange={() => toggleDay(value)} />
                    <span>{short}</span>
                  </label>
                ))}
              </div>
              {form.selectedDays.length === 0 && <span className="habit-validation">Select at least one day.</span>}
            </fieldset>
          )}
          <label className="habit-form-field habit-form-wide">
            <span>Description <small>Optional</small></span>
            <textarea rows={3} maxLength={2000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="What does this habit mean to you?" />
          </label>
          {error && <p className="habit-request-error habit-form-wide" role="alert">{error}</p>}
          <div className="habit-form-actions habit-form-wide">
            <button type="button" className="habit-cancel-button" onClick={onClose} disabled={isSubmitting}>Cancel</button>
            <button type="submit" className="habit-submit-button" disabled={isSubmitting}><AppIcon name={isEditing ? "check" : "plus"} size={16} />{isSubmitting ? "Saving…" : isEditing ? "Save changes" : "Create habit"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function HabitCard({
  habit,
  today,
  disabled,
  onToggle,
  onEdit,
  onDelete,
}: {
  habit: Habit;
  today: string;
  disabled: boolean;
  onToggle: (habit: Habit) => void;
  onEdit: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
}) {
  const completedToday = isCompleted(habit, today);
  const current = currentStreak(habit, today);
  const longest = longestStreak(habit, today);
  const total = habit.completedDates.length;

  return (
    <article className={`habit-card${completedToday ? " habit-card-complete" : ""}`}>
      <div className="habit-card-top">
        <span className={`habit-category-icon habit-category-${habit.category.toLowerCase()}`}><AppIcon name={habit.category === "Health" ? "habits" : habit.category === "Learning" ? "analytics" : habit.category === "Personal" ? "spark" : "overview"} size={17} /></span>
        <div className="habit-card-actions">
          <button type="button" aria-label={`Edit ${habit.name}`} onClick={() => onEdit(habit)} disabled={disabled}><AppIcon name="edit" size={14} /></button>
          <button type="button" className="habit-remove-action" aria-label={`Delete ${habit.name}`} onClick={() => onDelete(habit)} disabled={disabled}><AppIcon name="trash" size={14} /></button>
        </div>
      </div>
      <div className="habit-card-heading">
        <div><h3>{habit.name}</h3><span>{habit.category} <i /> {frequencyLabel(habit)}</span></div>
      </div>
      {habit.description && <p className="habit-card-description">{habit.description}</p>}
      <div className="habit-card-stats">
        <div><span className="habit-stat-icon streak-icon">♨</span><strong>{current}</strong><span>current streak</span></div>
        <div><span className="habit-stat-icon longest-icon">↗</span><strong>{longest}</strong><span>best streak</span></div>
        <div><span className="habit-stat-icon total-icon"><AppIcon name="check" size={12} /></span><strong>{total}</strong><span>days completed</span></div>
      </div>
      <button
        type="button"
        className={`habit-completion-button${completedToday ? " is-completed" : ""}`}
        onClick={() => onToggle(habit)}
        aria-pressed={completedToday}
        disabled={disabled}
      >
        <AppIcon name={completedToday ? "check" : "plus"} size={15} />
        {completedToday ? "Completed today · Undo" : "Mark complete"}
      </button>
    </article>
  );
}

function HabitsPage() {
  const { expireSession } = useAuth();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formInitial, setFormInitial] = useState<HabitFormValue>(emptyForm);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingHabitId, setPendingHabitId] = useState<string | null>(null);
  const operationLock = useRef(false);
  const today = dateString(new Date());

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    void fetchHabits().then((items) => {
      if (active) setHabits(items);
    }).catch((error: unknown) => {
      if (!active) return;
      setLoadError(apiErrorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [expireSession, reloadKey]);

  const dueToday = useMemo(() => habits.filter((habit) => isDueOn(habit, today)), [habits, today]);
  const completedToday = habits.filter((habit) => isCompleted(habit, today));
  const pendingToday = habits.filter((habit) => !isCompleted(habit, today));
  const completionPercent = dueToday.length === 0 ? 0 : Math.round((dueToday.filter((habit) => isCompleted(habit, today)).length / dueToday.length) * 100);
  const weeklyStats = useMemo(() => getWeeklyStats(habits, today), [habits, today]);
  const heatmap = useMemo(() => {
    const monday = shiftDate(weekStart(today), -105);
    return Array.from({ length: 16 }, (_, weekIndex) => {
      const days = Array.from({ length: 7 }, (_, dayIndex) => {
        const date = shiftDate(monday, weekIndex * 7 + dayIndex);
        const count = habits.filter((habit) => isCompleted(habit, date)).length;
        return { date, count, future: date > today };
      });
      const firstDate = days[0].date;
      const previousMonth = weekIndex === 0 ? "" : shiftDate(monday, (weekIndex - 1) * 7);
      const monthLabel = weekIndex === 0 || firstDate.slice(5, 7) !== previousMonth.slice(5, 7)
        ? new Date(`${firstDate}T12:00:00`).toLocaleDateString(undefined, { month: "short" })
        : "";
      return { days, monthLabel };
    });
  }, [habits, today]);

  const closeModal = () => {
    if (isSubmitting) return;
    setModalOpen(false);
    setEditingId(null);
    setFormError("");
  };
  const openNewHabit = () => {
    setFormError("");
    setActionError("");
    setFormInitial(emptyForm());
    setEditingId(null);
    setModalOpen(true);
  };
  const editHabit = (habit: Habit) => {
    setFormError("");
    setActionError("");
    const { id: _id, completedDates: _completedDates, createdAt: _createdAt, ...value } = habit;
    setFormInitial(value);
    setEditingId(habit.id);
    setModalOpen(true);
  };
  const saveHabit = async (value: HabitFormValue) => {
    if (operationLock.current) return;
    operationLock.current = true;
    setIsSubmitting(true);
    setFormError("");
    setActionError("");
    const body = {
      title: value.name.trim(),
      description: value.description.trim(),
      category: value.category,
      frequency: value.frequency,
      ...(value.frequency === "Selected Days" ? { selectedDays: value.selectedDays } : {}),
    };
    try {
      const response = editingId === null
        ? await apiRequest("/habits", { method: "POST", body })
        : await apiRequest(`/habits/${encodeURIComponent(editingId)}`, { method: "PATCH", body });
      const updated = parseHabitResponse(response);
      setHabits((current) => editingId === null
        ? [{ ...updated, completedDates: [] }, ...current]
        : current.map((habit) => habit.id === editingId
          ? { ...updated, completedDates: habit.completedDates }
          : habit));
      setLoadError("");
      setModalOpen(false);
      setEditingId(null);
    } catch (error) {
      setFormError(apiErrorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    } finally {
      operationLock.current = false;
      setIsSubmitting(false);
    }
  };
  const toggleCompletion = async (habit: Habit) => {
    if (operationLock.current) return;
    operationLock.current = true;
    const wasCompleted = isCompleted(habit, today);
    setPendingHabitId(habit.id);
    setActionError("");
    try {
      const response = wasCompleted
        ? await apiRequest(`/habits/${encodeURIComponent(habit.id)}/completions/${today}`, { method: "DELETE" })
        : await apiRequest(`/habits/${encodeURIComponent(habit.id)}/completions`, { method: "POST", body: { dateKey: today } });
      if (!isRecord(response) || response.success !== true || !isRecord(response.data)) {
        throw new ApiError("The server returned an invalid completion response.", 0);
      }
      if (wasCompleted) {
        if (response.data.dateKey !== today || typeof response.data.id !== "string") {
          throw new ApiError("The server returned an invalid completion response.", 0);
        }
      } else if (response.data.dateKey !== today || response.data.completed !== true) {
        throw new ApiError("The server returned an invalid completion response.", 0);
      }
      setHabits((current) => current.map((item) => item.id !== habit.id ? item : {
        ...item,
        completedDates: wasCompleted
          ? item.completedDates.filter((date) => date !== today)
          : [...new Set([...item.completedDates, today])].sort(),
      }));
      setLoadError("");
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        try {
          const completedDates = await fetchHabitCompletions(habit.id);
          setHabits((current) => current.map((item) => item.id === habit.id ? { ...item, completedDates } : item));
          setActionError("This habit was already completed for today. Your completion history has been refreshed.");
        } catch (refreshError) {
          setActionError(apiErrorMessage(refreshError));
          if (refreshError instanceof ApiError && refreshError.status === 401) expireSession();
        }
      } else {
        setActionError(apiErrorMessage(error));
        if (error instanceof ApiError && error.status === 401) expireSession();
      }
    } finally {
      operationLock.current = false;
      setPendingHabitId(null);
    }
  };
  const deleteHabit = async (habit: Habit) => {
    if (operationLock.current) return;
    if (!window.confirm(`Delete "${habit.name}" and its completion history?`)) return;
    operationLock.current = true;
    setPendingHabitId(habit.id);
    setActionError("");
    try {
      const response = await apiRequest(`/habits/${encodeURIComponent(habit.id)}`, { method: "DELETE" });
      if (!isRecord(response) || response.success !== true || !isRecord(response.data) || response.data.id !== habit.id) {
        throw new ApiError("The server returned an invalid delete response.", 0);
      }
      setHabits((current) => current.filter((item) => item.id !== habit.id));
      setLoadError("");
    } catch (error) {
      setActionError(apiErrorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    } finally {
      operationLock.current = false;
      setPendingHabitId(null);
    }
  };

  return (
    <div className="habits-page">
      <div className="habits-session-notice"><span className="sample-indicator" /><span><strong>Saved to your account</strong> Habits and check-ins are securely stored with your LifeOS account.</span></div>
      {(loadError || actionError) && (
        <div className="activity-error-banner" role="alert">
          <span>{loadError || actionError}</span>
          {loadError && <button type="button" className="activity-secondary-button" onClick={() => setReloadKey((key) => key + 1)}>Retry</button>}
        </div>
      )}
      <section className="habits-page-heading" aria-labelledby="habits-title">
        <div><span className="app-kicker">SMALL PROMISES, KEPT</span><h2 id="habits-title">Habits</h2><p>Build a rhythm that feels like yours.</p></div>
        <button type="button" className="habit-submit-button habit-add-button" onClick={openNewHabit} disabled={loading}><AppIcon name="plus" size={16} /> New habit</button>
      </section>

      <section className="habits-metrics" aria-label="Habit analytics">
        <article className="habit-metric-card"><span>Daily completion</span><div className="habit-metric-value"><strong>{completionPercent}%</strong><span className="habit-metric-icon metric-violet"><AppIcon name="analytics" size={16} /></span></div><div className="habit-metric-track"><i style={{ width: `${completionPercent}%` }} /></div><small>{dueToday.filter((habit) => isCompleted(habit, today)).length} of {dueToday.length} habits completed today</small></article>
        <article className="habit-metric-card"><span>Total active habits</span><div className="habit-metric-value"><strong>{habits.length}</strong><span className="habit-metric-icon metric-blue"><AppIcon name="habits" size={16} /></span></div><small>Routines you’re growing</small></article>
        <article className="habit-metric-card"><span>Completed today</span><div className="habit-metric-value"><strong>{completedToday.length}</strong><span className="habit-metric-icon metric-green"><AppIcon name="check" size={16} /></span></div><small>{pendingToday.length} still on your list</small></article>
      </section>

      <section className="habits-insights-grid" aria-label="Habit insights">
        <article className="habit-panel consistency-panel">
          <div className="habit-panel-heading"><div><h3>Weekly consistency</h3><p>Your completed habits over the last 7 days</p></div><span className="habit-panel-tag">LIVE DATA</span></div>
          <div className="consistency-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyStats} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
                <defs><linearGradient id="habitConsistencyFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#9b83ff" stopOpacity={0.28} /><stop offset="100%" stopColor="#9b83ff" stopOpacity={0.01} /></linearGradient></defs>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,.07)" strokeDasharray="3 5" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#85818f", fontSize: 10 }} dy={8} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#777381", fontSize: 9 }} tickFormatter={(value: number) => `${value}%`} domain={[0, 100]} />
                <Tooltip contentStyle={{ background: "#1b1923", border: "1px solid rgba(255,255,255,.12)", borderRadius: 8, color: "#f3f1fa", fontSize: 11 }} formatter={(value) => [`${value}%`, "Consistency"]} />
                <Area type="monotone" dataKey="percent" stroke="#a18bff" strokeWidth={2.2} fill="url(#habitConsistencyFill)" activeDot={{ r: 4, fill: "#c5b8ff", stroke: "#17151e", strokeWidth: 3 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="consistency-legend"><span><i /> Daily consistency</span><span>Based on habits scheduled each day</span></div>
        </article>

        <article className="habit-panel heatmap-panel">
          <div className="habit-panel-heading"><div><h3>Consistency over time</h3><p>Every small win adds up</p></div><span className="habit-panel-tag">16 WEEKS</span></div>
          <div className="heatmap-scroll">
            <div className="heatmap-month-labels" aria-hidden="true"><span /><div>{heatmap.map((week, index) => <span key={index}>{week.monthLabel}</span>)}</div></div>
            <div className="heatmap-main">
              <div className="heatmap-weekday-labels" aria-hidden="true"><span>Mon</span><span /><span>Wed</span><span /><span>Fri</span><span /><span /></div>
              <div className="heatmap-grid" role="grid" aria-label="Habit completion calendar for the past 16 weeks">
                {heatmap.map((week, weekIndex) => (
                  <div className="heatmap-week" role="row" key={weekIndex}>
                    {week.days.map(({ date, count, future }) => {
                      const level = future || count === 0 ? 0 : Math.min(4, Math.ceil((count / Math.max(1, habits.length)) * 4));
                      return <span key={date} role="gridcell" title={`${date}: ${future ? "upcoming" : `${count} ${count === 1 ? "habit" : "habits"} completed`}`} className={`heatmap-day heatmap-level-${level}${future ? " heatmap-future" : ""}`} />;
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="heatmap-legend"><span>Less</span>{[0, 1, 2, 3, 4].map((level) => <i key={level} className={`heatmap-day heatmap-level-${level}`} />)}<span>More</span></div>
        </article>
      </section>

      <section className="habit-list-section" aria-labelledby="daily-habits-title">
        <div className="habit-list-heading"><div><span className="app-kicker">YOUR ROUTINES</span><h3 id="daily-habits-title">Today’s habits <span>{completedToday.length} / {dueToday.length}</span></h3><p>Check in with the habits scheduled for today.</p></div><span className="habit-today-label">{new Date(`${today}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</span></div>
        {loading ? (
          <div className="habit-loading-state" role="status">Loading your habits and completion history…</div>
        ) : loadError && habits.length === 0 ? (
          <div className="habit-loading-state">Your habits could not be loaded. Retry to try again.</div>
        ) : habits.length === 0 ? (
          <div className="habit-empty-state"><span className="habit-empty-icon"><AppIcon name="habits" size={22} /></span><h3>Start with one small habit</h3><p>Your routines will show up here. Create your first habit when you’re ready.</p><button className="habit-submit-button" type="button" onClick={openNewHabit}><AppIcon name="plus" size={15} /> Create a habit</button></div>
        ) : (
          <>
            <div className="habit-group-heading"><span className="group-complete-indicator"><AppIcon name="check" size={12} /></span><h4>Completed <span>{completedToday.length}</span></h4></div>
            {completedToday.length > 0 ? (
              <div className="habit-cards-grid">{completedToday.map((habit) => <HabitCard key={habit.id} habit={habit} today={today} disabled={pendingHabitId !== null || isSubmitting} onToggle={toggleCompletion} onEdit={editHabit} onDelete={deleteHabit} />)}</div>
            ) : <p className="habit-group-empty">Your first completed habit will appear here.</p>}

            <div className="habit-group-heading pending-group-heading"><span className="group-pending-indicator"><AppIcon name="clock" size={12} /></span><h4>Still to do <span>{pendingToday.length}</span></h4></div>
            {pendingToday.length > 0 ? (
              <div className="habit-cards-grid">{pendingToday.map((habit) => <HabitCard key={habit.id} habit={habit} today={today} disabled={pendingHabitId !== null || isSubmitting} onToggle={toggleCompletion} onEdit={editHabit} onDelete={deleteHabit} />)}</div>
            ) : <p className="habit-group-empty">{dueToday.length > 0 ? "You’re all caught up for today. Nice work." : "Nothing else is scheduled for today."}</p>}
          </>
        )}
      </section>
      <p className="habits-disclaimer">Streaks and consistency are calculated from your saved completion history.</p>

      {modalOpen && <HabitModal initialValue={formInitial} isEditing={editingId !== null} isSubmitting={isSubmitting} error={formError} onClose={closeModal} onSave={saveHabit} />}
    </div>
  );
}

export default HabitsPage;
