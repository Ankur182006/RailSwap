import mongoose from "mongoose";

const swapProposalSchema = new mongoose.Schema({
  request: { type: mongoose.Schema.Types.ObjectId, ref: "SeatSwapRequest", required: true, index: true },
  requester: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  requestOwner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  proposerJourney: { type: mongoose.Schema.Types.ObjectId, ref: "Journey", required: true },
  trainNumber: { type: String, required: true, trim: true },
  trainName: { type: String, required: true, trim: true },
  journeyDate: { type: Date, required: true },
  boardingStation: { type: String, required: true, trim: true },
  destinationStation: { type: String, required: true, trim: true },
  coachNumber: { type: String, required: true, trim: true },
  seatNumber: { type: String, required: true, trim: true },
  berthType: { type: String, required: true },
  message: { type: String, trim: true, maxlength: 500, default: "" },
  swapCode: { type: String, unique: true, sparse: true, index: true },
  requesterCompletedAt: { type: Date, default: null },
  requestOwnerCompletedAt: { type: Date, default: null },
  status: { type: String, enum: ["pending", "accepted", "rejected", "cancelled", "closed", "completed"], default: "pending", index: true },
  respondedAt: { type: Date, default: null }
}, { timestamps: true });

swapProposalSchema.index({ request: 1, requester: 1, proposerJourney: 1, status: 1 });
swapProposalSchema.index(
  { request: 1, requester: 1 },
  { unique: true, partialFilterExpression: { status: "pending" }, name: "uniq_pending_proposal_per_user" }
);
export default mongoose.model("SwapProposal", swapProposalSchema);
