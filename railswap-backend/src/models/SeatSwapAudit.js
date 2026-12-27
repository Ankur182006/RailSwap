import mongoose from "mongoose";

const seatSwapAuditSchema = new mongoose.Schema({
  request: { type: mongoose.Schema.Types.ObjectId, ref: "ExchangeRequest", default: null },
  journey: { type: mongoose.Schema.Types.ObjectId, ref: "Journey", required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  action: { type: String, required: true },
  oldCoach: String,
  oldSeatNumber: String,
  newCoach: String,
  newSeatNumber: String,
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

seatSwapAuditSchema.index({ journey:  1, createdAt: -1 });
export default mongoose.model("SeatSwapAudit", seatSwapAuditSchema);
