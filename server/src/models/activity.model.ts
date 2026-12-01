import { model, Schema } from "mongoose";

const activitySchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    category: {
      type: String,
      enum: ["Work", "Learning", "Fitness", "Personal", "Other"],
      required: true,
    },
    duration: { type: Number, required: true, min: 1 },
    date: { type: Date, required: true },
  },
  { timestamps: true, collection: "activities" },
);

activitySchema.index({ user: 1, date: -1 });

const Activity = model("Activity", activitySchema);

export default Activity;
