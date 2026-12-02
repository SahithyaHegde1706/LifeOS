import { model, Schema } from "mongoose";

const notificationPreferencesSchema = new Schema(
  {
    habits: { type: Boolean, default: true },
    goals: { type: Boolean, default: true },
    planner: { type: Boolean, default: true },
  },
  { _id: false },
);

const userPreferencesSchema = new Schema(
  {
    timezone: { type: String, default: "UTC", maxlength: 100 },
    notifications: { type: notificationPreferencesSchema, default: () => ({}) },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    preferences: { type: userPreferencesSchema, default: () => ({}) },
  },
  { timestamps: true },
);

const User = model("User", userSchema);

export default User;
