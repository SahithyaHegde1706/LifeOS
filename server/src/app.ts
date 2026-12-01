import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import authRoutes from "./routes/auth.routes.js";
import healthRoutes from "./routes/health.routes.js";
import { env } from "./config/env.js";

const app = express();

app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", authRoutes);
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
  console.error("Unhandled API request error");
  response.status(500).json({ success: false, message: "An unexpected server error occurred" });
});

export default app;
