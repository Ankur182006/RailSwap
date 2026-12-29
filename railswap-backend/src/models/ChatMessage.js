import mongoose from "mongoose";

const attachmentSchema = new mongoose.Schema({
  fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
  originalName: { type: String, required: true, maxlength: 255 },
  mimeType: { type: String, required: true, maxlength: 120 },
  size: { type: Number, required: true, min: 1 },
}, { _id: false });

const chatMessageSchema = new mongoose.Schema({
  request: { type: mongoose.Schema.Types.ObjectId, ref: "ExchangeRequest", default: null, index: true },
  swapProposal: { type: mongoose.Schema.Types.ObjectId, ref: "SwapProposal", default: null, index: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  text: { type: String, trim: true, maxlength: 2000, default: "" },
  attachments: { type: [attachmentSchema], default: [] },
  readAt: { type: Date, default: null },
  deletedAt: { type: Date, default: null },
  editedAt: { type: Date, default: null },
}, { timestamps: true });

chatMessageSchema.pre("validate", function () {
  const hasRequest = this.request != null;
  const hasSwapProposal = this.swapProposal != null;
  if (hasRequest === hasSwapProposal) throw new Error("Message must belong to exactly one conversation.");
  if (!String(this.text || "").trim() && (!this.attachments || this.attachments.length === 0)) {
    throw new Error("A message must contain text or at least one attachment.");
  }
});

chatMessageSchema.index({ request: 1, createdAt: 1 });
chatMessageSchema.index({ swapProposal: 1, createdAt: 1 });

export default mongoose.model("ChatMessage", chatMessageSchema);
