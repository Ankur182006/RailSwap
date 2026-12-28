
import mongoose from "mongoose";

const chatMessageSchema = new mongoose.Schema(
  {
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ExchangeRequest",
      default: null,
      index: true,
    },

    swapProposal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SwapProposal",
      default: null,
      index: true,
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },

    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// A message must belong to exactly one conversation.
// Do not use next() in modern Mongoose document pre-validation middleware.
chatMessageSchema.pre("validate", function () {
  const hasRequest = this.request != null;
  const hasSwapProposal = this.swapProposal != null;

  if (hasRequest === hasSwapProposal) {
    throw new Error(
      "Message must belong to exactly one conversation."
    );
  }
});

chatMessageSchema.index({ request: 1, createdAt: 1 });
chatMessageSchema.index({ swapProposal: 1, createdAt: 1 });

const ChatMessage = mongoose.model(
  "ChatMessage",
  chatMessageSchema
);

export default ChatMessage;
