import { useEffect, useState, type FormEvent } from "react";
import { categories, priorities } from "./constants";
import { taskOverlaps } from "./plannerUtils";
import type { Category, PlannerTask, Priority, TaskFormValue } from "./types";
import AppIcon from "../components/AppIcon";
export function TaskModal({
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

