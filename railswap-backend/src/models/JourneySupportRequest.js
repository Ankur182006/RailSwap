import mongoose from "mongoose";

const journeySupportRequestSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  journey: { type: mongoose.Schema.Types.ObjectId, ref: "Journey", default: null, index: true },
  previousExchangeAllowed: { type: Boolean, default: null },
  type: { type: String, enum: ["cancellation", "general_issue", "seat_details_correction", "verification_problem", "technical_issue", "other"], required: true },
  subject: { type: String, trim: true, maxlength: 120, default: "" },
  reason: { type: String, trim: true, required: true, maxlength: 1500 },
  status: { type: String, enum: ["pending", "in_review", "resolved", "rejected", "withdrawn"], default: "pending", index: true },
  adminNote: { type: String, trim: true, maxlength: 1000, default: "" },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reviewedAt: { type: Date, default: null },
}, { timestamps: true });

journeySupportRequestSchema.index({ user: 1, createdAt: -1 });
export default mongoose.model("JourneySupportRequest", journeySupportRequestSchema);
