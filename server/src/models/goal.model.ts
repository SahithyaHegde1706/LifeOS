import { model, Schema } from "mongoose";

const goalSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    category: {
      type: String,
      enum: ["Learning", "Career", "Fitness", "Personal"],
      required: true,
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High"],
      required: true,
    },
    startDate: { type: Date, required: true },
    targetDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ["Active", "Completed", "Archived"],
      default: "Active",
      required: true,
    },
  },
  { timestamps: true, collection: "goals" },
);

goalSchema.index({ user: 1, status: 1, targetDate: 1 });

const Goal = model("Goal", goalSchema);

export default Goal;
