import { useEffect, useState, type FormEvent } from "react";
import { categories, weekdays } from "./constants";
import type { Frequency, HabitFormValue } from "./types";
import AppIcon from "../components/AppIcon";
export function HabitModal({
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

