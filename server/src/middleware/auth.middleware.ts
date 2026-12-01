import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const authCookieName = "lifeos_token";

export const requireAuth: RequestHandler = (request, response, next) => {
  const token: unknown = request.cookies?.[authCookieName];
  if (typeof token !== "string" || token.length === 0) {
    response.status(401).json({ success: false, message: "Authentication required" });
    return;
  }

  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { issuer: "lifeos", algorithms: ["HS256"] });
  } catch {
    response.status(401).json({ success: false, message: "Invalid or expired session" });
    return;
  }

  if (typeof payload === "string" || typeof payload.sub !== "string" || !/^[a-f\d]{24}$/i.test(payload.sub)) {
    response.status(401).json({ success: false, message: "Invalid or expired session" });
    return;
  }
  request.auth = { userId: payload.sub };
  next();
};
