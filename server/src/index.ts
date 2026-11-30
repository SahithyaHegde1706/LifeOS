import express from "express";

const app = express();
const port = Number(process.env.PORT) || 3000;

app.get("/api/health", (_request, response) => {
  response.json({ success: true });
});

app.listen(port, "127.0.0.1", () => {
  console.log(`LifeOS API listening at http://127.0.0.1:${port}`);
});
