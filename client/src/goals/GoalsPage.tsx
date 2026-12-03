import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../api/client";
import { GoalCard } from "./GoalCard";
import { GoalDetailsModal } from "./GoalDetailsModal";
import { GoalFormModal } from "./GoalFormModal";
import { filters } from "./constants";
import { deleteGoal as deleteGoalRequest, fetchGoals, mutateMilestone as mutateMilestoneRequest, refreshGoalDetails, saveGoal as saveGoalRequest } from "./goalApi";
import { dateString, formatDate } from "./dateUtils";
import { emptyGoal, errorMessage, goalDisplayStatus, sortGoals } from "./goalUtils";
import type { Filter, Goal, GoalFormValue } from "./types";
import AppIcon from "../components/AppIcon";
export default function GoalsPage() {
  const { expireSession } = useAuth();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [filter, setFilter] = useState<Filter>("All goals");
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [formInitial, setFormInitial] = useState<GoalFormValue>(emptyGoal);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingGoalId, setPendingGoalId] = useState<string | null>(null);
  const operationLock = useRef(false);
  const selectedGoalIdRef = useRef<string | null>(null);
  const currentDate = dateString(new Date());

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    void fetchGoals().then((loaded) => {
      if (active) setGoals(loaded);
    }).catch((error: unknown) => {
      if (!active) return;
      setLoadError(errorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [expireSession, reloadKey]);

  const counts = useMemo(() => {
    const statuses = goals.map((goal) => goalDisplayStatus(goal, currentDate));
    const totalMilestones = goals.reduce((sum, goal) => sum + goal.progress.total, 0);
    const completedMilestones = goals.reduce((sum, goal) => sum + goal.progress.completed, 0);
    return {
      total: goals.length,
      active: statuses.filter((status) => status === "active").length,
      completed: statuses.filter((status) => status === "completed").length,
      overdue: statuses.filter((status) => status === "overdue").length,
      archived: statuses.filter((status) => status === "archived").length,
      progress: totalMilestones === 0 ? 0 : Math.round((completedMilestones / totalMilestones) * 100),
    };
  }, [currentDate, goals]);

  const visibleGoals = useMemo(() => goals.filter((goal) => {
    if (filter === "All goals") return true;
    return goalDisplayStatus(goal, currentDate) === filter.toLowerCase();
  }), [currentDate, filter, goals]);

  const closeDetails = () => {
    if (operationLock.current) return;
    selectedGoalIdRef.current = null;
    setSelectedGoalId(null);
    setSelectedGoal(null);
    setDetailsError("");
    setDetailsLoading(false);
  };

  const updateGoal = (updated: Goal) => {
    setGoals((current) => sortGoals(current.map((goal) => goal.id === updated.id ? updated : goal)));
    if (selectedGoalIdRef.current === updated.id) setSelectedGoal(updated);
    setLoadError("");
  };

  const openNewGoal = () => {
    setFormError("");
    setActionError("");
    setFormInitial(emptyGoal());
    setEditingGoalId(null);
    setGoalModalOpen(true);
  };
  const editGoal = (goal: Goal) => {
    setFormError("");
    setActionError("");
    const { id: _id, milestones: _milestones, progress: _progress, ...value } = goal;
    setFormInitial(value);
    setEditingGoalId(goal.id);
    setGoalModalOpen(true);
  };
  const saveGoal = async (value: GoalFormValue) => {
    if (operationLock.current) return;
    operationLock.current = true;
    setIsSubmitting(true);
    setFormError("");
    setActionError("");
    const body = {
      title: value.title.trim(),
      description: value.description.trim(),
      category: value.category,
      priority: value.priority,
      startDate: value.startDate,
      targetDate: value.targetDate,
      status: value.status,
    };
    try {
      const updated = await saveGoalRequest(editingGoalId, body);
      if (editingGoalId === null) {
        setGoals((current) => sortGoals([...current, updated]));
      } else {
        const existing = goals.find((goal) => goal.id === editingGoalId);
        updateGoal(existing ? { ...updated, milestones: existing.milestones } : updated);
      }
      setGoalModalOpen(false);
      setEditingGoalId(null);
      setLoadError("");
    } catch (error) {
      setFormError(errorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    } finally {
      operationLock.current = false;
      setIsSubmitting(false);
    }
  };
  const deleteGoal = async (goal: Goal) => {
    if (operationLock.current) return;
    if (!window.confirm(`Delete "${goal.title}" and all its milestones?`)) return;
    operationLock.current = true;
    setPendingGoalId(goal.id);
    setActionError("");
    try {
      await deleteGoalRequest(goal.id);
      setGoals((current) => current.filter((item) => item.id !== goal.id));
      if (selectedGoalIdRef.current === goal.id) {
        selectedGoalIdRef.current = null;
        setSelectedGoalId(null);
        setSelectedGoal(null);
        setDetailsError("");
        setDetailsLoading(false);
      }
      setLoadError("");
    } catch (error) {
      setActionError(errorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    } finally {
      operationLock.current = false;
      setPendingGoalId(null);
    }
  };

  const openGoalDetails = async (goal: Goal) => {
    if (operationLock.current) return;
    selectedGoalIdRef.current = goal.id;
    setSelectedGoalId(goal.id);
    setSelectedGoal(null);
    setDetailsError("");
    setDetailsLoading(true);
    try {
      const detail = await refreshGoalDetails(goal.id);
      if (selectedGoalIdRef.current !== goal.id) return;
      setSelectedGoal(detail);
      updateGoal(detail);
    } catch (error) {
      if (selectedGoalIdRef.current === goal.id) {
        setDetailsError(errorMessage(error));
        if (error instanceof ApiError && error.status === 401) expireSession();
      }
    } finally {
      if (selectedGoalIdRef.current === goal.id) setDetailsLoading(false);
    }
  };

  const mutateMilestone = async (
    goalId: string,
    path: string,
    method: "POST" | "PATCH" | "DELETE",
    body?: unknown,
  ): Promise<Goal | null> => {
    if (operationLock.current) return null;
    operationLock.current = true;
    setPendingGoalId(goalId);
    setActionError("");
    setDetailsError("");
    let mutationSaved = false;
    try {
      await mutateMilestoneRequest(path, method, body);
      mutationSaved = true;
      const refreshed = await refreshGoalDetails(goalId);
      updateGoal(refreshed);
      return refreshed;
    } catch (error) {
      setDetailsError(mutationSaved
        ? "The change was saved, but updated progress could not be loaded. Retry to refresh."
        : errorMessage(error));
      if (mutationSaved) setReloadKey((key) => key + 1);
      if (error instanceof ApiError && error.status === 401) expireSession();
      return mutationSaved ? selectedGoal : null;
    } finally {
      operationLock.current = false;
      setPendingGoalId(null);
    }
  };

  const toggleMilestone = async (goalId: string, milestoneId: string, completed: boolean) => {
    await mutateMilestone(
      goalId,
      `/goals/${encodeURIComponent(goalId)}/milestones/${encodeURIComponent(milestoneId)}`,
      "PATCH",
      { isCompleted: completed },
    );
  };
  const addMilestone = async (goalId: string, title: string) => (
    (await mutateMilestone(goalId, `/goals/${encodeURIComponent(goalId)}/milestones`, "POST", { title })) !== null
  );
  const editMilestone = async (goalId: string, milestoneId: string, title: string) => (
    (await mutateMilestone(
      goalId,
      `/goals/${encodeURIComponent(goalId)}/milestones/${encodeURIComponent(milestoneId)}`,
      "PATCH",
      { title },
    )) !== null
  );
  const deleteMilestone = async (goalId: string, milestoneId: string) => {
    if (!window.confirm("Delete this milestone?")) return;
    await mutateMilestone(
      goalId,
      `/goals/${encodeURIComponent(goalId)}/milestones/${encodeURIComponent(milestoneId)}`,
      "DELETE",
    );
  };

  return (
    <div className="goals-page">
      {(loadError || actionError) && (
        <div className="goal-error-banner" role="alert">
          <span>{loadError || actionError}</span>
          {loadError && <button type="button" className="goal-secondary-button" onClick={() => setReloadKey((key) => key + 1)}>Retry</button>}
        </div>
      )}
      <section className="goals-page-heading" aria-labelledby="goals-title">
        <div><h2 id="goals-title">Goals</h2><p>Keep your next milestone—and the bigger picture—in view.</p></div>
        <button type="button" className="goal-primary-button goal-add-button" onClick={openNewGoal} disabled={loading}><AppIcon name="plus" size={16} /> New goal</button>
      </section>

      <section className="goal-dashboard-stats" aria-label="Goal overview">
        <article className="goal-stat-card"><span>Total goals</span><div><strong>{counts.total}</strong><i className="goal-stat-icon goal-stat-violet"><AppIcon name="goals" size={16} /></i></div><small>Across every part of life</small></article>
        <article className="goal-stat-card"><span>Active goals</span><div><strong>{counts.active}</strong><i className="goal-stat-icon goal-stat-blue"><AppIcon name="clock" size={16} /></i></div><small>Still moving forward</small></article>
        <article className="goal-stat-card"><span>Completed goals</span><div><strong>{counts.completed}</strong><i className="goal-stat-icon goal-stat-green"><AppIcon name="check" size={16} /></i></div><small>Milestones reached</small></article>
        <article className="goal-stat-card"><span>Overdue goals</span><div><strong>{counts.overdue}</strong><i className="goal-stat-icon goal-stat-pink"><AppIcon name="calendar" size={16} /></i></div><small>Ready for a fresh look</small></article>
        <article className="goal-stat-card goal-stat-overall"><span>Overall completion</span><div><strong>{counts.progress}%</strong><i className="goal-stat-icon goal-stat-violet"><AppIcon name="analytics" size={16} /></i></div><div className="goal-stat-progress"><i style={{ width: `${counts.progress}%` }} /></div><small>Completed milestones across all goals</small></article>
      </section>

      <section className="goal-list-section" aria-labelledby="goal-list-title">
        <div className="goal-list-header">
          <div><h3 id="goal-list-title">Your goals <span>{visibleGoals.length}</span></h3></div>
          <div className="goal-filters" role="group" aria-label="Filter goals">
            {filters.map((value) => (
              <button type="button" key={value} className={filter === value ? "goal-filter-active" : ""} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value}<span>{value === "All goals" ? counts.total : value === "Active" ? counts.active : value === "Completed" ? counts.completed : value === "Overdue" ? counts.overdue : counts.archived}</span></button>
            ))}
          </div>
        </div>
        {loading ? (
          <div className="goal-loading-state" role="status">Loading your goals…</div>
        ) : loadError && goals.length === 0 ? (
          <div className="goal-loading-state">Your goals could not be loaded. Retry to try again.</div>
        ) : visibleGoals.length > 0 ? (
          <div className="goal-cards-grid">
            {visibleGoals.map((goal) => <GoalCard key={goal.id} goal={goal} currentDate={currentDate} disabled={pendingGoalId !== null || isSubmitting} onOpen={openGoalDetails} onEdit={editGoal} onDelete={deleteGoal} />)}
          </div>
        ) : (
          <div className="goal-empty-state"><span><AppIcon name="goals" size={21} /></span><h3>{goals.length === 0 ? "Start with a goal that matters" : `No ${filter.toLowerCase()} goals`}</h3>{goals.length > 0 && <p>Try another filter to see more of your goals.</p>}{goals.length === 0 ? <button className="goal-primary-button" type="button" onClick={openNewGoal}><AppIcon name="plus" size={15} /> Create a goal</button> : <button className="goal-secondary-button" type="button" onClick={() => setFilter("All goals")}>Show all goals</button>}</div>
        )}
      </section>

      {goalModalOpen && <GoalFormModal initialValue={formInitial} editing={editingGoalId !== null} isSubmitting={isSubmitting} error={formError} onClose={() => { if (!isSubmitting) setGoalModalOpen(false); }} onSave={saveGoal} />}
      {selectedGoalId && (
        <GoalDetailsModal
          goal={selectedGoal}
          isLoading={detailsLoading}
          isBusy={pendingGoalId !== null}
          error={detailsError}
          onClose={closeDetails}
          onRetry={() => {
            const goal = goals.find((item) => item.id === selectedGoalId);
            if (goal) void openGoalDetails(goal);
          }}
          onToggleMilestone={toggleMilestone}
          onAddMilestone={addMilestone}
          onEditMilestone={editMilestone}
          onDeleteMilestone={deleteMilestone}
        />
      )}
    </div>
  );
}

