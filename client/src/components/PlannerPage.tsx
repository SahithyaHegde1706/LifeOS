import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthContext";
import { ApiError, apiRequest } from "../api/client";
import AppIcon from "./AppIcon";

const categories = ["Work", "Learning", "Fitness", "Personal", "Other"] as const;
const priorities = ["Low", "Medium", "High"] as const;
type Category = (typeof categories)[number];
type Priority = (typeof priorities)[number];
type PlannerTask = {
  id: string;
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  dateKey: string;
  startTime: string;
  endTime: string;
  isCompleted: boolean;
  isFocus: boolean;
};
type TaskFormValue = Pick<PlannerTask, "title" | "description" | "category" | "priority" | "startTime" | "endTime">;

function toDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftDate(value: string, amount: number) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + amount);
  return toDateString(date);
}

const emptyTask = (): TaskFormValue => ({
  title: "",
  description: "",
  category: "Work",
  priority: "Medium",
  startTime: "09:00",
  endTime: "10:00",
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOneOf<T extends string>(value: unknown, values: readonly T[]): value is T {
  return typeof value === "string" && values.includes(value as T);
}

function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function parsePlannerTask(value: unknown): PlannerTask {
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    (value.description !== undefined && typeof value.description !== "string") ||
    !isOneOf(value.category, categories) ||
    !isOneOf(value.priority, priorities) ||
    !isDateKey(value.dateKey) ||
    typeof value.startTime !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.startTime) ||
    typeof value.endTime !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.endTime) ||
    value.endTime <= value.startTime ||
    typeof value.isCompleted !== "boolean" ||
    typeof value.isFocus !== "boolean"
  ) {
    throw new ApiError("The server returned an invalid planner task response.", 0);
  }
  return {
    id: value._id,
    title: value.title,
    description: typeof value.description === "string" ? value.description : "",
    category: value.category,
    priority: value.priority,
    dateKey: value.dateKey,
    startTime: value.startTime,
    endTime: value.endTime,
    isCompleted: value.isCompleted,
    isFocus: value.isFocus,
  };
}

function parsePlannerTaskResponse(value: unknown): PlannerTask {
  if (!isRecord(value) || value.success !== true) {
    throw new ApiError("The server returned an invalid planner task response.", 0);
  }
  return parsePlannerTask(value.data);
}

async function fetchPlannerTasks(dateKey: string): Promise<PlannerTask[]> {
  const pageSize = 100;
  const tasks: PlannerTask[] = [];
  let page = 1;
  let total = 0;
  do {
    const result = await apiRequest(
      `/planner?dateKey=${encodeURIComponent(dateKey)}&page=${page}&limit=${pageSize}`,
    );
    if (
      !isRecord(result) ||
      result.success !== true ||
      !Array.isArray(result.data) ||
      !isRecord(result.pagination) ||
      result.pagination.page !== page ||
      typeof result.pagination.total !== "number" ||
      !Number.isInteger(result.pagination.total) ||
      result.pagination.total < 0
    ) {
      throw new ApiError("The server returned an invalid planner tasks response.", 0);
    }
    if (result.data.length === 0 && tasks.length < result.pagination.total) {
      throw new ApiError("The planner task list could not be loaded completely. Please retry.", 0);
    }
    const pageTasks = result.data.map(parsePlannerTask);
    if (pageTasks.some((task) => task.dateKey !== dateKey)) {
      throw new ApiError("The server returned tasks for an unexpected date.", 0);
    }
    tasks.push(...pageTasks);
    total = result.pagination.total;
    page += 1;
  } while (tasks.length < total);
  if (tasks.filter((task) => task.isFocus).length > 1) {
    throw new ApiError("The server returned more than one focus task for the selected date.", 0);
  }
  return tasks;
}

function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

function formatSelectedDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  const label = date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  return value === toDateString(new Date()) ? `Today · ${label}` : label;
}

