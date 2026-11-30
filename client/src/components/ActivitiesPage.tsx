import { useEffect, useMemo, useState, type FormEvent } from "react";
import AppIcon from "./AppIcon";

const categories = ["Study", "Coding", "Fitness", "Sleep", "Personal"] as const;
type Category = (typeof categories)[number];

type Activity = {
  id: number;
  name: string;
  category: Category;
  hours: number;
  minutes: number;
  date: string;
  description: string;
};

type ActivityForm = Omit<Activity, "id">;

const localDateString = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const today = localDateString(new Date());

const sampleActivities: Activity[] = [
  { id: 1, name: "Deep work session", category: "Coding", hours: 2, minutes: 30, date: today, description: "Built out the new project dashboard." },
  { id: 2, name: "Read a chapter", category: "Study", hours: 1, minutes: 15, date: today, description: "Product design and systems thinking." },
  { id: 3, name: "Morning run", category: "Fitness", hours: 0, minutes: 45, date: today, description: "Easy pace around the neighborhood." },
  { id: 4, name: "Plan the week", category: "Personal", hours: 0, minutes: 30, date: today, description: "Reviewed priorities and upcoming tasks." },
  { id: 5, name: "Sleep", category: "Sleep", hours: 7, minutes: 30, date: localDateString(new Date(Date.now() - 86400000)), description: "Restful night." },
];

const emptyForm = (): ActivityForm => ({
  name: "",
  category: "Study",
  hours: 0,
  minutes: 30,
  date: today,
  description: "",
});

const categoryClass: Record<Category, string> = {
  Study: "activity-category-study",
  Coding: "activity-category-coding",
  Fitness: "activity-category-fitness",
  Sleep: "activity-category-sleep",
  Personal: "activity-category-personal",
};

function durationInMinutes(activity: Pick<Activity, "hours" | "minutes">) {
  return activity.hours * 60 + activity.minutes;
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours === 0) return `${remainingMinutes}m`;
  if (remainingMinutes === 0) return `${hours}h`;
  return `${hours}h ${remainingMinutes}m`;
}

function formatDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function ActivityModal({
  initialValue,
  isEditing,
  onClose,
  onSubmit,
}: {
  initialValue: ActivityForm;
  isEditing: boolean;
  onClose: () => void;
  onSubmit: (value: ActivityForm) => void;
}) {
  const [form, setForm] = useState(initialValue);
  const [durationError, setDurationError] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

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
    onSubmit(form);
  };

  return (
    <div
      className="activity-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="activity-modal" role="dialog" aria-modal="true" aria-labelledby="activity-modal-title">
        <div className="activity-modal-heading">
          <div>
            <span className="app-kicker">{isEditing ? "UPDATE YOUR ENTRY" : "MAKE THE MOMENT COUNT"}</span>
            <h2 id="activity-modal-title">{isEditing ? "Edit activity" : "Add an activity"}</h2>
            <p>Your activity is saved in this session only.</p>
          </div>
          <button type="button" className="activity-modal-close" onClick={onClose} aria-label="Close activity form">
            <AppIcon name="close" size={17} />
          </button>
        </div>
        <form className="activity-form" onSubmit={handleSubmit}>
          <label className="activity-field activity-field-full">
            <span>Activity name</span>
            <input
              autoFocus
              required
              maxLength={80}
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
              <input type="number" min="0" max="23" step="1" value={form.hours} onChange={(event) => update("hours", Number(event.target.value))} aria-label="Duration hours" />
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
              maxLength={240}
              value={form.description}
              onChange={(event) => update("description", event.target.value)}
              placeholder="Add a little context..."
            />
          </label>
          <div className="activity-form-actions activity-field-full">
            <button type="button" className="activity-secondary-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="activity-primary-button">
              <AppIcon name={isEditing ? "check" : "plus"} size={16} />
              {isEditing ? "Save changes" : "Add activity"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function ActivitiesPage() {
  const [activities, setActivities] = useState(sampleActivities);
  const [selectedCategory, setSelectedCategory] = useState("All categories");
  const [selectedDate, setSelectedDate] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formInitial, setFormInitial] = useState<ActivityForm>(emptyForm);

  const todayActivities = useMemo(
    () => activities.filter((activity) => activity.date === today),
    [activities],
  );
  const totalTodayMinutes = todayActivities.reduce((total, activity) => total + durationInMinutes(activity), 0);
  const mostActiveCategory = useMemo(() => {
    const categoryTotals = new Map<Category, number>();
    for (const activity of todayActivities) {
      categoryTotals.set(activity.category, (categoryTotals.get(activity.category) ?? 0) + durationInMinutes(activity));
    }
    return [...categoryTotals.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
  }, [todayActivities]);

  const filteredActivities = useMemo(
    () => activities
      .filter((activity) => selectedCategory === "All categories" || activity.category === selectedCategory)
      .filter((activity) => !selectedDate || activity.date === selectedDate)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    [activities, selectedCategory, selectedDate],
  );

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
  };

  const openNewActivity = () => {
    setFormInitial(emptyForm());
    setEditingId(null);
    setFormOpen(true);
  };

  const editActivity = (activity: Activity) => {
    const { id: _id, ...value } = activity;
    setFormInitial(value);
    setEditingId(activity.id);
    setFormOpen(true);
  };

  const saveActivity = (value: ActivityForm) => {
    if (editingId === null) {
      setActivities((current) => [...current, { ...value, id: Date.now() }]);
    } else {
      setActivities((current) => current.map((activity) => activity.id === editingId ? { ...value, id: activity.id } : activity));
    }
    closeForm();
  };

  const deleteActivity = (id: number) => {
    setActivities((current) => current.filter((activity) => activity.id !== id));
  };

  return (
    <div className="activities-page">
      <div className="activities-notice"><span className="sample-indicator" /><span><strong>Session-only data</strong> Changes are temporary and stored only in this page.</span></div>
      <section className="activities-page-heading" aria-labelledby="activities-title">
        <div>
          <span className="app-kicker">YOUR TIME, IN FOCUS</span>
          <h2 id="activities-title">Activities</h2>
          <p>Notice where your time goes, one moment at a time.</p>
        </div>
        <button type="button" className="activity-primary-button add-activity-button" onClick={openNewActivity}>
          <AppIcon name="plus" size={17} /> Add activity
        </button>
      </section>

      <section className="activity-summary-grid" aria-label="Today's activity summary">
        <article className="activity-summary-card">
          <span className="summary-card-label">Total tracked today</span>
          <div className="summary-value-row"><strong>{formatDuration(totalTodayMinutes)}</strong><span className="summary-icon summary-icon-violet"><AppIcon name="clock" size={17} /></span></div>
          <span className="summary-card-note">Across your logged activities</span>
        </article>
        <article className="activity-summary-card">
          <span className="summary-card-label">Activities today</span>
          <div className="summary-value-row"><strong>{todayActivities.length}</strong><span className="summary-icon summary-icon-blue"><AppIcon name="activities" size={17} /></span></div>
          <span className="summary-card-note">Small moments add up</span>
        </article>
        <article className="activity-summary-card">
          <span className="summary-card-label">Most active category</span>
          <div className="summary-value-row"><strong className="summary-category-value">{mostActiveCategory}</strong><span className="summary-icon summary-icon-pink"><AppIcon name="analytics" size={17} /></span></div>
          <span className="summary-card-note">By tracked time today</span>
        </article>
      </section>

      <section className="activity-records-panel" aria-labelledby="activity-records-title">
        <div className="activity-records-heading">
          <div><h3 id="activity-records-title">Activity log</h3><p>Review and update your recent activities.</p></div>
          <div className="activity-filters">
            <label className="activity-filter-select">
              <span className="sr-only">Filter by category</span>
              <select value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)}>
                <option>All categories</option>
                {categories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>
            <label className="activity-filter-date">
              <AppIcon name="calendar" size={15} />
              <span className="sr-only">Filter by date</span>
              <input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
            </label>
            {(selectedCategory !== "All categories" || selectedDate) && (
              <button type="button" className="clear-activity-filters" onClick={() => { setSelectedCategory("All categories"); setSelectedDate(""); }}>Clear</button>
            )}
          </div>
        </div>
        <div className="activity-list-header" aria-hidden="true">
          <span>ACTIVITY</span><span>CATEGORY</span><span>DURATION</span><span>DATE</span><span>ACTIONS</span>
        </div>
        {filteredActivities.length > 0 ? (
          <div className="activity-record-list">
            {filteredActivities.map((activity) => (
              <article className="activity-record" key={activity.id}>
                <div className="activity-record-name">
                  <span className={`activity-record-icon ${categoryClass[activity.category]}`}><AppIcon name={activity.category === "Fitness" ? "habits" : activity.category === "Sleep" ? "clock" : activity.category === "Personal" ? "spark" : "activities"} size={16} /></span>
                  <div><strong>{activity.name}</strong><span>{activity.description || "No description"}</span></div>
                </div>
                <span className={`activity-category-pill ${categoryClass[activity.category]}`}>{activity.category}</span>
                <span className="activity-record-duration">{formatDuration(durationInMinutes(activity))}</span>
                <span className="activity-record-date">{activity.date === today ? "Today" : formatDate(activity.date)}</span>
                <div className="activity-record-actions">
                  <button type="button" aria-label={`Edit ${activity.name}`} onClick={() => editActivity(activity)}><AppIcon name="edit" size={15} /></button>
                  <button type="button" className="activity-delete-button" aria-label={`Delete ${activity.name}`} onClick={() => deleteActivity(activity.id)}><AppIcon name="trash" size={15} /></button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="activity-empty-state">
            <span><AppIcon name="activities" size={21} /></span>
            <strong>No activities found</strong>
            <p>Try changing your filters or add an activity to get started.</p>
            <button type="button" className="activity-secondary-button" onClick={() => { setSelectedCategory("All categories"); setSelectedDate(""); }}>Clear filters</button>
          </div>
        )}
        <div className="activity-records-footer">
          <span>Showing {filteredActivities.length} of {activities.length} activities</span>
          <span>Frontend-only sample data</span>
        </div>
      </section>

      {formOpen && (
        <ActivityModal
          initialValue={formInitial}
          isEditing={editingId !== null}
          onClose={closeForm}
          onSubmit={saveActivity}
        />
      )}
    </div>
  );
}

export default ActivitiesPage;
