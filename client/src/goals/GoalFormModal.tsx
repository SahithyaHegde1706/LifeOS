import { useState, type FormEvent } from "react";
import { categories, priorities } from "./constants";
import type { GoalCategory, GoalFormValue, GoalStatus, Priority } from "./types";
import AppIcon from "../components/AppIcon";

export function GoalFormModal({
  initialValue,
  editing,
  isSubmitting,
  error,
  onClose,
  onSave,
}: {
  initialValue: GoalFormValue;
  editing: boolean;
  isSubmitting: boolean;
  error: string;
  onClose: () => void;
  onSave: (value: GoalFormValue) => Promise<void>;
}) {
  const [form, setForm] = useState(initialValue);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onSave(form);
  };

  return (
    <div className="goal-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSubmitting) onClose(); }}>
      <section className="goal-modal" role="dialog" aria-modal="true" aria-labelledby="goal-form-title">
        <div className="goal-modal-heading">
          <div><span className="app-kicker">{editing ? "REFINE YOUR DIRECTION" : "MAKE SPACE FOR A BIG IDEA"}</span><h2 id="goal-form-title">{editing ? "Edit goal" : "Create a goal"}</h2><p>Keep this goal clear, personal, and yours.</p></div>
          <button type="button" className="goal-modal-close" onClick={onClose} disabled={isSubmitting} aria-label="Close goal form"><AppIcon name="close" size={17} /></button>
        </div>
        <form className="goal-form" onSubmit={submit}>
          <label className="goal-form-field goal-form-wide"><span>Goal title</span><input autoFocus required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Learn conversational Spanish" /></label>
          <label className="goal-form-field goal-form-wide"><span>Description</span><textarea rows={3} maxLength={2000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="What will achieving this goal mean to you?" /></label>
          <label className="goal-form-field"><span>Category</span><select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as GoalCategory })}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
          <label className="goal-form-field"><span>Priority</span><select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as Priority })}>{priorities.map((priority) => <option key={priority}>{priority}</option>)}</select></label>
          <label className="goal-form-field"><span>Start date</span><input type="date" required value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></label>
          <label className="goal-form-field"><span>Target completion date</span><input type="date" required min={form.startDate} value={form.targetDate} onChange={(event) => setForm({ ...form, targetDate: event.target.value })} /></label>
          <label className="goal-form-field goal-form-wide"><span>Status</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as GoalStatus })}><option>Active</option><option>Completed</option><option>Archived</option></select></label>
          {error && <p className="goal-request-error goal-form-wide" role="alert">{error}</p>}
          <div className="goal-form-actions goal-form-wide"><button className="goal-secondary-button" type="button" onClick={onClose} disabled={isSubmitting}>Cancel</button><button className="goal-primary-button" type="submit" disabled={isSubmitting}><AppIcon name={editing ? "check" : "plus"} size={15} />{isSubmitting ? "Saving…" : editing ? "Save changes" : "Create goal"}</button></div>
        </form>
      </section>
    </div>
  );
}

