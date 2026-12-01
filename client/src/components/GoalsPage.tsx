import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthContext";
import { ApiError, apiRequest } from "../api/client";
import AppIcon from "./AppIcon";

const categories = ["Learning", "Career", "Fitness", "Personal"] as const;
const priorities = ["Low", "Medium", "High"] as const;
type GoalCategory = (typeof categories)[number];
type Priority = (typeof priorities)[number];
type GoalStatus = "Active" | "Completed" | "Archived";
type GoalDisplayStatus = "active" | "completed" | "overdue" | "archived";
type Milestone = { id: string; title: string; completed: boolean; completedAt: string | null };
type Goal = {
  id: string;
  title: string;
  description: string;
  category: GoalCategory;
  priority: Priority;
  startDate: string;
  targetDate: string;
  status: GoalStatus;
  progress: { completed: number; total: number; percentage: number };
  milestones: Milestone[];
};
type GoalForm = Omit<Goal, "id" | "milestones" | "progress">;
type GoalFormValue = GoalForm;
type Filter = "All goals" | "Active" | "Completed" | "Overdue" | "Archived";

const dateString = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const shiftDate = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return dateString(date);
};

const emptyGoal = (): GoalForm => ({
  title: "",
  description: "",
  category: "Personal",
  priority: "Medium",
  startDate: dateString(new Date()),
  targetDate: shiftDate(30),
  status: "Active",
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOneOf<T extends string>(value: unknown, values: readonly T[]): value is T {
  return typeof value === "string" && values.includes(value as T);
}

function parseDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const date = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day
    ? date
    : null;
}

function parseProgress(value: unknown): Goal["progress"] {
  if (
    !isRecord(value) ||
    !Number.isInteger(value.completed) ||
    !Number.isInteger(value.total) ||
    !Number.isInteger(value.percentage) ||
    (value.completed as number) < 0 ||
    (value.total as number) < 0 ||
    (value.completed as number) > (value.total as number) ||
    (value.percentage as number) < 0 ||
    (value.percentage as number) > 100
  ) {
    throw new ApiError("The server returned invalid goal progress.", 0);
  }
  const completed = value.completed as number;
  const total = value.total as number;
  const percentage = value.percentage as number;
  if (percentage !== (total === 0 ? 0 : Math.round((completed / total) * 100))) {
    throw new ApiError("The server returned inconsistent goal progress.", 0);
  }
  return { completed, total, percentage };
}

function parseMilestone(value: unknown): Milestone {
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    typeof value.isCompleted !== "boolean" ||
    (value.completedAt !== undefined && value.completedAt !== null &&
      (typeof value.completedAt !== "string" || Number.isNaN(Date.parse(value.completedAt))))
  ) {
    throw new ApiError("The server returned an invalid milestone response.", 0);
  }
  return {
    id: value._id,
    title: value.title,
    completed: value.isCompleted,
    completedAt: typeof value.completedAt === "string" ? value.completedAt : null,
  };
}

function parseGoal(value: unknown, includeMilestones = false): Goal {
  const startDate = isRecord(value) ? parseDate(value.startDate) : null;
  const targetDate = isRecord(value) ? parseDate(value.targetDate) : null;
  if (
    !isRecord(value) ||
    typeof value._id !== "string" ||
    typeof value.title !== "string" ||
    (value.description !== undefined && typeof value.description !== "string") ||
    !isOneOf(value.category, categories) ||
    !isOneOf(value.priority, priorities) ||
    !isOneOf(value.status, ["Active", "Completed", "Archived"] as const) ||
    !startDate ||
    !targetDate ||
    targetDate < startDate ||
    (includeMilestones && !Array.isArray(value.milestones))
  ) {
    throw new ApiError("The server returned an invalid goal response.", 0);
  }
  const progress = parseProgress(value.progress);
  const milestones = includeMilestones ? (value.milestones as unknown[]).map(parseMilestone) : [];
  if (
    includeMilestones &&
    (milestones.length !== progress.total || milestones.filter((item) => item.completed).length !== progress.completed)
  ) {
    throw new ApiError("The server returned inconsistent goal milestones and progress.", 0);
  }
  return {
    id: value._id,
    title: value.title,
    description: typeof value.description === "string" ? value.description : "",
    category: value.category,
    priority: value.priority,
    startDate,
    targetDate,
    status: value.status,
    progress,
    milestones,
  };
}

