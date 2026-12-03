import { useState, type FormEvent } from "react";
import { formatCompletedAt, formatDate } from "./dateUtils";
import type { Goal } from "./types";
import AppIcon from "../components/AppIcon";

export function GoalDetailsModal({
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

