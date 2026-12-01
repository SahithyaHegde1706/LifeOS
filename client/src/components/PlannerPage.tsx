import { useEffect, useMemo, useState, type FormEvent } from "react";
import AppIcon from "./AppIcon";

const categories = ["Work", "Learning", "Fitness", "Personal", "Other"] as const;
const priorities = ["Low", "Medium", "High"] as const;
type Category = (typeof categories)[number];
type Priority = (typeof priorities)[number];
type PlannerTask = {
  id: number;
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  startTime: string;
  endTime: string;
  date: string;
  completed: boolean;
  isFocus: boolean;
};
type TaskFormValue = Omit<PlannerTask, "id" | "date" | "completed" | "isFocus">;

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

const today = toDateString(new Date());
const sampleTasks: PlannerTask[] = [
  {
    id: 1,
    title: "Plan the day",
    description: "Choose the three outcomes that matter most.",
    category: "Personal",
    priority: "Medium",
    startTime: "08:30",
    endTime: "09:00",
    date: today,
    completed: true,
    isFocus: false,
  },
  {
    id: 2,
    title: "Portfolio deep work",
    description: "Focus on the case study without distractions.",
    category: "Work",
    priority: "High",
    startTime: "09:00",
    endTime: "11:00",
    date: today,
    completed: false,
    isFocus: true,
  },
  {
    id: 3,
    title: "Strength training",
    description: "",
    category: "Fitness",
    priority: "Low",
    startTime: "17:30",
    endTime: "18:15",
    date: today,
    completed: false,
    isFocus: false,
  },
];

const emptyTask = (): TaskFormValue => ({
  title: "",
  description: "",
  category: "Work",
  priority: "Medium",
  startTime: "09:00",
  endTime: "10:00",
});

function formatSelectedDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  const label = date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  return value === today ? `Today · ${label}` : label;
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
  onClose,
  onSave,
}: {
  initialValue: TaskFormValue;
  editing: boolean;
  otherTasks: PlannerTask[];
  onClose: () => void;
  onSave: (value: TaskFormValue) => void;
}) {
  const [form, setForm] = useState(initialValue);
  const [timeError, setTimeError] = useState(false);
  const [titleError, setTitleError] = useState(false);
  const invalidTimeRange = form.endTime <= form.startTime;
  const overlaps = !invalidTimeRange && otherTasks.some((task) => taskOverlaps(form, task));

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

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
            <p>This task is saved in this session only.</p>
          </div>
          <button type="button" className="planner-icon-button" onClick={onClose} aria-label="Close task form">
            <AppIcon name="close" size={17} />
          </button>
        </div>
        <form className="planner-form" onSubmit={submit}>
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
          <div className="planner-form-actions planner-field-wide">
            <button type="button" className="goal-secondary-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="goal-primary-button"><AppIcon name={editing ? "check" : "plus"} size={15} />{editing ? "Save changes" : "Add task"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function PlannerPage() {
  const [tasks, setTasks] = useState(sampleTasks);
  const [selectedDate, setSelectedDate] = useState(today);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formInitial, setFormInitial] = useState<TaskFormValue>(emptyTask);

  const dailyTasks = useMemo(
    () => tasks.filter((task) => task.date === selectedDate).sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [tasks, selectedDate],
  );
  const completedCount = dailyTasks.filter((task) => task.completed).length;
  const pendingCount = dailyTasks.length - completedCount;
  const completionPercent = dailyTasks.length ? Math.round((completedCount / dailyTasks.length) * 100) : 0;
  const focusTask = dailyTasks.find((task) => task.isFocus);
  const overlaps = dailyTasks.flatMap((task, index) =>
    dailyTasks.slice(index + 1)
      .filter((other) => taskOverlaps(task, other))
      .map((other) => `${task.title} overlaps ${other.title}`),
  );

  const openNewTask = () => {
    setEditingId(null);
    setFormInitial(emptyTask());
    setModalOpen(true);
  };

  const openEditTask = (task: PlannerTask) => {
    setEditingId(task.id);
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

  const saveTask = (value: TaskFormValue) => {
    if (editingId === null) {
      setTasks((current) => [
        ...current,
        { ...value, id: Math.max(0, ...current.map((task) => task.id)) + 1, date: selectedDate, completed: false, isFocus: false },
      ]);
    } else {
      setTasks((current) => current.map((task) => task.id === editingId ? { ...task, ...value } : task));
    }
    setModalOpen(false);
  };

  const toggleCompletion = (taskId: number) => {
    setTasks((current) => current.map((task) => task.id === taskId ? { ...task, completed: !task.completed } : task));
  };

  const deleteTask = (taskId: number) => {
    setTasks((current) => current.filter((task) => task.id !== taskId));
  };

  const toggleFocus = (taskId: number) => {
    setTasks((current) => current.map((task) => task.date === selectedDate
      ? { ...task, isFocus: task.id === taskId ? !task.isFocus : false }
      : task));
  };

  const changeDate = (amount: number) => setSelectedDate((current) => shiftDate(current, amount));

  return (
    <section className="planner-page" aria-labelledby="planner-heading">
      <div className="planner-session-notice"><span className="sample-indicator" /><strong>Session-only planner</strong><span>Tasks are sample data and reset when you leave this page.</span></div>

      <header className="planner-page-heading">
        <div>
          <span className="app-kicker">MAKE ROOM FOR WHAT MATTERS</span>
          <h2 id="planner-heading">Daily Planner</h2>
          <p>Shape your day with intention, one block at a time.</p>
        </div>
        <button type="button" className="goal-primary-button planner-add-button" onClick={openNewTask}>
          <AppIcon name="plus" size={16} /> Add Task
        </button>
      </header>

      <div className="planner-date-toolbar">
        <div className="planner-date-label"><AppIcon name="calendar" size={17} /><strong>{formatSelectedDate(selectedDate)}</strong></div>
        <div className="planner-date-actions">
          <button type="button" className="planner-icon-button" onClick={() => changeDate(-1)} aria-label="Previous day"><span aria-hidden="true">‹</span></button>
          <button type="button" className="goal-secondary-button planner-today-button" onClick={() => setSelectedDate(today)}>Today</button>
          <button type="button" className="planner-icon-button" onClick={() => changeDate(1)} aria-label="Next day"><span aria-hidden="true">›</span></button>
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
        {focusTask && <button type="button" className="planner-focus-clear" onClick={() => toggleFocus(focusTask.id)}>Clear focus</button>}
      </section>

      <section className="planner-schedule-section" aria-labelledby="planner-schedule-title">
        <div className="planner-schedule-heading">
          <div><span className="app-kicker">YOUR TIME, THOUGHTFULLY PLANNED</span><h3 id="planner-schedule-title">Daily schedule <span>{dailyTasks.length}</span></h3></div>
          <span className="planner-local-timezone"><AppIcon name="clock" size={13} /> Local time</span>
        </div>

        {overlaps.length > 0 && (
          <div className="planner-overlap-warning" role="status">
            <AppIcon name="clock" size={16} />
            <div><strong>Overlapping time blocks</strong><span>{overlaps.join(" · ")}</span></div>
          </div>
        )}

        {dailyTasks.length === 0 ? (
          <div className="planner-empty-state">
            <span className="planner-empty-icon"><AppIcon name="calendar" size={22} /></span>
            <h4>A little space to start</h4>
            <p>No tasks are planned for this day yet. Add one when you're ready.</p>
            <button type="button" className="goal-primary-button" onClick={openNewTask}><AppIcon name="plus" size={15} /> Add your first task</button>
          </div>
        ) : (
          <div className="planner-schedule-list">
            {dailyTasks.map((task) => (
              <article className={`planner-task${task.completed ? " planner-task-completed" : ""}${task.isFocus ? " planner-task-focused" : ""}`} key={task.id}>
                <div className="planner-task-time"><strong>{formatTime(task.startTime)}</strong><span>{formatTime(task.endTime)}</span></div>
                <div className="planner-task-timeline" aria-hidden="true"><i /></div>
                <div className="planner-task-card">
                  <div className="planner-task-main">
                    <button
                      type="button"
                      className={`planner-task-check${task.completed ? " is-checked" : ""}`}
                      onClick={() => toggleCompletion(task.id)}
                      aria-label={task.completed ? `Mark ${task.title} pending` : `Mark ${task.title} completed`}
                      aria-pressed={task.completed}
                    ><AppIcon name="check" size={14} /></button>
                    <div className="planner-task-copy">
                      <div className="planner-task-title-row"><h4>{task.title}</h4>{task.isFocus && <span className="planner-focus-badge"><AppIcon name="spark" size={11} /> Focus</span>}</div>
                      {task.description && <p>{task.description}</p>}
                      <div className="planner-task-tags"><span className={`planner-category planner-category-${task.category.toLowerCase()}`}>{task.category}</span><span className={`planner-priority planner-priority-${task.priority.toLowerCase()}`}><i />{task.priority} priority</span></div>
                    </div>
                    <div className="planner-task-actions">
                      <button type="button" onClick={() => toggleFocus(task.id)} aria-label={task.isFocus ? `Remove focus from ${task.title}` : `Set as focus: ${task.title}`} title={task.isFocus ? "Remove focus" : "Set as focus"}><AppIcon name="spark" size={14} /></button>
                      <button type="button" onClick={() => openEditTask(task)} aria-label={`Edit task: ${task.title}`} title="Edit task"><AppIcon name="edit" size={14} /></button>
                      <button type="button" className="planner-delete-button" onClick={() => deleteTask(task.id)} aria-label={`Delete task: ${task.title}`} title="Delete task"><AppIcon name="trash" size={14} /></button>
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
          onClose={() => setModalOpen(false)}
          onSave={saveTask}
        />
      )}
    </section>
  );
}
