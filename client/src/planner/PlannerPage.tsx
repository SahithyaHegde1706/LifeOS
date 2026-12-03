import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../api/client";
import AppIcon from "../components/AppIcon";
import { TaskModal } from "./TaskModal";
import { deletePlannerTask, fetchPlannerTasks, savePlannerTask, updatePlannerTask } from "./plannerApi";
import { formatSelectedDate, formatTime, shiftDate, toDateString } from "./dateUtils";
import { emptyTask, errorMessage, taskOverlaps } from "./plannerUtils";
import type { PlannerTask, TaskFormValue } from "./types";
export default function PlannerPage() {
  const { expireSession } = useAuth();
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [selectedDate, setSelectedDate] = useState(() => toDateString(new Date()));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formInitial, setFormInitial] = useState<TaskFormValue>(emptyTask);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const operationLock = useRef(false);
  const selectedDateRef = useRef(selectedDate);
  selectedDateRef.current = selectedDate;
  const today = toDateString(new Date());

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    setActionError("");
    setTasks([]);
    void fetchPlannerTasks(selectedDate).then((loadedTasks) => {
      if (active) setTasks(loadedTasks);
    }).catch((error: unknown) => {
      if (!active) return;
      setLoadError(errorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [expireSession, reloadKey, selectedDate]);

  const dailyTasks = useMemo(
    () => [...tasks].sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [tasks],
  );
  const completedCount = dailyTasks.filter((task) => task.isCompleted).length;
  const pendingCount = dailyTasks.length - completedCount;
  const completionPercent = dailyTasks.length ? Math.round((completedCount / dailyTasks.length) * 100) : 0;
  const overlaps = dailyTasks.flatMap((task, index) =>
    dailyTasks.slice(index + 1)
      .filter((other) => taskOverlaps(task, other))
      .map((other) => `${task.title} overlaps ${other.title}`),
  );

  const applySavedTask = (savedTask: PlannerTask) => {
    if (savedTask.dateKey !== selectedDateRef.current) return;
    setTasks((current) => {
      const withoutSavedTask = current.filter((task) => task.id !== savedTask.id);
      const updatedTasks = savedTask.isFocus
        ? withoutSavedTask.map((task) => ({ ...task, isFocus: false }))
        : withoutSavedTask;
      return [...updatedTasks, savedTask].sort((a, b) => a.startTime.localeCompare(b.startTime));
    });
  };

  const handleActionError = (error: unknown) => {
    setActionError(errorMessage(error));
    if (error instanceof ApiError && error.status === 401) expireSession();
  };

  const reloadTasks = () => {
    setLoadError("");
    setActionError("");
    setReloadKey((key) => key + 1);
  };

  const openNewTask = () => {
    if (loading || loadError || isSubmitting) return;
    setEditingId(null);
    setFormError("");
    setActionError("");
    setFormInitial(emptyTask());
    setModalOpen(true);
  };

  const openEditTask = (task: PlannerTask) => {
    if (isSubmitting) return;
    setEditingId(task.id);
    setFormError("");
    setActionError("");
    setFormInitial({
      title: task.title,
      description: task.description,
      category: task.category,
      priority: task.priority,
      startTime: task.startTime,
      endTime: task.endTime,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    if (isSubmitting) return;
    setModalOpen(false);
    setEditingId(null);
    setFormError("");
  };

  const saveTask = async (value: TaskFormValue) => {
    if (operationLock.current || loading || loadError) return;
    operationLock.current = true;
    setIsSubmitting(true);
    setFormError("");
    setActionError("");
    const body = {
      title: value.title.trim(),
      description: value.description.trim(),
      category: value.category,
      priority: value.priority,
      dateKey: selectedDate,
      startTime: value.startTime,
      endTime: value.endTime,
    };
    try {
      const savedTask = await savePlannerTask(editingId, body);
      if (savedTask.dateKey !== selectedDate || (editingId !== null && savedTask.id !== editingId)) {
        throw new ApiError("The server returned a planner task that does not match the request.", 0);
      }
      applySavedTask(savedTask);
      setModalOpen(false);
      setEditingId(null);
      setLoadError("");
    } catch (error) {
      setFormError(errorMessage(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    } finally {
      operationLock.current = false;
      setIsSubmitting(false);
    }
  };

  const toggleCompletion = async (task: PlannerTask) => {
    if (operationLock.current || loading || loadError) return;
    operationLock.current = true;
    setIsSubmitting(true);
    setPendingTaskId(task.id);
    setActionError("");
    try {
      const savedTask = await updatePlannerTask(task.id, { isCompleted: !task.isCompleted });
      if (savedTask.id !== task.id || savedTask.isCompleted === task.isCompleted) {
        throw new ApiError("The server returned an invalid completion update.", 0);
      }
      applySavedTask(savedTask);
      setLoadError("");
    } catch (error) {
      handleActionError(error);
    } finally {
      operationLock.current = false;
      setIsSubmitting(false);
      setPendingTaskId(null);
    }
  };

  const deleteTask = async (task: PlannerTask) => {
    if (operationLock.current || loading || loadError) return;
    operationLock.current = true;
    setIsSubmitting(true);
    setPendingTaskId(task.id);
    setActionError("");
    try {
      await deletePlannerTask(task.id);
      setTasks((current) => current.filter((item) => item.id !== task.id));
      setLoadError("");
    } catch (error) {
      handleActionError(error);
    } finally {
      operationLock.current = false;
      setIsSubmitting(false);
      setPendingTaskId(null);
    }
  };

  const toggleFocus = async (task: PlannerTask) => {
    if (operationLock.current || loading || loadError) return;
    operationLock.current = true;
    setIsSubmitting(true);
    setPendingTaskId(task.id);
    setActionError("");
    try {
      const savedTask = await updatePlannerTask(task.id, { isFocus: !task.isFocus });
      if (savedTask.id !== task.id || savedTask.isFocus === task.isFocus) {
        throw new ApiError("The server returned an invalid focus update.", 0);
      }
      applySavedTask(savedTask);
      setLoadError("");
    } catch (error) {
      handleActionError(error);
    } finally {
      operationLock.current = false;
      setIsSubmitting(false);
      setPendingTaskId(null);
    }
  };

  const changeDate = (amount: number) => {
    if (!isSubmitting && !modalOpen) setSelectedDate((current) => shiftDate(current, amount));
  };

  return (
    <section className="planner-page" aria-labelledby="planner-heading">
      {(loadError || actionError) && (
        <div className="goal-error-banner" role="alert">
          <span>{loadError || actionError}</span>
          <button type="button" className="goal-secondary-button" onClick={reloadTasks} disabled={loading || isSubmitting}>Retry</button>
        </div>
      )}

      <header className="planner-page-heading">
        <div>
          <h2 id="planner-heading">Daily Planner</h2>
        </div>
        <button type="button" className="goal-primary-button planner-add-button" onClick={openNewTask} disabled={loading || !!loadError || isSubmitting}>
          <AppIcon name="plus" size={16} /> Add Task
        </button>
      </header>

      <div className="planner-date-toolbar">
        <div className="planner-date-label"><AppIcon name="calendar" size={17} /><strong>{formatSelectedDate(selectedDate)}</strong></div>
        <div className="planner-date-actions">
          <button type="button" className="planner-icon-button" onClick={() => changeDate(-1)} aria-label="Previous day" disabled={isSubmitting || modalOpen}><span aria-hidden="true">‹</span></button>
          <button type="button" className="goal-secondary-button planner-today-button" onClick={() => setSelectedDate(today)} disabled={isSubmitting || modalOpen || selectedDate === today}>Today</button>
          <button type="button" className="planner-icon-button" onClick={() => changeDate(1)} aria-label="Next day" disabled={isSubmitting || modalOpen}><span aria-hidden="true">›</span></button>
        </div>
      </div>

      <section className="planner-progress-section" aria-label="Daily progress">
        <div className="planner-progress-heading">
          <div><h3>Daily progress</h3></div>
          <strong className="planner-progress-percent">{completionPercent}%<span> complete</span></strong>
        </div>
        <div className="planner-progress-track" role="progressbar" aria-label="Task completion" aria-valuenow={completionPercent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${completionPercent}%` }} /></div>
        <div className="planner-progress-metrics">
          <div><span>Total tasks</span><strong>{dailyTasks.length}</strong></div>
          <div><span>Completed</span><strong className="planner-completed-value">{completedCount}</strong></div>
          <div><span>Pending</span><strong>{pendingCount}</strong></div>
        </div>
      </section>

      <section className="planner-schedule-section" aria-labelledby="planner-schedule-title">
        <div className="planner-schedule-heading">
          <div><h3 id="planner-schedule-title">Daily schedule <span>{dailyTasks.length}</span></h3></div>
          <span className="planner-local-timezone"><AppIcon name="clock" size={13} /> Local time</span>
        </div>

        {!loading && !loadError && overlaps.length > 0 && (
          <div className="planner-overlap-warning" role="status">
            <AppIcon name="clock" size={16} />
            <div><strong>Overlapping time blocks</strong><span>{overlaps.join(" · ")}</span></div>
          </div>
        )}

        {loading ? (
          <div className="goal-loading-state" role="status">Loading your planner tasks…</div>
        ) : loadError ? (
          <div className="goal-loading-state" role="alert">Your planner tasks could not be loaded. Use Retry above to try again.</div>
        ) : dailyTasks.length === 0 ? (
          <div className="planner-empty-state">
            <span className="planner-empty-icon"><AppIcon name="calendar" size={22} /></span>
            <h4>A little space to start</h4>
            <p>No tasks are planned for this day yet. Add one when you're ready.</p>
            <button type="button" className="goal-primary-button" onClick={openNewTask} disabled={isSubmitting}><AppIcon name="plus" size={15} /> Add your first task</button>
          </div>
        ) : (
          <div className="planner-schedule-list">
            {dailyTasks.map((task) => (
              <article className={`planner-task${task.isCompleted ? " planner-task-completed" : ""}${task.isFocus ? " planner-task-focused" : ""}`} key={task.id} aria-busy={pendingTaskId === task.id}>
                <div className="planner-task-time"><strong>{formatTime(task.startTime)}</strong><span>{formatTime(task.endTime)}</span></div>
                <div className="planner-task-timeline" aria-hidden="true"><i /></div>
                <div className="planner-task-card">
                  <div className="planner-task-main">
                    <button
                      type="button"
                      className={`planner-task-check${task.isCompleted ? " is-checked" : ""}`}
                      onClick={() => void toggleCompletion(task)}
                      aria-label={task.isCompleted ? `Mark ${task.title} pending` : `Mark ${task.title} completed`}
                      aria-pressed={task.isCompleted}
                      disabled={isSubmitting || loading || !!loadError}
                    ><AppIcon name="check" size={14} /></button>
                    <div className="planner-task-copy">
                      <div className="planner-task-title-row"><h4>{task.title}</h4>{task.isFocus && <span className="planner-focus-badge"><AppIcon name="spark" size={11} /> Focus</span>}</div>
                      {task.description && <p>{task.description}</p>}
                      <div className="planner-task-tags"><span className={`planner-category planner-category-${task.category.toLowerCase()}`}>{task.category}</span><span className={`planner-priority planner-priority-${task.priority.toLowerCase()}`}><i />{task.priority} priority</span></div>
                    </div>
                    <div className="planner-task-actions">
                      <button type="button" onClick={() => void toggleFocus(task)} aria-label={task.isFocus ? `Remove focus from ${task.title}` : `Set as focus: ${task.title}`} title={task.isFocus ? "Remove focus" : "Set as focus"} disabled={isSubmitting || loading || !!loadError}><AppIcon name="spark" size={14} /></button>
                      <button type="button" onClick={() => openEditTask(task)} aria-label={`Edit task: ${task.title}`} title="Edit task" disabled={isSubmitting || loading || !!loadError}><AppIcon name="edit" size={14} /></button>
                      <button type="button" className="planner-delete-button" onClick={() => void deleteTask(task)} aria-label={`Delete task: ${task.title}`} title="Delete task" disabled={isSubmitting || loading || !!loadError}><AppIcon name="trash" size={14} /></button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {modalOpen && (
        <TaskModal
          initialValue={formInitial}
          editing={editingId !== null}
          otherTasks={dailyTasks.filter((task) => task.id !== editingId)}
          isSubmitting={isSubmitting}
          error={formError}
          onClose={closeModal}
          onSave={saveTask}
        />
      )}
    </section>
  );
}
