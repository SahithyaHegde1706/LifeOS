import { formatDate } from "./dateUtils";
import { goalDisplayStatus } from "./goalUtils";
import type { Goal } from "./types";
import AppIcon from "../components/AppIcon";

export function GoalCard({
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
      <div className="goal-card-top"><div className="goal-card-actions"><button type="button" aria-label={`Edit ${goal.title}`} onClick={() => onEdit(goal)} disabled={disabled}><AppIcon name="edit" size={14} /></button><button type="button" className="goal-delete-action" aria-label={`Delete ${goal.title}`} onClick={() => onDelete(goal)} disabled={disabled}><AppIcon name="trash" size={14} /></button></div></div>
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

