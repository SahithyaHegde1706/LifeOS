import { Router, type Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { env } from "../config/env.js";
import { authCookieName, requireAuth } from "../middleware/auth.middleware.js";

const authRoutes = Router();
const cookieMaxAge = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = {
  httpOnly: true,
  secure: env.isProduction,
  sameSite: "lax" as const,
  path: "/",
  maxAge: cookieMaxAge,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validEmail(value: string) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function safeUser(user: { _id: unknown; name: string; email: string; createdAt: Date }) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function setSessionCookie(userId: string, response: Response) {
  const token = jwt.sign({}, env.jwtSecret, {
    subject: userId,
    issuer: "lifeos",
    expiresIn: "7d",
    algorithm: "HS256",
  });
  response.cookie(authCookieName, token, cookieOptions);
}

function duplicateEmailError(error: unknown): boolean {
  return isRecord(error) && error.code === 11000;
}

authRoutes.post("/register", async (request, response) => {
  const body: unknown = request.body;
  if (!isRecord(body)) {
    response.status(400).json({ success: false, message: "Name, email, and password are required" });
    return;
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!name || name.length > 80 || !validEmail(email) || password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    response.status(400).json({
      success: false,
      message: "Provide a name (up to 80 characters), a valid email, and a password of 8 or more characters (maximum 72 UTF-8 bytes)",
    });
    return;
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, passwordHash });
    setSessionCookie(String(user._id), response);
    response.status(201).json({ success: true, user: safeUser(user) });
  } catch (error) {
    if (duplicateEmailError(error)) {
      response.status(409).json({ success: false, message: "An account with this email already exists" });
      return;
    }
    throw error;
  }
});

authRoutes.post("/login", async (request, response) => {
  const body: unknown = request.body;
  const email = isRecord(body) && typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = isRecord(body) && typeof body.password === "string" ? body.password : "";

  if (!validEmail(email) || !password || Buffer.byteLength(password, "utf8") > 72) {
    response.status(400).json({ success: false, message: "Enter a valid email and password" });
    return;
  }

  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    response.status(401).json({ success: false, message: "Invalid email or password" });
    return;
  }

  setSessionCookie(String(user._id), response);
  response.json({ success: true, user: safeUser(user) });
});

authRoutes.post("/logout", (_request, response) => {
  const { maxAge: _maxAge, ...clearOptions } = cookieOptions;
  response.clearCookie(authCookieName, clearOptions);
  response.json({ success: true });
});

authRoutes.get("/me", requireAuth, async (request, response) => {
  const user = await User.findById(request.auth?.userId);
  if (!user) {
    const { maxAge: _maxAge, ...clearOptions } = cookieOptions;
    response.clearCookie(authCookieName, clearOptions);
    response.status(401).json({ success: false, message: "Invalid or expired session" });
    return;
  }
  response.json({ success: true, user: safeUser(user) });
});

export default authRoutes;
