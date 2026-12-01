import { model, Schema } from "mongoose";

const habitCompletionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    habit: { type: Schema.Types.ObjectId, ref: "Habit", required: true },
    dateKey: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    completed: { type: Boolean, default: true },
    completedAt: { type: Date },
  },
  { timestamps: true, collection: "habitcompletions" },
);

habitCompletionSchema.index({ user: 1, habit: 1, dateKey: 1 }, { unique: true });
habitCompletionSchema.index({ user: 1, dateKey: -1 });

const HabitCompletion = model("HabitCompletion", habitCompletionSchema);

export default HabitCompletion;