function parseGoalResponse(value: unknown, includeMilestones = false): Goal {
  if (!isRecord(value) || value.success !== true) {
    throw new ApiError("The server returned an invalid goal response.", 0);
  }
  return parseGoal(value.data, includeMilestones);
}

function goalDisplayStatus(goal: Goal, currentDate: string): GoalDisplayStatus {
  if (goal.status === "Archived") return "archived";
  if (goal.status === "Completed" || (goal.progress.total > 0 && goal.progress.completed === goal.progress.total)) {
    return "completed";
  }
  if (goal.targetDate < currentDate) return "overdue";
  return "active";
}

function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

async function fetchGoals(): Promise<Goal[]> {
  const pageSize = 100;
  const goals: Goal[] = [];
  let page = 1;
  let total = 0;
  do {
    const result = await apiRequest(`/goals?page=${page}&limit=${pageSize}`);
    if (
      !isRecord(result) ||
      result.success !== true ||
      !Array.isArray(result.data) ||
      !isRecord(result.pagination) ||
      !Number.isInteger(result.pagination.total) ||
      (result.pagination.total as number) < 0
    ) {
      throw new ApiError("The server returned an invalid goals response.", 0);
    }
    if (result.data.length === 0 && goals.length < (result.pagination.total as number)) {
      throw new ApiError("The goal list could not be loaded completely. Please retry.", 0);
    }
    goals.push(...result.data.map((goal) => parseGoal(goal)));
    total = result.pagination.total as number;
    page += 1;
  } while (goals.length < total);
  return goals;
}

function sortGoals(goals: Goal[]) {
  return [...goals].sort((a, b) => a.targetDate.localeCompare(b.targetDate) || a.id.localeCompare(b.id));
}

function formatDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatCompletedAt(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function GoalFormModal({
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

function GoalDetailsModal({
  goal,
  onClose,
  onToggleMilestone,
  onAddMilestone,
  onEditMilestone,
  onDeleteMilestone,
  onRetry,
  isLoading,
  isBusy,
  error,
}: {
  goal: Goal | null;
  onClose: () => void;
  onToggleMilestone: (goalId: string, milestoneId: string, completed: boolean) => Promise<void>;
  onAddMilestone: (goalId: string, title: string) => Promise<boolean>;
  onEditMilestone: (goalId: string, milestoneId: string, title: string) => Promise<boolean>;
  onDeleteMilestone: (goalId: string, milestoneId: string) => Promise<void>;
  onRetry: () => void;
  isLoading: boolean;
  isBusy: boolean;
  error: string;
}) {
  const [newMilestone, setNewMilestone] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const completed = goal?.progress.completed ?? 0;
  const goalId = goal?.id;

  const addMilestone = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = newMilestone.trim();
    if (!title || !goalId || isBusy) return;
    void onAddMilestone(goalId, title).then((saved) => {
      if (saved) setNewMilestone("");
    });
  };

  const saveMilestone = (event: FormEvent<HTMLFormElement>, milestoneId: string) => {
    event.preventDefault();
    const title = editingTitle.trim();
    if (!title || !goalId || isBusy) return;
    void onEditMilestone(goalId, milestoneId, title).then((saved) => {
      if (saved) setEditingId(null);
    });
  };

  return (
    <div className="goal-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !isBusy) onClose(); }}>
      <section className="goal-details-modal" role="dialog" aria-modal="true" aria-labelledby="goal-details-title">
        {isLoading ? (
          <div className="goal-loading-state" role="status">Loading goal and milestones…</div>
        ) : !goal ? (
          <div className="goal-loading-state" role="alert"><span>{error || "Goal details are unavailable."}</span><div><button type="button" className="goal-secondary-button" onClick={onClose}>Close</button><button type="button" className="goal-primary-button" onClick={onRetry}>Retry</button></div></div>
        ) : <>
        <div className="goal-modal-heading">
          <div><span className="app-kicker">{goal.category.toUpperCase()} · {goal.priority.toUpperCase()} PRIORITY</span><h2 id="goal-details-title">{goal.title}</h2><p>{goal.description || "A goal is a direction worth moving toward."}</p></div>
          <button type="button" className="goal-modal-close" onClick={onClose} disabled={isBusy} aria-label="Close goal details"><AppIcon name="close" size={17} /></button>
        </div>
        <div className="goal-detail-progress"><div><span>Overall progress</span><strong>{goal.progress.percentage}%</strong></div><div className="goal-progress-track"><i style={{ width: `${goal.progress.percentage}%` }} /></div><span>{completed} of {goal.progress.total} milestones complete</span></div>
        <div className="milestone-section-heading"><div><h3>Milestones</h3><span>Break your goal into meaningful steps.</span></div><span>{goal.milestones.length}</span></div>
        {error && <div className="goal-request-error" role="alert"><span>{error}</span><button type="button" className="goal-secondary-button" onClick={onRetry} disabled={isBusy}>Refresh</button></div>}
        {goal.milestones.length > 0 ? (
          <ul className="milestone-list">
            {goal.milestones.map((milestone) => (
              <li className={`milestone-item${milestone.completed ? " milestone-completed" : ""}`} key={milestone.id}>
                <button type="button" className="milestone-check" disabled={isBusy} aria-label={`${milestone.completed ? "Mark incomplete" : "Complete"}: ${milestone.title}`} aria-pressed={milestone.completed} onClick={() => void onToggleMilestone(goal.id, milestone.id, !milestone.completed)}><AppIcon name="check" size={14} /></button>
                {editingId === milestone.id ? (
                  <form className="milestone-edit-form" onSubmit={(event) => saveMilestone(event, milestone.id)}><input autoFocus maxLength={160} value={editingTitle} onChange={(event) => setEditingTitle(event.target.value)} aria-label="Milestone title" disabled={isBusy} /><button type="submit" aria-label="Save milestone" disabled={isBusy}><AppIcon name="check" size={14} /></button></form>
                ) : <div className="milestone-copy"><span className="milestone-title">{milestone.title}</span>{milestone.completed && milestone.completedAt && <span className="milestone-completed-date" title={milestone.completedAt}>Completed {formatCompletedAt(milestone.completedAt)}</span>}</div>}
                <div className="milestone-actions">
                  <button type="button" aria-label={`Edit milestone: ${milestone.title}`} disabled={isBusy} onClick={() => { setEditingId(milestone.id); setEditingTitle(milestone.title); }}><AppIcon name="edit" size={14} /></button>
                  <button type="button" aria-label={`Delete milestone: ${milestone.title}`} disabled={isBusy} onClick={() => void onDeleteMilestone(goal.id, milestone.id)}><AppIcon name="trash" size={14} /></button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="milestone-empty"><AppIcon name="goals" size={19} /><strong>No milestones yet</strong><span>Add a small step to start building momentum.</span></div>
        )}
        <form className="milestone-add-form" onSubmit={addMilestone}><input maxLength={160} value={newMilestone} onChange={(event) => setNewMilestone(event.target.value)} placeholder="Add a milestone..." aria-label="New milestone title" disabled={isBusy} /><button type="submit" disabled={!newMilestone.trim() || isBusy}><AppIcon name="plus" size={15} /> Add milestone</button></form>
        <div className="goal-detail-footer"><span>Target date · {formatDate(goal.targetDate)}</span><button type="button" className="goal-secondary-button" onClick={onClose} disabled={isBusy}>Done</button></div>
        </>}
      </section>
    </div>
  );
}

function GoalCard({
  goal,
  currentDate,
  disabled,
  onOpen,
  onEdit,
  onDelete,
}: {
  goal: Goal;
  currentDate: string;
  disabled: boolean;
  onOpen: (goal: Goal) => void;
  onEdit: (goal: Goal) => void;
  onDelete: (goal: Goal) => void;
}) {
  const status = goalDisplayStatus(goal, currentDate);
  return (
    <article className="goal-card">
      <div className="goal-card-top"><span className={`goal-category-badge goal-category-${goal.category.toLowerCase()}`}>{goal.category}</span><div className="goal-card-actions"><button type="button" aria-label={`Edit ${goal.title}`} onClick={() => onEdit(goal)} disabled={disabled}><AppIcon name="edit" size={14} /></button><button type="button" className="goal-delete-action" aria-label={`Delete ${goal.title}`} onClick={() => onDelete(goal)} disabled={disabled}><AppIcon name="trash" size={14} /></button></div></div>
      <button className="goal-card-main" type="button" onClick={() => onOpen(goal)} aria-label={`Open goal: ${goal.title}`}>
        <span className="goal-priority"><i className={`priority-dot priority-${goal.priority.toLowerCase()}`} />{goal.priority} priority</span>
        <h3>{goal.title}</h3>
        <p>{goal.description || "No description added."}</p>
      </button>
      <div className="goal-card-progress"><div><span>Progress</span><strong>{goal.progress.percentage}%</strong></div><div className="goal-progress-track"><i style={{ width: `${goal.progress.percentage}%` }} /></div></div>
      <div className="goal-card-meta"><span><AppIcon name="check" size={13} />{goal.progress.completed} / {goal.progress.total} milestones</span><span className={`goal-status goal-status-${status}`}>{status}</span></div>
      <button type="button" className="goal-card-footer" onClick={() => onOpen(goal)}><span>Target · {formatDate(goal.targetDate)}</span><span>{status === "overdue" ? "Review goal" : status === "completed" ? "View details" : "View milestones"} <AppIcon name="arrow" size={12} /></span></button>
    </article>
  );
}

function GoalsPage() {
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

  const refreshGoalDetails = async (goalId: string): Promise<Goal> => {
    const result = await apiRequest(`/goals/${encodeURIComponent(goalId)}`);
    return parseGoalResponse(result, true);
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
      const result = editingGoalId === null
        ? await apiRequest("/goals", { method: "POST", body })
        : await apiRequest(`/goals/${encodeURIComponent(editingGoalId)}`, { method: "PATCH", body });
      const updated = parseGoalResponse(result);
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
      const result = await apiRequest(`/goals/${encodeURIComponent(goal.id)}`, { method: "DELETE" });
      if (!isRecord(result) || result.success !== true || !isRecord(result.data) || result.data.id !== goal.id) {
        throw new ApiError("The server returned an invalid delete response.", 0);
      }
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
      const result = await apiRequest(path, { method, body });
      if (!isRecord(result) || result.success !== true || !isRecord(result.data)) {
        throw new ApiError("The server returned an invalid milestone response.", 0);
      }
      if (method === "DELETE") {
        if (typeof result.data.id !== "string") {
          throw new ApiError("The server returned an invalid milestone delete response.", 0);
        }
      } else {
        parseMilestone(result.data);
      }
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
      <div className="goals-session-notice"><span className="sample-indicator" /><span><strong>Saved to your account</strong> Goals and milestones are securely stored with your LifeOS account.</span></div>
      {(loadError || actionError) && (
        <div className="goal-error-banner" role="alert">
          <span>{loadError || actionError}</span>
          {loadError && <button type="button" className="goal-secondary-button" onClick={() => setReloadKey((key) => key + 1)}>Retry</button>}
        </div>
      )}
      <section className="goals-page-heading" aria-labelledby="goals-title">
        <div><span className="app-kicker">MAKE PROGRESS THAT MATTERS</span><h2 id="goals-title">Goals</h2><p>Keep your next milestone—and the bigger picture—in view.</p></div>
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
          <div><h3 id="goal-list-title">Your goals <span>{visibleGoals.length}</span></h3><p>Big things happen one milestone at a time.</p></div>
          <div className="goal-filters" role="group" aria-label="Filter goals">
            {(["All goals", "Active", "Completed", "Overdue", "Archived"] as const).map((value) => (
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
          <div className="goal-empty-state"><span><AppIcon name="goals" size={21} /></span><h3>{goals.length === 0 ? "Start with a goal that matters" : `No ${filter.toLowerCase()} goals`}</h3><p>{goals.length === 0 ? "Give something you care about a little direction. You can add milestones as you go." : "Try another filter to see more of your goals."}</p>{goals.length === 0 ? <button className="goal-primary-button" type="button" onClick={openNewGoal}><AppIcon name="plus" size={15} /> Create a goal</button> : <button className="goal-secondary-button" type="button" onClick={() => setFilter("All goals")}>Show all goals</button>}</div>
        )}
      </section>
      <p className="goals-disclaimer">Goal progress is calculated from your saved milestones.</p>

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

export default GoalsPage;
