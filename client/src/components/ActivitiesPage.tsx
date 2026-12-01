import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthContext";
import { ApiError, apiRequest } from "../api/client";
import AppIcon from "./AppIcon";

const categories = ["Work", "Learning", "Fitness", "Personal", "Other"] as const;
type Category = (typeof categories)[number];
type Activity = {
  id: string;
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

const categoryClass: Record<Category, string> = {
  Work: "activity-category-coding",
  Learning: "activity-category-study",
  Fitness: "activity-category-fitness",
  Personal: "activity-category-personal",
  Other: "activity-category-sleep",
};

const emptyForm = (): ActivityForm => ({
  name: "",
  category: "Learning",
  hours: 0,
  minutes: 30,
  date: localDateString(new Date()),
  description: "",
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCategory(value: unknown): value is Category {
  return typeof value === "string" && categories.includes(value as Category);
}

function parseActivity(value: unknown): Activity {
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    !isCategory(value.category) ||
    typeof value.duration !== "number" ||
    !Number.isFinite(value.duration) ||
    value.duration <= 0 ||
    typeof value.date !== "string" ||
    Number.isNaN(Date.parse(value.date)) ||
    (value.description !== undefined && typeof value.description !== "string")
  ) {
    throw new ApiError("The server returned an invalid activity response.", 0);
  }
  return {
    id: value._id,
    name: value.title,
    category: value.category,
    hours: Math.floor(value.duration / 60),
    minutes: value.duration % 60,
    date: value.date.slice(0, 10),
    description: value.description ?? "",
  };
}

async function fetchActivities(): Promise<Activity[]> {
  const pageSize = 100;
  const activities: Activity[] = [];
  let page = 1;
  let total = 0;
  do {
    const result = await apiRequest(`/activities?page=${page}&limit=${pageSize}`);
    if (
      !isRecord(result) ||
      result.success !== true ||
      !Array.isArray(result.data) ||
      !isRecord(result.pagination) ||
      typeof result.pagination.total !== "number" ||
      !Number.isInteger(result.pagination.total) ||
      result.pagination.total < 0
    ) {
      throw new ApiError("The server returned an invalid activities response.", 0);
    }
    if (result.data.length === 0 && activities.length < result.pagination.total) {
      throw new ApiError("The activity list could not be loaded completely. Please retry.", 0);
    }
    activities.push(...result.data.map(parseActivity));
    total = result.pagination.total;
    page += 1;
  } while (activities.length < total);
  return activities;
}

function activityFromResponse(result: unknown): Activity {
  if (!isRecord(result) || result.success !== true) {
    throw new ApiError("The server returned an invalid activity response.", 0);
  }
  return parseActivity(result.data);
}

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

function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

function ActivityModal({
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
            <span className="app-kicker">{isEditing ? "UPDATE YOUR ENTRY" : "MAKE THE MOMENT COUNT"}</span>
            <h2 id="activity-modal-title">{isEditing ? "Edit activity" : "Add an activity"}</h2>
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

function ActivitiesPage() {
  const { expireSession } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("All categories");
  const [selectedDate, setSelectedDate] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formInitial, setFormInitial] = useState<ActivityForm>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    fetchActivities()
      .then((loadedActivities) => {
        if (active) setActivities(loadedActivities);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(errorMessage(error));
        if (error instanceof ApiError && error.status === 401) expireSession();
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [expireSession, reloadKey]);

  const today = localDateString(new Date());
  const todayActivities = useMemo(
    () => activities.filter((activity) => activity.date === today),
    [activities, today],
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
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)),
    [activities, selectedCategory, selectedDate],
  );

  const closeForm = () => {
    if (isSubmitting) return;
    setFormOpen(false);
    setEditingId(null);
    setFormError("");
  };

  const openNewActivity = () => {
    setFormInitial(emptyForm());
    setEditingId(null);
    setFormError("");
    setFormOpen(true);
  };

  const editActivity = (activity: Activity) => {
    const { id: _id, ...value } = activity;
    setFormInitial(value);
    setEditingId(activity.id);
    setFormError("");
    setFormOpen(true);
  };

  const saveActivity = async (value: ActivityForm) => {
    setIsSubmitting(true);
    setFormError("");
    try {
      const payload = {
        title: value.name.trim(),
        category: value.category,
        duration: durationInMinutes(value),
        date: value.date,
        description: value.description,
      };
      const result = editingId === null
        ? await apiRequest("/activities", { method: "POST", body: payload })
        : await apiRequest(`/activities/${encodeURIComponent(editingId)}`, { method: "PATCH", body: payload });
      const savedActivity = activityFromResponse(result);
      setActivities((current) => editingId === null
        ? [...current, savedActivity]
        : current.map((activity) => activity.id === editingId ? savedActivity : activity));
      setFormOpen(false);
      setEditingId(null);
    } catch (error) {
      setFormError(errorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteActivity = async (id: string) => {
    setDeletingId(id);
    setLoadError("");
    try {
      const result = await apiRequest(`/activities/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!isRecord(result) || result.success !== true || !isRecord(result.data) || result.data.id !== id) {
        throw new ApiError("The server returned an invalid delete response.", 0);
      }
      setActivities((current) => current.filter((activity) => activity.id !== id));
    } catch (error) {
      setLoadError(errorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="activities-page">
      <div className="activities-notice"><span className="sample-indicator" /><span><strong>Saved to your account</strong> Activities are securely stored with your LifeOS account.</span></div>
      <section className="activities-page-heading" aria-labelledby="activities-title">
        <div>
          <span className="app-kicker">YOUR TIME, IN FOCUS</span>
          <h2 id="activities-title">Activities</h2>
          <p>Notice where your time goes, one moment at a time.</p>
        </div>
        <button type="button" className="activity-primary-button add-activity-button" onClick={openNewActivity} disabled={loading}>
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
        {loadError && (
          <div className="activity-error-banner" role="alert">
            <span>{loadError}</span>
            <button type="button" className="activity-secondary-button" onClick={() => setReloadKey((key) => key + 1)}>Retry</button>
          </div>
        )}
        {loading ? (
          <div className="activity-loading-state" role="status">Loading your activities…</div>
        ) : loadError && activities.length === 0 ? (
          <div className="activity-loading-state">Activities could not be loaded. Retry to try again.</div>
        ) : filteredActivities.length > 0 ? (
          <div className="activity-record-list">
            {filteredActivities.map((activity) => (
              <article className="activity-record" key={activity.id}>
                <div className="activity-record-name">
                  <span className={`activity-record-icon ${categoryClass[activity.category]}`}><AppIcon name={activity.category === "Fitness" ? "habits" : activity.category === "Personal" ? "spark" : activity.category === "Other" ? "clock" : "activities"} size={16} /></span>
                  <div><strong>{activity.name}</strong><span>{activity.description || "No description"}</span></div>
                </div>
                <span className={`activity-category-pill ${categoryClass[activity.category]}`}>{activity.category}</span>
                <span className="activity-record-duration">{formatDuration(durationInMinutes(activity))}</span>
                <span className="activity-record-date">{activity.date === today ? "Today" : formatDate(activity.date)}</span>
                <div className="activity-record-actions">
                  <button type="button" aria-label={`Edit ${activity.name}`} onClick={() => editActivity(activity)} disabled={deletingId !== null}><AppIcon name="edit" size={15} /></button>
                  <button type="button" className="activity-delete-button" aria-label={`Delete ${activity.name}`} onClick={() => void deleteActivity(activity.id)} disabled={deletingId !== null}><AppIcon name="trash" size={15} /></button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="activity-empty-state">
            <span><AppIcon name="activities" size={21} /></span>
            <strong>{activities.length === 0 ? "No activities yet" : "No activities found"}</strong>
            <p>{activities.length === 0 ? "Add an activity to start tracking how you spend your time." : "Try changing your filters or add an activity to get started."}</p>
            {(selectedCategory !== "All categories" || selectedDate) && (
              <button type="button" className="activity-secondary-button" onClick={() => { setSelectedCategory("All categories"); setSelectedDate(""); }}>Clear filters</button>
            )}
          </div>
        )}
        <div className="activity-records-footer">
          <span>Showing {filteredActivities.length} of {activities.length} activities</span>
          <span>Synced with your account</span>
        </div>
      </section>

      {formOpen && (
        <ActivityModal
          initialValue={formInitial}
          isEditing={editingId !== null}
          isSubmitting={isSubmitting}
          error={formError}
          onClose={closeForm}
          onSubmit={saveActivity}
        />
      )}
    </div>
  );
}

export default ActivitiesPage;
