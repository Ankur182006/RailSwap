import mongoose from "mongoose";

const seatSwapRequestSchema = new mongoose.Schema({
  requestCode: { type: String, unique: true, default: () => `SS-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,7).toUpperCase()}` },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  journey: { type: mongoose.Schema.Types.ObjectId, ref: "Journey", required: true, index: true },
  trainNumber: { type: String, required: true, trim: true, index: true },
  trainName: { type: String, required: true, trim: true },
  seatClass: { type: String, required: true, enum: ["1A","2A","3A","SL","CC","EC","2S","3E"] },
  journeyDate: { type: Date, required: true, index: true },
  boardingStation: { type: String, required: true, trim: true },
  boardingStationCode: { type: String, trim: true, uppercase: true, default: "" },
  destinationStation: { type: String, required: true, trim: true },
  destinationStationCode: { type: String, trim: true, uppercase: true, default: "" },
  coachNumber: { type: String, required: true, trim: true },
  seatNumber: { type: String, required: true, trim: true },
  berthType: { type: String, required: true, enum: ["LOWER","MIDDLE","UPPER","SIDE_LOWER","SIDE_UPPER","WINDOW","AISLE","NONE","UNKNOWN"] },
  preferredBerthType: { type: String, required: true, enum: ["LOWER","MIDDLE","UPPER","SIDE_LOWER","SIDE_UPPER","WINDOW","AISLE","ANY"] },
  preferredCoach: { type: String, trim: true, default: "" },
  message: { type: String, trim: true, maxlength: 500, default: "" },
  status: { type: String, enum: ["draft","active","matched","cancelled","expired","completed"], default: "active", index: true },
  expiresAt: { type: Date, required: true, index: true },
  matchedProposal: { type: mongoose.Schema.Types.ObjectId, ref: "SwapProposal", default: null }
}, { timestamps: true });

seatSwapRequestSchema.index({ trainNumber: 1, journeyDate: 1, status: 1, expiresAt: 1 });
seatSwapRequestSchema.index({ owner: 1, journey: 1, status: 1 });
seatSwapRequestSchema.index(
  { owner: 1, trainNumber: 1, journeyDate: 1 },
  { unique: true, partialFilterExpression: { status: "active" }, name: "uniq_active_owner_train_date" }
);
export default mongoose.model("SeatSwapRequest", seatSwapRequestSchema);
