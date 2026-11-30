import { Router } from "express";

const healthRoutes = Router();

healthRoutes.get("/health", (_request, response) => {
  response.json({ success: true });
});

export default healthRoutes;
