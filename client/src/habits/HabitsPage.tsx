import { useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../api/client";
import AppIcon from "../components/AppIcon";
import { HabitCard } from "./HabitCard";
import { HabitModal } from "./HabitModal";
import { emptyForm } from "./constants";
import {
  deleteHabit as deleteHabitRequest,
  fetchHabits,
  fetchHabitCompletions,
  saveHabit as saveHabitRequest,
  updateHabitCompletion,
} from "./habitApi";
import { dateString, shiftDate, weekStart } from "./dateUtils";
import { apiErrorMessage, getWeeklyStats, isCompleted, isDueOn } from "./habitCalculations";
import type { Habit, HabitFormValue } from "./types";
export default function HabitsPage() {
  const { expireSession } = useAuth();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formInitial, setFormInitial] = useState<HabitFormValue>(emptyForm);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingHabitId, setPendingHabitId] = useState<string | null>(null);
  const operationLock = useRef(false);
  const today = dateString(new Date());

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    void fetchHabits().then((items) => {
      if (active) setHabits(items);
    }).catch((error: unknown) => {
      if (!active) return;
      setLoadError(apiErrorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [expireSession, reloadKey]);

  const dueToday = useMemo(() => habits.filter((habit) => isDueOn(habit, today)), [habits, today]);
  const completedToday = habits.filter((habit) => isCompleted(habit, today));
  const pendingToday = habits.filter((habit) => !isCompleted(habit, today));
  const completionPercent = dueToday.length === 0 ? 0 : Math.round((dueToday.filter((habit) => isCompleted(habit, today)).length / dueToday.length) * 100);
  const weeklyStats = useMemo(() => getWeeklyStats(habits, today), [habits, today]);
  const heatmap = useMemo(() => {
    const monday = shiftDate(weekStart(today), -105);
    return Array.from({ length: 16 }, (_, weekIndex) => {
      const days = Array.from({ length: 7 }, (_, dayIndex) => {
        const date = shiftDate(monday, weekIndex * 7 + dayIndex);
        const count = habits.filter((habit) => isCompleted(habit, date)).length;
        return { date, count, future: date > today };
      });
      const firstDate = days[0].date;
      const previousMonth = weekIndex === 0 ? "" : shiftDate(monday, (weekIndex - 1) * 7);
      const monthLabel = weekIndex === 0 || firstDate.slice(5, 7) !== previousMonth.slice(5, 7)
        ? new Date(`${firstDate}T12:00:00`).toLocaleDateString(undefined, { month: "short" })
        : "";
      return { days, monthLabel };
    });
  }, [habits, today]);

  const closeModal = () => {
    if (isSubmitting) return;
    setModalOpen(false);
    setEditingId(null);
    setFormError("");
  };
  const openNewHabit = () => {
    setFormError("");
    setActionError("");
    setFormInitial(emptyForm());
    setEditingId(null);
    setModalOpen(true);
  };
  const editHabit = (habit: Habit) => {
    setFormError("");
    setActionError("");
    const { id: _id, completedDates: _completedDates, createdAt: _createdAt, ...value } = habit;
    setFormInitial(value);
    setEditingId(habit.id);
    setModalOpen(true);
  };
  const saveHabit = async (value: HabitFormValue) => {
    if (operationLock.current) return;
    operationLock.current = true;
    setIsSubmitting(true);
    setFormError("");
    setActionError("");
    const body = {
      title: value.name.trim(),
      description: value.description.trim(),
      category: value.category,
      frequency: value.frequency,
      ...(value.frequency === "Selected Days" ? { selectedDays: value.selectedDays } : {}),
    };
    try {
      const updated = await saveHabitRequest(editingId, body);
      setHabits((current) => editingId === null
        ? [{ ...updated, completedDates: [] }, ...current]
        : current.map((habit) => habit.id === editingId
          ? { ...updated, completedDates: habit.completedDates }
          : habit));
      setLoadError("");
      setModalOpen(false);
      setEditingId(null);
    } catch (error) {
      setFormError(apiErrorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    } finally {
      operationLock.current = false;
      setIsSubmitting(false);
    }
  };
  const toggleCompletion = async (habit: Habit) => {
    if (operationLock.current) return;
    operationLock.current = true;
    const wasCompleted = isCompleted(habit, today);
    setPendingHabitId(habit.id);
    setActionError("");
    try {
      await updateHabitCompletion(habit.id, today, wasCompleted);
      setHabits((current) => current.map((item) => item.id !== habit.id ? item : {
        ...item,
        completedDates: wasCompleted
          ? item.completedDates.filter((date) => date !== today)
          : [...new Set([...item.completedDates, today])].sort(),
      }));
      setLoadError("");
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        try {
          const completedDates = await fetchHabitCompletions(habit.id);
          setHabits((current) => current.map((item) => item.id === habit.id ? { ...item, completedDates } : item));
          setActionError("This habit was already completed for today. Your completion history has been refreshed.");
        } catch (refreshError) {
          setActionError(apiErrorMessage(refreshError));
          if (refreshError instanceof ApiError && refreshError.status === 401) expireSession();
        }
      } else {
        setActionError(apiErrorMessage(error));
        if (error instanceof ApiError && error.status === 401) expireSession();
      }
    } finally {
      operationLock.current = false;
      setPendingHabitId(null);
    }
  };
  const deleteHabit = async (habit: Habit) => {
    if (operationLock.current) return;
    if (!window.confirm(`Delete "${habit.name}" and its completion history?`)) return;
    operationLock.current = true;
    setPendingHabitId(habit.id);
    setActionError("");
    try {
      await deleteHabitRequest(habit.id);
      setHabits((current) => current.filter((item) => item.id !== habit.id));
      setLoadError("");
    } catch (error) {
      setActionError(apiErrorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    } finally {
      operationLock.current = false;
      setPendingHabitId(null);
    }
  };

  return (
    <div className="habits-page">
      {(loadError || actionError) && (
        <div className="activity-error-banner" role="alert">
          <span>{loadError || actionError}</span>
          {loadError && <button type="button" className="activity-secondary-button" onClick={() => setReloadKey((key) => key + 1)}>Retry</button>}
        </div>
      )}
      <section className="habits-page-heading" aria-labelledby="habits-title">
        <div><h2 id="habits-title">Habits</h2></div>
        <button type="button" className="habit-submit-button habit-add-button" onClick={openNewHabit} disabled={loading}><AppIcon name="plus" size={16} /> New habit</button>
      </section>

      <section className="habits-metrics" aria-label="Habit analytics">
        <article className="habit-metric-card"><span>Daily completion</span><div className="habit-metric-value"><strong>{completionPercent}%</strong><span className="habit-metric-icon metric-violet"><AppIcon name="analytics" size={16} /></span></div><div className="habit-metric-track"><i style={{ width: `${completionPercent}%` }} /></div><small>{dueToday.filter((habit) => isCompleted(habit, today)).length} of {dueToday.length} habits completed today</small></article>
        <article className="habit-metric-card"><span>Total active habits</span><div className="habit-metric-value"><strong>{habits.length}</strong><span className="habit-metric-icon metric-blue"><AppIcon name="habits" size={16} /></span></div><small>Routines you’re growing</small></article>
        <article className="habit-metric-card"><span>Completed today</span><div className="habit-metric-value"><strong>{completedToday.length}</strong><span className="habit-metric-icon metric-green"><AppIcon name="check" size={16} /></span></div><small>{pendingToday.length} still on your list</small></article>
      </section>

      <section className="habits-insights-grid" aria-label="Habit insights">
        <article className="habit-panel consistency-panel">
          <div className="habit-panel-heading"><div><h3>Weekly consistency</h3></div><span className="habit-panel-tag">LIVE DATA</span></div>
          <div className="consistency-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyStats} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
                <defs><linearGradient id="habitConsistencyFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#9b83ff" stopOpacity={0.28} /><stop offset="100%" stopColor="#9b83ff" stopOpacity={0.01} /></linearGradient></defs>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,.07)" strokeDasharray="3 5" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#85818f", fontSize: 10 }} dy={8} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#777381", fontSize: 9 }} tickFormatter={(value: number) => `${value}%`} domain={[0, 100]} />
                <Tooltip contentStyle={{ background: "#1b1923", border: "1px solid rgba(255,255,255,.12)", borderRadius: 8, color: "#f3f1fa", fontSize: 11 }} formatter={(value) => [`${value}%`, "Consistency"]} />
                <Area type="monotone" dataKey="percent" stroke="#a18bff" strokeWidth={2.2} fill="url(#habitConsistencyFill)" activeDot={{ r: 4, fill: "#c5b8ff", stroke: "#17151e", strokeWidth: 3 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="consistency-legend"><span><i /> Daily consistency</span><span>Based on habits scheduled each day</span></div>
        </article>

        <article className="habit-panel heatmap-panel">
          <div className="habit-panel-heading"><div><h3>Consistency over time</h3><p>Every small win adds up</p></div><span className="habit-panel-tag">16 WEEKS</span></div>
          <div className="heatmap-scroll">
            <div className="heatmap-month-labels" aria-hidden="true"><span /><div>{heatmap.map((week, index) => <span key={index}>{week.monthLabel}</span>)}</div></div>
            <div className="heatmap-main">
              <div className="heatmap-weekday-labels" aria-hidden="true"><span>Mon</span><span /><span>Wed</span><span /><span>Fri</span><span /><span /></div>
              <div className="heatmap-grid" role="grid" aria-label="Habit completion calendar for the past 16 weeks">
                {heatmap.map((week, weekIndex) => (
                  <div className="heatmap-week" role="row" key={weekIndex}>
                    {week.days.map(({ date, count, future }) => {
                      const level = future || count === 0 ? 0 : Math.min(4, Math.ceil((count / Math.max(1, habits.length)) * 4));
                      return <span key={date} role="gridcell" title={`${date}: ${future ? "upcoming" : `${count} ${count === 1 ? "habit" : "habits"} completed`}`} className={`heatmap-day heatmap-level-${level}${future ? " heatmap-future" : ""}`} />;
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="heatmap-legend"><span>Less</span>{[0, 1, 2, 3, 4].map((level) => <i key={level} className={`heatmap-day heatmap-level-${level}`} />)}<span>More</span></div>
        </article>
      </section>

      <section className="habit-list-section" aria-labelledby="daily-habits-title">
        <div className="habit-list-heading"><div><h3 id="daily-habits-title">Today’s habits <span>{completedToday.length} / {dueToday.length}</span></h3></div><span className="habit-today-label">{new Date(`${today}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</span></div>
        {loading ? (
          <div className="habit-loading-state" role="status">Loading your habits and completion history…</div>
        ) : loadError && habits.length === 0 ? (
          <div className="habit-loading-state">Your habits could not be loaded. Retry to try again.</div>
        ) : habits.length === 0 ? (
          <div className="habit-empty-state"><span className="habit-empty-icon"><AppIcon name="habits" size={22} /></span><h3>Start with one small habit</h3><p>Your routines will show up here. Create your first habit when you’re ready.</p><button className="habit-submit-button" type="button" onClick={openNewHabit}><AppIcon name="plus" size={15} /> Create a habit</button></div>
        ) : (
          <>
            <div className="habit-group-heading"><span className="group-complete-indicator"><AppIcon name="check" size={12} /></span><h4>Completed <span>{completedToday.length}</span></h4></div>
            {completedToday.length > 0 ? (
              <div className="habit-cards-grid">{completedToday.map((habit) => <HabitCard key={habit.id} habit={habit} today={today} disabled={pendingHabitId !== null || isSubmitting} onToggle={toggleCompletion} onEdit={editHabit} onDelete={deleteHabit} />)}</div>
            ) : <p className="habit-group-empty">Your first completed habit will appear here.</p>}

            <div className="habit-group-heading pending-group-heading"><span className="group-pending-indicator"><AppIcon name="clock" size={12} /></span><h4>Still to do <span>{pendingToday.length}</span></h4></div>
            {pendingToday.length > 0 ? (
              <div className="habit-cards-grid">{pendingToday.map((habit) => <HabitCard key={habit.id} habit={habit} today={today} disabled={pendingHabitId !== null || isSubmitting} onToggle={toggleCompletion} onEdit={editHabit} onDelete={deleteHabit} />)}</div>
            ) : <p className="habit-group-empty">{dueToday.length > 0 ? "You’re all caught up for today. Nice work." : "Nothing else is scheduled for today."}</p>}
          </>
        )}
      </section>
      {modalOpen && <HabitModal initialValue={formInitial} isEditing={editingId !== null} isSubmitting={isSubmitting} error={formError} onClose={closeModal} onSave={saveHabit} />}
    </div>
  );
}

