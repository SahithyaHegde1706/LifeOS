import { useEffect, useState, type FormEvent } from "react";
import { categories } from "./constants";
import { durationInMinutes } from "./activityUtils";
import type { ActivityForm, Category } from "./types";
import AppIcon from "../components/AppIcon";
export function ActivityModal({
  initialValue,
  isEditing,
  isSubmitting,
  error,
  onClose,
  onSubmit,
}: {
  initialValue: ActivityForm;
  isEditing: boolean;
  isSubmitting: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (value: ActivityForm) => Promise<void>;
}) {
  const [form, setForm] = useState(initialValue);
  const [durationError, setDurationError] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose]);

  const update = <Key extends keyof ActivityForm>(key: Key, value: ActivityForm[Key]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (key === "hours" || key === "minutes") setDurationError(false);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (durationInMinutes(form) < 1) {
      setDurationError(true);
      return;
    }
    void onSubmit(form);
  };

  return (
    <div
      className="activity-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <section className="activity-modal" role="dialog" aria-modal="true" aria-labelledby="activity-modal-title">
        <div className="activity-modal-heading">
          <div>
            {isEditing && <span className="app-kicker">UPDATE YOUR ENTRY</span>}
            <h2 className={!isEditing ? "activity-modal-title-no-kicker" : undefined} id="activity-modal-title">{isEditing ? "Edit activity" : "Add an activity"}</h2>
            <p>Your activity is saved to your LifeOS account.</p>
          </div>
          <button type="button" className="activity-modal-close" onClick={onClose} disabled={isSubmitting} aria-label="Close activity form">
            <AppIcon name="close" size={17} />
          </button>
        </div>
        <form className="activity-form" onSubmit={handleSubmit}>
          <label className="activity-field activity-field-full">
            <span>Activity name</span>
            <input
              autoFocus
              required
              maxLength={160}
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder="e.g. Focus session"
            />
          </label>
          <label className="activity-field">
            <span>Category</span>
            <select value={form.category} onChange={(event) => update("category", event.target.value as Category)}>
              {categories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label className="activity-field">
            <span>Activity date</span>
            <input type="date" required value={form.date} onChange={(event) => update("date", event.target.value)} />
          </label>
          <fieldset className="activity-duration-field activity-field-full">
            <legend>Duration</legend>
            <label className="duration-input">
              <input type="number" min="0" max="999" step="1" value={form.hours} onChange={(event) => update("hours", Number(event.target.value))} aria-label="Duration hours" />
              <span>hours</span>
            </label>
            <label className="duration-input">
              <input type="number" min="0" max="59" step="1" value={form.minutes} onChange={(event) => update("minutes", Number(event.target.value))} aria-label="Duration minutes" />
              <span>minutes</span>
            </label>
            <span className={`duration-hint${durationError ? " duration-error" : ""}`}>
              {durationError ? "Enter a duration of at least 1 minute" : "At least 1 minute"}
            </span>
          </fieldset>
          <label className="activity-field activity-field-full">
            <span>Description <small>Optional</small></span>
            <textarea
              rows={3}
              maxLength={2000}
              value={form.description}
              onChange={(event) => update("description", event.target.value)}
              placeholder="Add a little context..."
            />
          </label>
          {error && <p className="activity-error activity-field-full" role="alert">{error}</p>}
          <div className="activity-form-actions activity-field-full">
            <button type="button" className="activity-secondary-button" onClick={onClose} disabled={isSubmitting}>Cancel</button>
            <button type="submit" className="activity-primary-button" disabled={isSubmitting}>
              <AppIcon name={isEditing ? "check" : "plus"} size={16} />
              {isSubmitting ? "Saving…" : isEditing ? "Save changes" : "Add activity"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

