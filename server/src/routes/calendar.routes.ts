import { Router } from "express";
import { Types } from "mongoose";
import Goal from "../models/goal.model.js";
import Habit from "../models/habit.model.js";
import HabitCompletion from "../models/habit-completion.model.js";
import Milestone from "../models/milestone.model.js";
import PlannerTask from "../models/planner-task.model.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { isValidTimeZone } from "../services/notifications.js";
import { buildCalendarEvents, isCalendarDateRange } from "../services/calendar.js";

const calendarRoutes = Router();
calendarRoutes.use(requireAuth);

calendarRoutes.get("/", async (request, response) => {
  const { startDate, endDate, timezone } = request.query;
  if (!isCalendarDateRange(startDate, endDate) || typeof endDate !== "string" || !isValidTimeZone(timezone)) {
    response.status(400).json({ success: false, message: "Provide a valid date range of 43 days or fewer and an IANA timezone" });
    return;
  }
  const user = new Types.ObjectId(request.auth!.userId);
  const startInstant = new Date(`${startDate}T00:00:00.000Z`);
  const endDateExclusive = new Date(`${endDate}T00:00:00.000Z`);
  endDateExclusive.setUTCDate(endDateExclusive.getUTCDate() + 1);
  const [tasks, habits, goals] = await Promise.all([
    PlannerTask.find({ user, dateKey: { $gte: startDate, $lte: endDate } }).select("title description category dateKey startTime endTime isCompleted").lean(),
    Habit.find({ user, isActive: true, createdAt: { $lt: endDateExclusive } }).select("title category frequency selectedDays createdAt").lean(),
    Goal.find({ user, status: { $ne: "Archived" }, targetDate: { $gte: startInstant, $lt: endDateExclusive } }).select("title description category targetDate").lean(),
  ]);
  const habitIds = habits.map((habit) => habit._id);
  const goalIds = goals.map((goal) => goal._id);
  const [completions, milestones] = await Promise.all([
    habitIds.length ? HabitCompletion.find({ user, habit: { $in: habitIds }, dateKey: { $gte: startDate, $lte: endDate }, completed: true }).select("habit dateKey completed").lean() : Promise.resolve([]),
    goalIds.length ? Milestone.find({ user, goal: { $in: goalIds } }).select("goal title isCompleted").sort({ order: 1, _id: 1 }).lean() : Promise.resolve([]),
  ]);
  response.json({ success: true, data: { events: buildCalendarEvents({ tasks: tasks as never, habits: habits as never, completions: completions as never, goals: goals as never, milestones: milestones as never }, startDate, endDate, timezone) } });
});

export default calendarRoutes;
