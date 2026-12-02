import { model, Schema } from "mongoose";

const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: ["habit_reminder", "goal_upcoming", "goal_overdue", "planner_task"], required: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    message: { type: String, required: true, trim: true, maxlength: 240 },
    relatedEntity: {
      type: {
        type: String,
        enum: ["Habit", "Goal", "PlannerTask"],
        required: true,
      },
      id: { type: Schema.Types.ObjectId, required: true },
    },
    eventKey: { type: String, required: true, maxlength: 180 },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
    scheduledFor: { type: Date },
  },
  { timestamps: true, collection: "notifications" },
);

notificationSchema.index({ user: 1, eventKey: 1 }, { unique: true });
notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

const Notification = model("Notification", notificationSchema);

export default Notification;
