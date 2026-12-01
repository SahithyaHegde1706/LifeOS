import { model, Schema } from "mongoose";

const habitSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    category: {
      type: String,
      enum: ["Learning", "Fitness", "Health", "Personal", "Other"],
      required: true,
    },
    frequency: {
      type: String,
      enum: ["Daily", "Weekly", "Selected Days"],
      required: true,
    },
    selectedDays: {
      type: [{ type: Number, min: 0, max: 6 }],
      default: undefined,
      validate: {
        validator: (days: number[]) => days.every(Number.isInteger),
        message: "Selected days must be weekday numbers from 0 to 6",
      },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: "habits" },
);

habitSchema.index({ user: 1, isActive: 1 });

const Habit = model("Habit", habitSchema);

export default Habit;
