import { model, Schema } from "mongoose";

const plannerTaskSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    category: {
      type: String,
      enum: ["Work", "Learning", "Fitness", "Personal", "Other"],
      required: true,
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High"],
      required: true,
    },
    dateKey: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    startTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
    endTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
    isCompleted: { type: Boolean, default: false },
    isFocus: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "plannertasks" },
);

plannerTaskSchema.index({ user: 1, dateKey: 1, startTime: 1 });

const PlannerTask = model("PlannerTask", plannerTaskSchema);

export default PlannerTask;
