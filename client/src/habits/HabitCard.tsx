import { currentStreak, frequencyLabel, isCompleted, longestStreak } from "./habitCalculations";
import type { Habit } from "./types";
import AppIcon from "../components/AppIcon";
export function HabitCard({
  habit,
  today,
  disabled,
  onToggle,
  onEdit,
  onDelete,
}: {
  habit: Habit;
  today: string;
  disabled: boolean;
  onToggle: (habit: Habit) => void;
  onEdit: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
}) {
  const completedToday = isCompleted(habit, today);
  const current = currentStreak(habit, today);
  const longest = longestStreak(habit, today);
  const total = habit.completedDates.length;

  return (
    <article className={`habit-card${completedToday ? " habit-card-complete" : ""}`}>
      <div className="habit-card-top">
        <span className={`habit-category-icon habit-category-${habit.category.toLowerCase()}`}><AppIcon name={habit.category === "Health" ? "habits" : habit.category === "Learning" ? "analytics" : habit.category === "Personal" ? "spark" : "overview"} size={17} /></span>
        <div className="habit-card-actions">
          <button type="button" aria-label={`Edit ${habit.name}`} onClick={() => onEdit(habit)} disabled={disabled}><AppIcon name="edit" size={14} /></button>
          <button type="button" className="habit-remove-action" aria-label={`Delete ${habit.name}`} onClick={() => onDelete(habit)} disabled={disabled}><AppIcon name="trash" size={14} /></button>
        </div>
      </div>
      <div className="habit-card-heading">
        <div><h3>{habit.name}</h3><span>{habit.category} <i /> {frequencyLabel(habit)}</span></div>
      </div>
      {habit.description && <p className="habit-card-description">{habit.description}</p>}
      <div className="habit-card-stats">
        <div><span className="habit-stat-icon streak-icon">♨</span><strong>{current}</strong><span>current streak</span></div>
        <div><span className="habit-stat-icon longest-icon">↗</span><strong>{longest}</strong><span>best streak</span></div>
        <div><span className="habit-stat-icon total-icon"><AppIcon name="check" size={12} /></span><strong>{total}</strong><span>days completed</span></div>
      </div>
      <button
        type="button"
        className={`habit-completion-button${completedToday ? " is-completed" : ""}`}
        onClick={() => onToggle(habit)}
        aria-pressed={completedToday}
        disabled={disabled}
      >
        <AppIcon name={completedToday ? "check" : "plus"} size={15} />
        {completedToday ? "Completed today · Undo" : "Mark complete"}
      </button>
    </article>
  );
}

