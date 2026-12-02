import { Router, type RequestHandler } from "express";
import bcrypt from "bcryptjs";
import User from "../models/user.model.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { hasOnlyFields, isRecord } from "./api.utils.js";
import { isValidTimeZone } from "../services/notifications.js";
import { publicUser, type PublicUserRecord } from "../services/userProfile.js";

type SettingsUser = PublicUserRecord & { passwordHash?: string };
export type SettingsRepository = {
  findById(userId: string, includePasswordHash?: boolean): Promise<SettingsUser | null>;
  updateProfile(userId: string, fields: { name?: string; email?: string }): Promise<SettingsUser | null>;
  updatePreferences(userId: string, fields: Record<string, unknown>): Promise<SettingsUser | null>;
  updatePassword(userId: string, passwordHash: string): Promise<SettingsUser | null>;
};

type SettingsDependencies = {
  authenticate?: RequestHandler;
  repository?: SettingsRepository;
  hashPassword?: (password: string) => Promise<string>;
  comparePassword?: (password: string, hash: string) => Promise<boolean>;
};

const mongoRepository: SettingsRepository = {
  async findById(userId, includePasswordHash = false) {
    let query = User.findById(userId);
    if (includePasswordHash) query = query.select("+passwordHash");
    return await query as unknown as SettingsUser | null;
  },
  async updateProfile(userId, fields) {
    return await User.findByIdAndUpdate(userId, { $set: fields }, { returnDocument: "after", runValidators: true }) as unknown as SettingsUser | null;
  },
  async updatePreferences(userId, fields) {
    return await User.findByIdAndUpdate(userId, { $set: fields }, { returnDocument: "after", runValidators: true }) as unknown as SettingsUser | null;
  },
  async updatePassword(userId, passwordHash) {
    return await User.findByIdAndUpdate(userId, { $set: { passwordHash } }, { returnDocument: "after" }).select("+passwordHash") as unknown as SettingsUser | null;
  },
};

function validEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function duplicateEmail(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export function createSettingsRouter(dependencies: SettingsDependencies = {}) {
  const router = Router();
  const repository = dependencies.repository ?? mongoRepository;
  const hashPassword = dependencies.hashPassword ?? ((password: string) => bcrypt.hash(password, 12));
  const comparePassword = dependencies.comparePassword ?? bcrypt.compare;
  router.use(dependencies.authenticate ?? requireAuth);

  router.get("/", async (request, response) => {
    const user = await repository.findById(request.auth!.userId);
    if (!user) { response.status(404).json({ success: false, message: "User not found" }); return; }
    response.json({ success: true, user: publicUser(user) });
  });

  router.patch("/profile", async (request, response) => {
    const body: unknown = request.body;
    if (!isRecord(body) || !hasOnlyFields(body, ["name", "email"]) || Object.keys(body).length === 0) {
      response.status(400).json({ success: false, message: "Provide valid profile fields" }); return;
    }
    const fields: { name?: string; email?: string } = {};
    if ("name" in body) {
      if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 80) {
        response.status(400).json({ success: false, message: "Name must be between 1 and 80 characters" }); return;
      }
      fields.name = body.name.trim();
    }
    if ("email" in body) {
      if (typeof body.email !== "string" || !validEmail(body.email.trim())) {
        response.status(400).json({ success: false, message: "Provide a valid email address" }); return;
      }
      fields.email = body.email.trim().toLowerCase();
    }
    try {
      const user = await repository.updateProfile(request.auth!.userId, fields);
      if (!user) { response.status(404).json({ success: false, message: "User not found" }); return; }
      response.json({ success: true, user: publicUser(user) });
    } catch (error) {
      if (duplicateEmail(error)) { response.status(409).json({ success: false, message: "An account with this email already exists" }); return; }
      throw error;
    }
  });

  router.patch("/password", async (request, response) => {
    const body: unknown = request.body;
    if (!isRecord(body) || !hasOnlyFields(body, ["currentPassword", "newPassword"]) ||
      typeof body.currentPassword !== "string" || typeof body.newPassword !== "string" ||
      !body.currentPassword || body.newPassword.length < 8 || Buffer.byteLength(body.newPassword, "utf8") > 72) {
      response.status(400).json({ success: false, message: "Provide the current password and a new password of 8 to 72 UTF-8 bytes" }); return;
    }
    const user = await repository.findById(request.auth!.userId, true);
    if (!user?.passwordHash) { response.status(404).json({ success: false, message: "User not found" }); return; }
    if (!(await comparePassword(body.currentPassword, user.passwordHash))) {
      response.status(400).json({ success: false, message: "Current password is incorrect" }); return;
    }
    await repository.updatePassword(request.auth!.userId, await hashPassword(body.newPassword));
    response.json({ success: true, message: "Password updated" });
  });

  router.patch("/preferences", async (request, response) => {
    const body: unknown = request.body;
    if (!isRecord(body) || !hasOnlyFields(body, ["timezone", "notifications"]) || Object.keys(body).length === 0) {
      response.status(400).json({ success: false, message: "Provide valid preference fields" }); return;
    }
    const fields: Record<string, unknown> = {};
    if ("timezone" in body) {
      if (!isValidTimeZone(body.timezone)) { response.status(400).json({ success: false, message: "Provide a valid IANA timezone" }); return; }
      fields["preferences.timezone"] = body.timezone;
    }
    if ("notifications" in body) {
      if (!isRecord(body.notifications) || !hasOnlyFields(body.notifications, ["habits", "goals", "planner"]) || Object.keys(body.notifications).length === 0 ||
        Object.values(body.notifications).some((value) => typeof value !== "boolean")) {
        response.status(400).json({ success: false, message: "Notification preferences must contain boolean category values" }); return;
      }
      for (const [category, enabled] of Object.entries(body.notifications)) fields[`preferences.notifications.${category}`] = enabled;
    }
    const user = await repository.updatePreferences(request.auth!.userId, fields);
    if (!user) { response.status(404).json({ success: false, message: "User not found" }); return; }
    response.json({ success: true, user: publicUser(user) });
  });

  return router;
}

const settingsRoutes = createSettingsRouter();
export default settingsRoutes;
