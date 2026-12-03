import app from "./app.js";
import { connectDB } from "./config/database.js";
import { env } from "./config/env.js";

async function startServer(): Promise<void> {
  try {
    await connectDB();
    app.listen(env.port, "0.0.0.0", () => {
      console.log(`LifeOS API listening at http://0.0.0.0:${env.port}`);
    });
  } catch {
    console.error("MongoDB connection failed. Check MONGODB_URI and database availability.");
    process.exitCode = 1;
  }
}

void startServer();
