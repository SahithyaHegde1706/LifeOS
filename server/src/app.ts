import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import activitiesRoutes from "./routes/activities.routes.js";
import calendarRoutes from "./routes/calendar.routes.js";
import coachRoutes from "./routes/coach.routes.js";
import authRoutes from "./routes/auth.routes.js";
import goalsRoutes from "./routes/goals.routes.js";
import habitsRoutes from "./routes/habits.routes.js";
import healthRoutes from "./routes/health.routes.js";
import plannerRoutes from "./routes/planner.routes.js";
import notificationsRoutes from "./routes/notifications.routes.js";
import settingsRoutes from "./routes/settings.routes.js";
import { env } from "./config/env.js";

const app = express();

app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", authRoutes);
app.use("/api/activities", activitiesRoutes);
app.use("/api/habits", habitsRoutes);
app.use("/api/goals", goalsRoutes);
app.use("/api/planner", plannerRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/calendar", calendarRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/coach", coachRoutes);
app.use("/api", healthRoutes);
app.use((_request, response) => {
  response.status(404).json({ success: false, message: "Not Found" });
});

app.use((error: unknown, _request: express.Request, response: express.Response, next: express.NextFunction) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  if (typeof error === "object" && error !== null && "type" in error) {
    if (error.type === "entity.parse.failed") {
      response.status(400).json({ success: false, message: "Invalid JSON request body" });
      return;
    }
    if (error.type === "entity.too.large") {
      response.status(413).json({ success: false, message: "Request body is too large" });
      return;
    }
  }
  if (error instanceof mongoose.Error.ValidationError) {
    response.status(400).json({ success: false, message: "Request validation failed" });
    return;
  }
  if (error instanceof mongoose.Error.CastError) {
    response.status(400).json({ success: false, message: "Invalid request value" });
    return;
  }
  if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
    response.status(409).json({ success: false, message: "A conflicting record already exists" });
    return;
  }
  console.error("Unhandled API request error");
  response.status(500).json({ success: false, message: "An unexpected server error occurred" });
});

export default app;
