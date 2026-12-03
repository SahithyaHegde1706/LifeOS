import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../api/client";
import { ActivityModal } from "./ActivityModal";
import { categories, categoryClass, emptyForm } from "./constants";
import { deleteActivity as deleteActivityRequest, fetchActivities, saveActivity as saveActivityRequest } from "./activityApi";
import { durationInMinutes, errorMessage, formatDate, formatDuration, localDateString } from "./activityUtils";
import type { Activity, ActivityForm, Category } from "./types";
import AppIcon from "../components/AppIcon";

export default function ActivitiesPage() {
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
      const savedActivity = await saveActivityRequest(editingId, value);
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
      await deleteActivityRequest(id);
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
      <section className="activities-page-heading" aria-labelledby="activities-title">
        <div>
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
          <div><h3 id="activity-records-title">Activity log</h3></div>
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

