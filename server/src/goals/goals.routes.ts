import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
  createGoal,
  deleteGoal,
  getGoal,
  getGoals,
  updateGoal,
} from "./goals.controller.js";
import {
  createMilestone,
  deleteMilestone,
  updateMilestone,
} from "./milestones.controller.js";

const goalsRoutes = Router();
goalsRoutes.use(requireAuth);

goalsRoutes.post("/", createGoal);
goalsRoutes.get("/", getGoals);
goalsRoutes.post("/:id/milestones", createMilestone);
goalsRoutes.patch("/:id/milestones/:milestoneId", updateMilestone);
goalsRoutes.delete("/:id/milestones/:milestoneId", deleteMilestone);
goalsRoutes.get("/:id", getGoal);
goalsRoutes.patch("/:id", updateGoal);
goalsRoutes.delete("/:id", deleteGoal);

export default goalsRoutes;