function formatTime(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function taskOverlaps(task: Pick<PlannerTask, "startTime" | "endTime">, other: Pick<PlannerTask, "startTime" | "endTime">) {
  return task.startTime < other.endTime && task.endTime > other.startTime;
}

function TaskModal({
  initialValue,
  editing,
  otherTasks,
  isSubmitting,
  error,
  onClose,
  onSave,
}: {
  initialValue: TaskFormValue;
  editing: boolean;
  otherTasks: PlannerTask[];
  isSubmitting: boolean;
  error: string;
  onClose: () => void;
  onSave: (value: TaskFormValue) => Promise<void>;
}) {
  const [form, setForm] = useState(initialValue);
  const [timeError, setTimeError] = useState(false);
  const [titleError, setTitleError] = useState(false);
  const invalidTimeRange = form.endTime <= form.startTime;
  const overlaps = !invalidTimeRange && otherTasks.some((task) => taskOverlaps(form, task));

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose]);

  const update = <Key extends keyof TaskFormValue>(key: Key, value: TaskFormValue[Key]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (key === "startTime" || key === "endTime") setTimeError(false);
    if (key === "title") setTitleError(false);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.title.trim()) {
      setTitleError(true);
      return;
    }
    if (invalidTimeRange) {
      setTimeError(true);
      return;
    }
    onSave({ ...form, title: form.title.trim() });
  };

  return (
    <div className="planner-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="planner-modal" role="dialog" aria-modal="true" aria-labelledby="planner-modal-title">
        <div className="planner-modal-heading">
          <div>
            <span className="app-kicker">{editing ? "MAKE A QUICK ADJUSTMENT" : "MAKE TODAY INTENTIONAL"}</span>
            <h2 id="planner-modal-title">{editing ? "Edit task" : "Add a task"}</h2>
            <p>Saved to your LifeOS account.</p>
          </div>
          <button type="button" className="planner-icon-button" onClick={onClose} aria-label="Close task form" disabled={isSubmitting}>
            <AppIcon name="close" size={17} />
          </button>
        </div>
        <form className="planner-form" onSubmit={submit} aria-busy={isSubmitting}>
          <label className="planner-field planner-field-wide">
            <span>Task title</span>
            <input autoFocus required maxLength={100} value={form.title} onChange={(event) => update("title", event.target.value)} placeholder="e.g. Finish project outline" aria-invalid={titleError} aria-describedby={titleError ? "planner-title-error" : undefined} />
          </label>
          {titleError && <p className="planner-form-message planner-form-error" id="planner-title-error" role="alert">Enter a task title.</p>}
          <label className="planner-field planner-field-wide">
            <span>Description <small>Optional</small></span>
            <textarea rows={3} maxLength={260} value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="Add a little context..." />
          </label>
          <label className="planner-field">
            <span>Category</span>
            <select value={form.category} onChange={(event) => update("category", event.target.value as Category)}>
              {categories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label className="planner-field">
            <span>Priority</span>
            <select value={form.priority} onChange={(event) => update("priority", event.target.value as Priority)}>
              {priorities.map((priority) => <option key={priority}>{priority}</option>)}
            </select>
          </label>
          <label className="planner-field">
            <span>Start time</span>
            <input type="time" required value={form.startTime} onChange={(event) => update("startTime", event.target.value)} />
          </label>
          <label className="planner-field">
            <span>End time</span>
            <input type="time" required value={form.endTime} onChange={(event) => update("endTime", event.target.value)} aria-invalid={timeError && invalidTimeRange} aria-describedby={timeError && invalidTimeRange ? "planner-time-error" : undefined} />
          </label>
          {timeError && invalidTimeRange && <p className="planner-form-message planner-form-error" id="planner-time-error" role="alert">End time must be later than start time.</p>}
          {overlaps && <p className="planner-form-message planner-form-warning" role="status"><AppIcon name="clock" size={14} /> This time overlaps another task. You can still save it; the schedule will remain unchanged.</p>}
          {error && <p className="planner-form-message planner-form-error" role="alert">{error}</p>}
          <div className="planner-form-actions planner-field-wide">
            <button type="button" className="goal-secondary-button" onClick={onClose} disabled={isSubmitting}>Cancel</button>
            <button type="submit" className="goal-primary-button" disabled={isSubmitting}><AppIcon name={editing ? "check" : "plus"} size={15} />{isSubmitting ? "Saving…" : editing ? "Save changes" : "Add task"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function PlannerPage() {
  const { expireSession } = useAuth();
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [selectedDate, setSelectedDate] = useState(() => toDateString(new Date()));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formInitial, setFormInitial] = useState<TaskFormValue>(emptyTask);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const operationLock = useRef(false);
  const selectedDateRef = useRef(selectedDate);
  selectedDateRef.current = selectedDate;
  const today = toDateString(new Date());

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    setActionError("");
    setTasks([]);
    void fetchPlannerTasks(selectedDate).then((loadedTasks) => {
      if (active) setTasks(loadedTasks);
    }).catch((error: unknown) => {
      if (!active) return;
      setLoadError(errorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [expireSession, reloadKey, selectedDate]);

  const dailyTasks = useMemo(
    () => [...tasks].sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [tasks],
  );
  const completedCount = dailyTasks.filter((task) => task.isCompleted).length;
  const pendingCount = dailyTasks.length - completedCount;
  const completionPercent = dailyTasks.length ? Math.round((completedCount / dailyTasks.length) * 100) : 0;
  const focusTask = dailyTasks.find((task) => task.isFocus);
  const overlaps = dailyTasks.flatMap((task, index) =>
    dailyTasks.slice(index + 1)
      .filter((other) => taskOverlaps(task, other))
      .map((other) => `${task.title} overlaps ${other.title}`),
  );

  const applySavedTask = (savedTask: PlannerTask) => {
    if (savedTask.dateKey !== selectedDateRef.current) return;
    setTasks((current) => {
      const withoutSavedTask = current.filter((task) => task.id !== savedTask.id);
      const updatedTasks = savedTask.isFocus
        ? withoutSavedTask.map((task) => ({ ...task, isFocus: false }))
        : withoutSavedTask;
      return [...updatedTasks, savedTask].sort((a, b) => a.startTime.localeCompare(b.startTime));
    });
  };

  const handleActionError = (error: unknown) => {
    setActionError(errorMessage(error));
    if (error instanceof ApiError && error.status === 401) expireSession();
  };

  const reloadTasks = () => {
    setLoadError("");
    setActionError("");
    setReloadKey((key) => key + 1);
  };

  const openNewTask = () => {
    if (loading || loadError || isSubmitting) return;
    setEditingId(null);
    setFormError("");
    setActionError("");
    setFormInitial(emptyTask());
    setModalOpen(true);
  };

  const openEditTask = (task: PlannerTask) => {
    if (isSubmitting) return;
    setEditingId(task.id);
    setFormError("");
    setActionError("");
    setFormInitial({
      title: task.title,
      description: task.description,
      category: task.category,
      priority: task.priority,
      startTime: task.startTime,
      endTime: task.endTime,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    if (isSubmitting) return;
    setModalOpen(false);
    setEditingId(null);
    setFormError("");
  };

  const saveTask = async (value: TaskFormValue) => {
    if (operationLock.current || loading || loadError) return;
    operationLock.current = true;
    setIsSubmitting(true);
    setFormError("");
    setActionError("");
    const body = {
      title: value.title.trim(),
      description: value.description.trim(),
      category: value.category,
      priority: value.priority,
      dateKey: selectedDate,
      startTime: value.startTime,
      endTime: value.endTime,
    };
    try {
      const result = editingId === null
        ? await apiRequest("/planner", {
          method: "POST",
          body: { ...body, isCompleted: false, isFocus: false },
        })
        : await apiRequest(`/planner/${encodeURIComponent(editingId)}`, { method: "PATCH", body });
      const savedTask = parsePlannerTaskResponse(result);
      if (savedTask.dateKey !== selectedDate || (editingId !== null && savedTask.id !== editingId)) {
        throw new ApiError("The server returned a planner task that does not match the request.", 0);
      }
      applySavedTask(savedTask);
      setModalOpen(false);
      setEditingId(null);
      setLoadError("");
    } catch (error) {
      setFormError(errorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    } finally {
      operationLock.current = false;
      setIsSubmitting(false);
    }
  };

  const toggleCompletion = async (task: PlannerTask) => {
    if (operationLock.current || loading || loadError) return;
    operationLock.current = true;
    setIsSubmitting(true);
    setPendingTaskId(task.id);
    setActionError("");
    try {
      const result = await apiRequest(`/planner/${encodeURIComponent(task.id)}`, {
        method: "PATCH",
        body: { isCompleted: !task.isCompleted },
      });
      const savedTask = parsePlannerTaskResponse(result);
      if (savedTask.id !== task.id || savedTask.isCompleted === task.isCompleted) {
        throw new ApiError("The server returned an invalid completion update.", 0);
      }
      applySavedTask(savedTask);
      setLoadError("");
    } catch (error) {
      handleActionError(error);
    } finally {
      operationLock.current = false;
      setIsSubmitting(false);
      setPendingTaskId(null);
    }
  };

  const deleteTask = async (task: PlannerTask) => {
    if (operationLock.current || loading || loadError) return;
    operationLock.current = true;
    setIsSubmitting(true);
    setPendingTaskId(task.id);
    setActionError("");
    try {
      const result = await apiRequest(`/planner/${encodeURIComponent(task.id)}`, { method: "DELETE" });
      if (!isRecord(result) || result.success !== true || !isRecord(result.data) || result.data.id !== task.id) {
        throw new ApiError("The server returned an invalid planner task delete response.", 0);
      }
      setTasks((current) => current.filter((item) => item.id !== task.id));
      setLoadError("");
    } catch (error) {
      handleActionError(error);
    } finally {
      operationLock.current = false;
      setIsSubmitting(false);
      setPendingTaskId(null);
    }
  };

  const toggleFocus = async (task: PlannerTask) => {
    if (operationLock.current || loading || loadError) return;
    operationLock.current = true;
    setIsSubmitting(true);
    setPendingTaskId(task.id);
    setActionError("");
    try {
      const result = await apiRequest(`/planner/${encodeURIComponent(task.id)}`, {
        method: "PATCH",
        body: { isFocus: !task.isFocus },
      });
      const savedTask = parsePlannerTaskResponse(result);
      if (savedTask.id !== task.id || savedTask.isFocus === task.isFocus) {
        throw new ApiError("The server returned an invalid focus update.", 0);
      }
      applySavedTask(savedTask);
      setLoadError("");
    } catch (error) {
      handleActionError(error);
    } finally {
      operationLock.current = false;
      setIsSubmitting(false);
      setPendingTaskId(null);
    }
  };

  const changeDate = (amount: number) => {
    if (!isSubmitting && !modalOpen) setSelectedDate((current) => shiftDate(current, amount));
  };

  return (
    <section className="planner-page" aria-labelledby="planner-heading">
      <div className="planner-session-notice"><span className="sample-indicator" /><strong>Saved to your account</strong><span>Your planner tasks are securely stored with your LifeOS account.</span></div>
      {(loadError || actionError) && (
        <div className="goal-error-banner" role="alert">
          <span>{loadError || actionError}</span>
          <button type="button" className="goal-secondary-button" onClick={reloadTasks} disabled={loading || isSubmitting}>Retry</button>
        </div>
      )}

      <header className="planner-page-heading">
        <div>
          <span className="app-kicker">MAKE ROOM FOR WHAT MATTERS</span>
          <h2 id="planner-heading">Daily Planner</h2>
          <p>Shape your day with intention, one block at a time.</p>
        </div>
        <button type="button" className="goal-primary-button planner-add-button" onClick={openNewTask} disabled={loading || !!loadError || isSubmitting}>
          <AppIcon name="plus" size={16} /> Add Task
        </button>
      </header>

      <div className="planner-date-toolbar">
        <div className="planner-date-label"><AppIcon name="calendar" size={17} /><strong>{formatSelectedDate(selectedDate)}</strong></div>
        <div className="planner-date-actions">
          <button type="button" className="planner-icon-button" onClick={() => changeDate(-1)} aria-label="Previous day" disabled={isSubmitting || modalOpen}><span aria-hidden="true">‹</span></button>
          <button type="button" className="goal-secondary-button planner-today-button" onClick={() => setSelectedDate(today)} disabled={isSubmitting || modalOpen || selectedDate === today}>Today</button>
          <button type="button" className="planner-icon-button" onClick={() => changeDate(1)} aria-label="Next day" disabled={isSubmitting || modalOpen}><span aria-hidden="true">›</span></button>
        </div>
      </div>

      <section className="planner-progress-section" aria-label="Daily progress">
        <div className="planner-progress-heading">
          <div><span className="app-kicker">A CLEAR VIEW OF TODAY</span><h3>Daily progress</h3></div>
          <strong className="planner-progress-percent">{completionPercent}%<span> complete</span></strong>
        </div>
        <div className="planner-progress-track" role="progressbar" aria-label="Task completion" aria-valuenow={completionPercent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${completionPercent}%` }} /></div>
        <div className="planner-progress-metrics">
          <div><span>Total tasks</span><strong>{dailyTasks.length}</strong></div>
          <div><span>Completed</span><strong className="planner-completed-value">{completedCount}</strong></div>
          <div><span>Pending</span><strong>{pendingCount}</strong></div>
        </div>
      </section>

      <section className="planner-focus-section" aria-labelledby="planner-focus-title">
        <div className="planner-focus-mark"><AppIcon name="spark" size={20} /></div>
        <div className="planner-focus-content">
          <span className="app-kicker">ONE THING THAT MATTERS</span>
          <h3 id="planner-focus-title">{selectedDate === today ? "Today's focus" : "Selected day's focus"}</h3>
          {focusTask ? (
            <div className="planner-focus-task">
              <strong>{focusTask.title}</strong>
              <span>{formatTime(focusTask.startTime)} – {formatTime(focusTask.endTime)} · {focusTask.category}</span>
            </div>
          ) : (
            <p className="planner-focus-empty">{dailyTasks.length ? "Choose an important task from your schedule to make it today's focus." : "Add a task to give your day a clear priority."}</p>
          )}
        </div>
        {focusTask && <button type="button" className="planner-focus-clear" onClick={() => void toggleFocus(focusTask)} disabled={isSubmitting || loading || !!loadError}>Clear focus</button>}
      </section>

      <section className="planner-schedule-section" aria-labelledby="planner-schedule-title">
        <div className="planner-schedule-heading">
          <div><span className="app-kicker">YOUR TIME, THOUGHTFULLY PLANNED</span><h3 id="planner-schedule-title">Daily schedule <span>{dailyTasks.length}</span></h3></div>
          <span className="planner-local-timezone"><AppIcon name="clock" size={13} /> Local time</span>
        </div>

        {!loading && !loadError && overlaps.length > 0 && (
          <div className="planner-overlap-warning" role="status">
            <AppIcon name="clock" size={16} />
            <div><strong>Overlapping time blocks</strong><span>{overlaps.join(" · ")}</span></div>
          </div>
        )}

        {loading ? (
          <div className="goal-loading-state" role="status">Loading your planner tasks…</div>
        ) : loadError ? (
          <div className="goal-loading-state" role="alert">Your planner tasks could not be loaded. Use Retry above to try again.</div>
        ) : dailyTasks.length === 0 ? (
          <div className="planner-empty-state">
            <span className="planner-empty-icon"><AppIcon name="calendar" size={22} /></span>
            <h4>A little space to start</h4>
            <p>No tasks are planned for this day yet. Add one when you're ready.</p>
            <button type="button" className="goal-primary-button" onClick={openNewTask} disabled={isSubmitting}><AppIcon name="plus" size={15} /> Add your first task</button>
          </div>
        ) : (
          <div className="planner-schedule-list">
            {dailyTasks.map((task) => (
              <article className={`planner-task${task.isCompleted ? " planner-task-completed" : ""}${task.isFocus ? " planner-task-focused" : ""}`} key={task.id} aria-busy={pendingTaskId === task.id}>
                <div className="planner-task-time"><strong>{formatTime(task.startTime)}</strong><span>{formatTime(task.endTime)}</span></div>
                <div className="planner-task-timeline" aria-hidden="true"><i /></div>
                <div className="planner-task-card">
                  <div className="planner-task-main">
                    <button
                      type="button"
                      className={`planner-task-check${task.isCompleted ? " is-checked" : ""}`}
                      onClick={() => void toggleCompletion(task)}
                      aria-label={task.isCompleted ? `Mark ${task.title} pending` : `Mark ${task.title} completed`}
                      aria-pressed={task.isCompleted}
                      disabled={isSubmitting || loading || !!loadError}
                    ><AppIcon name="check" size={14} /></button>
                    <div className="planner-task-copy">
                      <div className="planner-task-title-row"><h4>{task.title}</h4>{task.isFocus && <span className="planner-focus-badge"><AppIcon name="spark" size={11} /> Focus</span>}</div>
                      {task.description && <p>{task.description}</p>}
                      <div className="planner-task-tags"><span className={`planner-category planner-category-${task.category.toLowerCase()}`}>{task.category}</span><span className={`planner-priority planner-priority-${task.priority.toLowerCase()}`}><i />{task.priority} priority</span></div>
                    </div>
                    <div className="planner-task-actions">
                      <button type="button" onClick={() => void toggleFocus(task)} aria-label={task.isFocus ? `Remove focus from ${task.title}` : `Set as focus: ${task.title}`} title={task.isFocus ? "Remove focus" : "Set as focus"} disabled={isSubmitting || loading || !!loadError}><AppIcon name="spark" size={14} /></button>
                      <button type="button" onClick={() => openEditTask(task)} aria-label={`Edit task: ${task.title}`} title="Edit task" disabled={isSubmitting || loading || !!loadError}><AppIcon name="edit" size={14} /></button>
                      <button type="button" className="planner-delete-button" onClick={() => void deleteTask(task)} aria-label={`Delete task: ${task.title}`} title="Delete task" disabled={isSubmitting || loading || !!loadError}><AppIcon name="trash" size={14} /></button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {modalOpen && (
        <TaskModal
          initialValue={formInitial}
          editing={editingId !== null}
          otherTasks={dailyTasks.filter((task) => task.id !== editingId)}
          isSubmitting={isSubmitting}
          error={formError}
          onClose={closeModal}
          onSave={saveTask}
        />
      )}
    </section>
  );
}
