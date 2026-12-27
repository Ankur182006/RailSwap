import mongoose from "mongoose";
const chatMessageSchema = new mongoose.Schema({
  request: { type: mongoose.Schema.Types.ObjectId, ref: "ExchangeRequest", default: null, index: true },
  swapProposal: { type: mongoose.Schema.Types.ObjectId, ref: "SwapProposal", default: null, index: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  text: { type: String, required: true, trim: true, maxlength: 2000 },
  readAt: { type: Date, default: null }
}, { timestamps: true });
chatMessageSchema.index({ request: 1, createdAt: 1 });
chatMessageSchema.index({ swapProposal: 1, createdAt: 1 });
chatMessageSchema.pre("validate", function(next) { if (!!this.request === !!this.swapProposal) return next(new Error("Message must belong to exactly one conversation.")); next(); });
export default mongoose.model("ChatMessage", chatMessageSchema);
