import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  type: { type: String, enum: ["swap_request", "swap_accepted", "swap_rejected", "swap_expired", "system", "admin_action", "broadcast", "swap_cancelled"], default: "system" },
  requestId: { type: mongoose.Schema.Types.ObjectId, ref: "ExchangeRequest", default: null },
  actionUrl: { type: String, default: "" },
  isRead: { type: Boolean, default: false, index: true },
}, { timestamps: true });

notificationSchema.index({ user: 1, createdAt: -1 });
export default mongoose.model("Notification", notificationSchema);
