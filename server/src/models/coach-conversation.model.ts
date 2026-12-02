import { model, Schema } from "mongoose";

const messageSchema = new Schema(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true, maxlength: 4000 },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { _id: true },
);

const coachConversationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    messages: { type: [messageSchema], default: [] },
  },
  { timestamps: true, collection: "coachconversations" },
);

coachConversationSchema.index({ user: 1, updatedAt: -1 });

const CoachConversation = model("CoachConversation", coachConversationSchema);

export default CoachConversation;
