import { useMemo, useState, type FormEvent } from "react";
import AppIcon from "./AppIcon";

const categories = ["Learning", "Career", "Fitness", "Personal"] as const;
const priorities = ["Low", "Medium", "High"] as const;
type GoalCategory = (typeof categories)[number];
type Priority = (typeof priorities)[number];
type GoalStatus = "active" | "completed" | "overdue";

type Milestone = { id: number; title: string; completed: boolean };
type Goal = {
  id: number;
  title: string;
  description: string;
  category: GoalCategory;
  priority: Priority;
  startDate: string;
  targetDate: string;
  milestones: Milestone[];
};
type GoalFormValue = Omit<Goal, "id" | "milestones">;
type Filter = "All goals" | "Active" | "Completed" | "Overdue";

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

const today = dateString(new Date());

const sampleGoals: Goal[] = [
  {
    id: 1,
    title: "Build my portfolio",
    description: "Create a thoughtful portfolio that reflects the work I want to do next.",
    category: "Career",
    priority: "High",
    startDate: shiftDate(-25),
    targetDate: shiftDate(36),
    milestones: [
      { id: 11, title: "Choose portfolio direction", completed: true },
      { id: 12, title: "Write project stories", completed: true },
      { id: 13, title: "Design the home page", completed: false },
      { id: 14, title: "Share for feedback", completed: false },
    ],
  },
  {
    id: 2,
    title: "Finish a UX research course",
    description: "Complete the course and apply the methods to a small practice project.",
    category: "Learning",
    priority: "Medium",
    startDate: shiftDate(-48),
    targetDate: shiftDate(-5),
    milestones: [
      { id: 21, title: "Complete research fundamentals", completed: true },
      { id: 22, title: "Study interview techniques", completed: false },
      { id: 23, title: "Finish final project", completed: false },
    ],
  },
  {
    id: 3,
    title: "Run my first 10K",
    description: "Build up distance steadily and enjoy the process along the way.",
    category: "Fitness",
    priority: "Low",
    startDate: shiftDate(-80),
    targetDate: shiftDate(-2),
    milestones: [
      { id: 31, title: "Build a weekly running rhythm", completed: true },
      { id: 32, title: "Complete an 8K practice run", completed: true },
      { id: 33, title: "Finish the 10K", completed: true },
    ],
  },
];

const emptyGoal = (): GoalFormValue => ({
  title: "",
  description: "",
  category: "Personal",
  priority: "Medium",
  startDate: today,
  targetDate: shiftDate(30),
});

function goalProgress(goal: Goal) {
  if (goal.milestones.length === 0) return 0;
  const done = goal.milestones.filter((milestone) => milestone.completed).length;
  return Math.round((done / goal.milestones.length) * 100);
}

function goalStatus(goal: Goal): GoalStatus {
  if (goal.milestones.length > 0 && goal.milestones.every((milestone) => milestone.completed)) return "completed";
  if (goal.targetDate < today) return "overdue";
  return "active";
}

function formatDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function GoalFormModal({
  initialValue,
  editing,
  onClose,
  onSave,
}: {
  initialValue: GoalFormValue;
  editing: boolean;
  onClose: () => void;
  onSave: (value: GoalFormValue) => void;
}) {
  const [form, setForm] = useState(initialValue);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave(form);
  };

  return (
    <div className="goal-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="goal-modal" role="dialog" aria-modal="true" aria-labelledby="goal-form-title">
        <div className="goal-modal-heading">
          <div><span className="app-kicker">{editing ? "REFINE YOUR DIRECTION" : "MAKE SPACE FOR A BIG IDEA"}</span><h2 id="goal-form-title">{editing ? "Edit goal" : "Create a goal"}</h2><p>Keep this goal clear, personal, and yours.</p></div>
          <button type="button" className="goal-modal-close" onClick={onClose} aria-label="Close goal form"><AppIcon name="close" size={17} /></button>
        </div>
        <form className="goal-form" onSubmit={submit}>
          <label className="goal-form-field goal-form-wide"><span>Goal title</span><input autoFocus required maxLength={90} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Learn conversational Spanish" /></label>
          <label className="goal-form-field goal-form-wide"><span>Description</span><textarea rows={3} maxLength={260} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="What will achieving this goal mean to you?" /></label>
          <label className="goal-form-field"><span>Category</span><select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as GoalCategory })}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
          <label className="goal-form-field"><span>Priority</span><select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as Priority })}>{priorities.map((priority) => <option key={priority}>{priority}</option>)}</select></label>
          <label className="goal-form-field"><span>Start date</span><input type="date" required value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></label>
          <label className="goal-form-field"><span>Target completion date</span><input type="date" required min={form.startDate} value={form.targetDate} onChange={(event) => setForm({ ...form, targetDate: event.target.value })} /></label>
          <div className="goal-form-actions goal-form-wide"><button className="goal-secondary-button" type="button" onClick={onClose}>Cancel</button><button className="goal-primary-button" type="submit"><AppIcon name={editing ? "check" : "plus"} size={15} />{editing ? "Save changes" : "Create goal"}</button></div>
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
}: {
  goal: Goal;
  onClose: () => void;
  onToggleMilestone: (goalId: number, milestoneId: number) => void;
  onAddMilestone: (goalId: number, title: string) => void;
  onEditMilestone: (goalId: number, milestoneId: number, title: string) => void;
  onDeleteMilestone: (goalId: number, milestoneId: number) => void;
}) {
  const [newMilestone, setNewMilestone] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const completed = goal.milestones.filter((milestone) => milestone.completed).length;

  const addMilestone = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = newMilestone.trim();
    if (!title) return;
    onAddMilestone(goal.id, title);
    setNewMilestone("");
  };

  const saveMilestone = (event: FormEvent<HTMLFormElement>, milestoneId: number) => {
    event.preventDefault();
    const title = editingTitle.trim();
    if (!title) return;
    onEditMilestone(goal.id, milestoneId, title);
    setEditingId(null);
  };

  return (
    <div className="goal-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="goal-details-modal" role="dialog" aria-modal="true" aria-labelledby="goal-details-title">
        <div className="goal-modal-heading">
          <div><span className="app-kicker">{goal.category.toUpperCase()} · {goal.priority.toUpperCase()} PRIORITY</span><h2 id="goal-details-title">{goal.title}</h2><p>{goal.description || "A goal is a direction worth moving toward."}</p></div>
          <button type="button" className="goal-modal-close" onClick={onClose} aria-label="Close goal details"><AppIcon name="close" size={17} /></button>
        </div>
        <div className="goal-detail-progress"><div><span>Overall progress</span><strong>{goalProgress(goal)}%</strong></div><div className="goal-progress-track"><i style={{ width: `${goalProgress(goal)}%` }} /></div><span>{completed} of {goal.milestones.length} milestones complete</span></div>
        <div className="milestone-section-heading"><div><h3>Milestones</h3><span>Break your goal into meaningful steps.</span></div><span>{goal.milestones.length}</span></div>
        {goal.milestones.length > 0 ? (
          <ul className="milestone-list">
            {goal.milestones.map((milestone) => (
              <li className={`milestone-item${milestone.completed ? " milestone-completed" : ""}`} key={milestone.id}>
                <button type="button" className="milestone-check" aria-label={`${milestone.completed ? "Mark incomplete" : "Complete"}: ${milestone.title}`} aria-pressed={milestone.completed} onClick={() => onToggleMilestone(goal.id, milestone.id)}><AppIcon name="check" size={14} /></button>
                {editingId === milestone.id ? (
                  <form className="milestone-edit-form" onSubmit={(event) => saveMilestone(event, milestone.id)}><input autoFocus maxLength={100} value={editingTitle} onChange={(event) => setEditingTitle(event.target.value)} aria-label="Milestone title" /><button type="submit" aria-label="Save milestone"><AppIcon name="check" size={14} /></button></form>
                ) : <span className="milestone-title">{milestone.title}</span>}
                <div className="milestone-actions">
                  <button type="button" aria-label={`Edit milestone: ${milestone.title}`} onClick={() => { setEditingId(milestone.id); setEditingTitle(milestone.title); }}><AppIcon name="edit" size={14} /></button>
                  <button type="button" aria-label={`Delete milestone: ${milestone.title}`} onClick={() => onDeleteMilestone(goal.id, milestone.id)}><AppIcon name="trash" size={14} /></button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="milestone-empty"><AppIcon name="goals" size={19} /><strong>No milestones yet</strong><span>Add a small step to start building momentum.</span></div>
        )}
        <form className="milestone-add-form" onSubmit={addMilestone}><input maxLength={100} value={newMilestone} onChange={(event) => setNewMilestone(event.target.value)} placeholder="Add a milestone..." aria-label="New milestone title" /><button type="submit" disabled={!newMilestone.trim()}><AppIcon name="plus" size={15} /> Add milestone</button></form>
        <div className="goal-detail-footer"><span>Target date · {formatDate(goal.targetDate)}</span><button type="button" className="goal-secondary-button" onClick={onClose}>Done</button></div>
      </section>
    </div>
  );
}

function GoalCard({
  goal,
  onOpen,
  onEdit,
  onDelete,
}: {
  goal: Goal;
  onOpen: (goal: Goal) => void;
  onEdit: (goal: Goal) => void;
  onDelete: (goal: Goal) => void;
}) {
  const status = goalStatus(goal);
  const completeCount = goal.milestones.filter((milestone) => milestone.completed).length;
  return (
    <article className="goal-card">
      <div className="goal-card-top"><span className={`goal-category-badge goal-category-${goal.category.toLowerCase()}`}>{goal.category}</span><div className="goal-card-actions"><button type="button" aria-label={`Edit ${goal.title}`} onClick={() => onEdit(goal)}><AppIcon name="edit" size={14} /></button><button type="button" className="goal-delete-action" aria-label={`Delete ${goal.title}`} onClick={() => onDelete(goal)}><AppIcon name="trash" size={14} /></button></div></div>
      <button className="goal-card-main" type="button" onClick={() => onOpen(goal)} aria-label={`Open goal: ${goal.title}`}>
        <span className="goal-priority"><i className={`priority-dot priority-${goal.priority.toLowerCase()}`} />{goal.priority} priority</span>
        <h3>{goal.title}</h3>
        <p>{goal.description || "No description added."}</p>
      </button>
      <div className="goal-card-progress"><div><span>Progress</span><strong>{goalProgress(goal)}%</strong></div><div className="goal-progress-track"><i style={{ width: `${goalProgress(goal)}%` }} /></div></div>
      <div className="goal-card-meta"><span><AppIcon name="check" size={13} />{completeCount} / {goal.milestones.length} milestones</span><span className={`goal-status goal-status-${status}`}>{status}</span></div>
      <button type="button" className="goal-card-footer" onClick={() => onOpen(goal)}><span>Target · {formatDate(goal.targetDate)}</span><span>{status === "overdue" ? "Review goal" : status === "completed" ? "View details" : "View milestones"} <AppIcon name="arrow" size={12} /></span></button>
    </article>
  );
}

function GoalsPage() {
  const [goals, setGoals] = useState(sampleGoals);
  const [filter, setFilter] = useState<Filter>("All goals");
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [formInitial, setFormInitial] = useState<GoalFormValue>(emptyGoal);
  const [editingGoalId, setEditingGoalId] = useState<number | null>(null);
  const [selectedGoalId, setSelectedGoalId] = useState<number | null>(null);

  const counts = useMemo(() => {
    const active = goals.filter((goal) => goalStatus(goal) === "active").length;
    const completed = goals.filter((goal) => goalStatus(goal) === "completed").length;
    const overdue = goals.filter((goal) => goalStatus(goal) === "overdue").length;
    const totalMilestones = goals.reduce((sum, goal) => sum + goal.milestones.length, 0);
    const completedMilestones = goals.reduce((sum, goal) => sum + goal.milestones.filter((milestone) => milestone.completed).length, 0);
    return {
      total: goals.length,
      active,
      completed,
      overdue,
      progress: totalMilestones === 0 ? 0 : Math.round((completedMilestones / totalMilestones) * 100),
    };
  }, [goals]);

  const visibleGoals = useMemo(() => goals.filter((goal) => {
    if (filter === "All goals") return true;
    return goalStatus(goal) === filter.toLowerCase();
  }), [filter, goals]);
  const selectedGoal = goals.find((goal) => goal.id === selectedGoalId) ?? null;

  const openNewGoal = () => {
    setFormInitial(emptyGoal());
    setEditingGoalId(null);
    setGoalModalOpen(true);
  };
  const editGoal = (goal: Goal) => {
    const { id: _id, milestones: _milestones, ...value } = goal;
    setFormInitial(value);
    setEditingGoalId(goal.id);
    setGoalModalOpen(true);
  };
  const saveGoal = (value: GoalFormValue) => {
    if (editingGoalId === null) {
      setGoals((current) => [...current, {
        ...value,
        id: Math.max(0, ...current.map((goal) => goal.id)) + 1,
        milestones: [],
      }]);
    } else {
      setGoals((current) => current.map((goal) => goal.id === editingGoalId ? { ...goal, ...value } : goal));
    }
    setGoalModalOpen(false);
    setEditingGoalId(null);
  };
  const deleteGoal = (goal: Goal) => {
    setGoals((current) => current.filter((item) => item.id !== goal.id));
    if (selectedGoalId === goal.id) setSelectedGoalId(null);
  };
  const updateMilestone = (goalId: number, milestoneId: number, update: (milestone: Milestone) => Milestone) => {
    setGoals((current) => current.map((goal) => goal.id === goalId
      ? { ...goal, milestones: goal.milestones.map((milestone) => milestone.id === milestoneId ? update(milestone) : milestone) }
      : goal));
  };
  const toggleMilestone = (goalId: number, milestoneId: number) => {
    updateMilestone(goalId, milestoneId, (milestone) => ({ ...milestone, completed: !milestone.completed }));
  };
  const addMilestone = (goalId: number, title: string) => {
    setGoals((current) => current.map((goal) => goal.id === goalId
      ? {
        ...goal,
        milestones: [
          ...goal.milestones,
          { id: Math.max(0, ...goal.milestones.map((milestone) => milestone.id)) + 1, title, completed: false },
        ],
      }
      : goal));
  };
  const editMilestone = (goalId: number, milestoneId: number, title: string) => {
    updateMilestone(goalId, milestoneId, (milestone) => ({ ...milestone, title }));
  };
  const deleteMilestone = (goalId: number, milestoneId: number) => {
    setGoals((current) => current.map((goal) => goal.id === goalId
      ? { ...goal, milestones: goal.milestones.filter((milestone) => milestone.id !== milestoneId) }
      : goal));
  };

  return (
    <div className="goals-page">
      <div className="goals-session-notice"><span className="sample-indicator" /><span><strong>Session-only sample data</strong> Changes are temporary and stay in this page.</span></div>
      <section className="goals-page-heading" aria-labelledby="goals-title">
        <div><span className="app-kicker">MAKE PROGRESS THAT MATTERS</span><h2 id="goals-title">Goals</h2><p>Keep your next milestone—and the bigger picture—in view.</p></div>
        <button type="button" className="goal-primary-button goal-add-button" onClick={openNewGoal}><AppIcon name="plus" size={16} /> New goal</button>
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
            {(["All goals", "Active", "Completed", "Overdue"] as const).map((value) => (
              <button type="button" key={value} className={filter === value ? "goal-filter-active" : ""} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value}<span>{value === "All goals" ? counts.total : value === "Active" ? counts.active : value === "Completed" ? counts.completed : counts.overdue}</span></button>
            ))}
          </div>
        </div>
        {visibleGoals.length > 0 ? (
          <div className="goal-cards-grid">
            {visibleGoals.map((goal) => <GoalCard key={goal.id} goal={goal} onOpen={(item) => setSelectedGoalId(item.id)} onEdit={editGoal} onDelete={deleteGoal} />)}
          </div>
        ) : (
          <div className="goal-empty-state"><span><AppIcon name="goals" size={21} /></span><h3>{goals.length === 0 ? "Start with a goal that matters" : `No ${filter.toLowerCase()} goals`}</h3><p>{goals.length === 0 ? "Give something you care about a little direction. You can add milestones as you go." : "Try another filter to see more of your goals."}</p>{goals.length === 0 ? <button className="goal-primary-button" type="button" onClick={openNewGoal}><AppIcon name="plus" size={15} /> Create a goal</button> : <button className="goal-secondary-button" type="button" onClick={() => setFilter("All goals")}>Show all goals</button>}</div>
        )}
      </section>
      <p className="goals-disclaimer">Goals and milestones shown here are illustrative and are only kept in this page session.</p>

      {goalModalOpen && <GoalFormModal initialValue={formInitial} editing={editingGoalId !== null} onClose={() => setGoalModalOpen(false)} onSave={saveGoal} />}
      {selectedGoal && <GoalDetailsModal goal={selectedGoal} onClose={() => setSelectedGoalId(null)} onToggleMilestone={toggleMilestone} onAddMilestone={addMilestone} onEditMilestone={editMilestone} onDeleteMilestone={deleteMilestone} />}
    </div>
  );
}

export default GoalsPage;
