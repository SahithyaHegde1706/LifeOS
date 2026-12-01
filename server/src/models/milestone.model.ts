import { model, Schema } from "mongoose";

const milestoneSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    goal: { type: Schema.Types.ObjectId, ref: "Goal", required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    isCompleted: { type: Boolean, default: false },
    completedAt: { type: Date },
    order: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "milestones" },
);

milestoneSchema.index({ user: 1, goal: 1, order: 1 });

const Milestone = model("Milestone", milestoneSchema);

export default Milestone;
