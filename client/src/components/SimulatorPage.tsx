import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../api/client";
import { fetchAnalyticsData, localDateKey, type ActivityCategory, type AnalyticsData } from "../analytics/analyticsData";
import AppIcon from "./AppIcon";
import {
  createBaseline,
  createInitialScenario,
  DAILY_CAPACITY_MINUTES,
  projectRoutine,
  resetScenario,
  taskDuration,
  type Scenario,
  type ScenarioBlock,
} from "../simulator/simulatorData";

const categories: ActivityCategory[] = ["Work", "Learning", "Fitness", "Personal", "Other"];
const projectionCategories = [...categories, "Habits", "Goal time"];
const formatMinutes = (minutes: number) => {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const remainder = safe % 60;
  return hours ? `${hours}h ${remainder}m` : `${remainder}m`;
};

export default function SimulatorPage() {
  const { expireSession } = useAuth();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ActivityCategory>("Learning");
  const [minutes, setMinutes] = useState(60);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetchAnalyticsData().then((result) => {
      if (active) setData(result);
    }).catch((requestError: unknown) => {
      if (!active) return;
      setError(requestError instanceof ApiError ? requestError.message : "Something went wrong. Please try again.");
      if (requestError instanceof ApiError && requestError.status === 401) expireSession();
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [expireSession, retryCount]);

  const today = localDateKey(new Date());
  const baseline = useMemo(() => data ? createBaseline(data, today) : null, [data, today]);
  const baselineScenario = useMemo(() => baseline ? createInitialScenario(baseline) : null, [baseline]);
  const proposed = scenario ?? baselineScenario;
  const currentProjection = useMemo(() => baseline && baselineScenario ? projectRoutine(baseline, baselineScenario) : null, [baseline, baselineScenario]);
  const proposedProjection = useMemo(() => baseline && proposed ? projectRoutine(baseline, proposed) : null, [baseline, proposed]);

  if (loading) return <div className="simulator-page simulator-feedback" role="status">Loading your routine…</div>;
  if (error || !data || !baseline || !proposed || !currentProjection || !proposedProjection) {
    return <div className="simulator-page simulator-feedback" role="alert"><p>{error || "Your routine is unavailable."}</p><button className="button button-quiet button-small" onClick={() => setRetryCount((n) => n + 1)}>Retry</button></div>;
  }

  const update = (mutate: (current: Scenario) => Scenario) => setScenario((current) => mutate(current ?? createInitialScenario(baseline)));
  const addBlock = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle || minutes <= 0) return;
    const block: ScenarioBlock = { id: `scenario-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, title: cleanTitle, category, minutes: Math.round(minutes) };
    update((current) => ({ ...current, blocks: [...current.blocks, block] }));
    setTitle("");
  };
  const reset = () => { setScenario(resetScenario(baseline)); setTitle(""); };
  const difference = proposedProjection.dailyMinutes - currentProjection.dailyMinutes;
  const changed = scenario !== null && (
    JSON.stringify(scenario) !== JSON.stringify(baselineScenario)
  );

  return (
    <div className="simulator-page">
      <header className="simulator-page-heading">
        <div><span className="app-kicker">PLAN WITH ROOM TO ADJUST</span><h2>What-if Simulator</h2><p>Try routine changes against your real planner, habits, and goals.</p></div>
        <button className="button button-quiet button-small simulator-reset" type="button" onClick={reset}><AppIcon name="close" size={14} /> Reset scenario</button>
      </header>

      <aside className="simulator-note"><AppIcon name="spark" size={16} /><span>Everything here is temporary. Scenario edits stay in this page and never update your saved LifeOS records.</span></aside>

      <section className="simulator-context-grid" aria-label="Routine baseline context">
        <article className="simulator-context-card"><span>Recorded activity average</span><strong>{formatMinutes(baseline.recordedDailyAverage)}<small> / day</small></strong><p>Daily average across the last 30 local calendar days, including days with no activity records.</p></article>
        <article className="simulator-context-card"><span>Today's planner commitments</span><strong>{formatMinutes(baseline.plannerMinutes)}<small> scheduled</small></strong><p>{baseline.plannerTasks.length ? `${baseline.plannerTasks.length} timed ${baseline.plannerTasks.length === 1 ? "task" : "tasks"} from your planner.` : "No timed tasks scheduled today."}</p></article>
        <article className="simulator-context-card"><span>Planning capacity</span><strong>16<small> hours / day</small></strong><p>A planning reference for waking hours used in the capacity comparison.</p></article>
      </section>

      <section className="simulator-comparison" aria-labelledby="simulator-comparison-title">
        <div className="simulator-section-heading"><div><span className="app-kicker">DAILY PLAN · WEEKLY PROJECTION</span><h3 id="simulator-comparison-title">Your routine, side by side</h3></div><span className={`simulator-change${difference > 0 ? " is-up" : difference < 0 ? " is-down" : ""}`}>{difference > 0 ? "+" : ""}{formatMinutes(difference)} / day</span></div>
        <div className="simulator-projection-grid">
          {[{ label: "Current routine", projection: currentProjection }, { label: "Proposed routine", projection: proposedProjection }].map(({ label, projection }) => (
            <article className="simulator-projection-card" key={label}>
              <div className="simulator-projection-top"><h4>{label}</h4><span>{formatMinutes(projection.dailyMinutes)} / day</span></div>
              <div className="simulator-capacity-track" aria-label={`${label}: ${formatMinutes(projection.dailyMinutes)} of 16 hours allocated`}><i style={{ width: `${Math.min(100, projection.dailyMinutes / DAILY_CAPACITY_MINUTES * 100)}%` }} /></div>
              <div className="simulator-projection-stats"><span>{formatMinutes(projection.weeklyMinutes)} projected / week</span><strong className={projection.overAllocatedMinutes ? "simulator-over" : ""}>{projection.overAllocatedMinutes ? `${formatMinutes(projection.overAllocatedMinutes)} over capacity` : `${formatMinutes(projection.remainingDailyMinutes)} available / day`}</strong></div>
            </article>
          ))}
        </div>
        {proposedProjection.conflicts.length > 0 && <div className="simulator-warning" role="status"><strong>Possible planner overlaps</strong><span>{proposedProjection.conflicts.join(" · ")}</span></div>}
        {proposedProjection.overAllocatedMinutes > 0 && <div className="simulator-warning" role="status"><strong>Over daily capacity</strong><span>Your proposed commitments exceed the 16 hour planning reference by {formatMinutes(proposedProjection.overAllocatedMinutes)}.</span></div>}
        <div className="simulator-category-list" aria-label="Proposed time by category">
          <div className="simulator-category-caption"><span>Proposed allocation</span><span>Daily · weekly</span></div>
          {projectionCategories.map((name) => {
            const amount = proposedProjection.categoryMinutes[name] ?? 0;
            const currentAmount = currentProjection.categoryMinutes[name] ?? 0;
            return <div className="simulator-category-row" key={name}><span>{name}</span><div className="simulator-category-track"><i style={{ width: `${Math.min(100, amount / DAILY_CAPACITY_MINUTES * 100)}%` }} /></div><strong>{formatMinutes(amount)} · {formatMinutes(proposedProjection.weeklyCategoryMinutes[name] ?? 0)}</strong><small>Current {formatMinutes(currentAmount)} / day · {formatMinutes(currentProjection.weeklyCategoryMinutes[name] ?? 0)} / week</small></div>;
          })}
        </div>
      </section>

      <div className="simulator-edit-grid">
        <section className="simulator-panel">
          <div className="simulator-section-heading"><div><span className="app-kicker">SCHEDULED TODAY</span><h3>Adjust planner time</h3></div></div>
          {baseline.plannerTasks.length === 0 ? <p className="simulator-empty">Add timed tasks in Daily Planner to start with a scheduled baseline.</p> : <div className="simulator-control-list">{baseline.plannerTasks.map((task) => <label className="simulator-control-row" key={task.id}><span><strong>{task.title}</strong><small>{task.startTime}–{task.endTime} · {task.category} · baseline {formatMinutes(taskDuration(task))}</small></span><input aria-label={`${task.title} simulated minutes`} type="number" min="0" max="960" step="5" value={proposed.taskMinutes[task.id] ?? 0} onChange={(event) => update((current) => ({ ...current, taskMinutes: { ...current.taskMinutes, [task.id]: Number(event.target.value) || 0 } }))} /></label>)}</div>}
          <p className="simulator-hint">Changing duration extends or shortens the task from its original start time. It may create an overlap with a later task.</p>
        </section>

        <section className="simulator-panel">
          <div className="simulator-section-heading"><div><span className="app-kicker">YOUR ACTIVE HABITS</span><h3>Estimate habit time</h3></div></div>
          {baseline.activeHabits.length === 0 ? <p className="simulator-empty">Active habits will appear here. No duration is assumed when one is not recorded.</p> : <div className="simulator-control-list">{baseline.activeHabits.map((habit) => <label className="simulator-control-row" key={habit.id}><span><strong>{habit.title}</strong><small>{habit.frequency} · no saved duration</small></span><span className="simulator-minute-input"><input aria-label={`${habit.title} simulated minutes`} type="number" min="0" max="960" step="5" value={proposed.habitMinutes[habit.id] ?? 0} onChange={(event) => update((current) => ({ ...current, habitMinutes: { ...current.habitMinutes, [habit.id]: Number(event.target.value) || 0 } }))} /><small>min</small></span></label>)}</div>}
          <p className="simulator-hint">Enter your own estimate. These minutes are hypothetical and do not imply a habit was completed.</p>
        </section>

        <section className="simulator-panel">
          <div className="simulator-section-heading"><div><span className="app-kicker">TRY A NEW COMMITMENT</span><h3>Add a time block</h3></div></div>
          <form className="simulator-add-form" onSubmit={(event) => { event.preventDefault(); addBlock(); }}><label>Block name<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Evening reading" maxLength={60} required /></label><label>Category<select value={category} onChange={(event) => setCategory(event.target.value as ActivityCategory)}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label><label>Minutes per day<input type="number" min="5" max="960" step="5" value={minutes} onChange={(event) => setMinutes(Number(event.target.value) || 0)} required /></label><button className="button button-primary button-small" type="submit"><AppIcon name="plus" size={14} /> Add block</button></form>
          {proposed.blocks.length > 0 && <div className="simulator-added-list">{proposed.blocks.map((block) => <div className="simulator-added-row" key={block.id}><span><strong>{block.title}</strong><small>{block.category} · {formatMinutes(block.minutes)} / day</small></span><button type="button" aria-label={`Remove ${block.title}`} onClick={() => update((current) => ({ ...current, blocks: current.blocks.filter((item) => item.id !== block.id) }))}><AppIcon name="trash" size={15} /></button></div>)}</div>}
        </section>

        <section className="simulator-panel">
          <div className="simulator-section-heading"><div><span className="app-kicker">ACTIVE GOALS</span><h3>Explore goal time</h3></div></div>
          {baseline.activeGoals.length === 0 ? <p className="simulator-empty">Create an active goal to explore setting aside additional time for it.</p> : <div className="simulator-control-list">{baseline.activeGoals.map((goal) => <label className="simulator-control-row" key={goal.id}><span><strong>{goal.title}</strong><small>{goal.progress.percentage}% progress · {goal.progress.total - goal.progress.completed} milestones remaining</small></span><span className="simulator-minute-input"><input aria-label={`${goal.title} additional goal minutes`} type="number" min="0" max="960" step="5" value={proposed.goalMinutes[goal.id] ?? 0} onChange={(event) => update((current) => ({ ...current, goalMinutes: { ...current.goalMinutes, [goal.id]: Number(event.target.value) || 0 } }))} /><small>extra min/day</small></span></label>)}</div>}
          <p className="simulator-hint">Goal time is included in your proposed commitments; progress remains unchanged.</p>
        </section>
      </div>

      {changed && <p className="simulator-draft-status" role="status"><AppIcon name="check" size={14} /> Scenario in progress · changes are not saved.</p>}
      <p className="simulator-assumptions">Assumptions: planning capacity is 16 waking hours per day; weekly projections repeat today's simulated schedule for seven days. Recorded activity averages are historical context only and are excluded from scheduled totals to avoid double counting planner work. Existing habit duration is unknown and starts at zero until you enter an estimate. Scenario changes do not predict habit completion or goal achievement.</p>
    </div>
  );
}
