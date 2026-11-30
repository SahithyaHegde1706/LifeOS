import app from "./app.js";
import { connectDB } from "./config/database.js";
import { env } from "./config/env.js";

async function startServer(): Promise<void> {
  try {
    await connectDB();
    app.listen(env.port, "127.0.0.1", () => {
      console.log(`LifeOS API listening at http://127.0.0.1:${env.port}`);
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`MongoDB connection failed: ${message}`);
    process.exitCode = 1;
  }
}

void startServer();
