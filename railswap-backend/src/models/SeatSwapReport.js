import mongoose from "mongoose";
const schema = new mongoose.Schema({
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  reportedUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  request: { type: mongoose.Schema.Types.ObjectId, ref: "SeatSwapRequest", default: null },
  reason: { type: String, enum: ["fake_request","harassment","suspicious_activity","incorrect_details","other"], required: true },
  details: { type: String, trim: true, maxlength: 1000, default: "" },
  status: { type: String, enum: ["open","reviewed","closed"], default: "open" }
}, { timestamps: true });
schema.index({ reporter: 1, request: 1, reportedUser: 1 });
schema.index(
  { reporter: 1, reportedUser: 1, request: 1 },
  { unique: true, partialFilterExpression: { status: "open" }, name: "uniq_open_report_per_requester" }
);
export default mongoose.model("SeatSwapReport", schema);
