import express from "express";
import healthRoutes from "./routes/health.routes.js";

const app = express();

app.use(express.json());
app.use("/api", healthRoutes);
app.use((_request, response) => {
  response.status(404).json({ success: false, message: "Not Found" });
});

export default app;
