import mongoose from "mongoose";
import Journey from "../models/Journey.js";
import SeatSwapRequest from "../models/SeatSwapRequest.js";
import SwapProposal from "../models/SwapProposal.js";
import JourneySupportRequest from "../models/JourneySupportRequest.js";
import { createNotification } from "../services/notificationService.js";

const hasUnresolvedSwap = async (journey) => {
  if (journey.seatSwapMatched || journey.status === "exchanged") return true;
  const [activeRequest, pendingProposal] = await Promise.all([
    SeatSwapRequest.exists({ journey: journey._id, status: "active" }),
    SwapProposal.exists({ proposerJourney: journey._id, status: "pending" }),
  ]);
  return Boolean(activeRequest || pendingProposal);
};

export const createJourneySupportRequest = async (req, res) => {
  try {
    const { journeyId = null, type, reason, subject = "" } = req.body;
    const allowed = ["cancellation", "general_issue", "seat_details_correction", "verification_problem", "technical_issue", "other"];
    const cleanReason = String(reason || "").trim();
    if (!allowed.includes(type) || cleanReason.length < 5 || cleanReason.length > 1500) {
      return res.status(400).json({ success: false, message: "Select a valid request type and enter a reason (5–1500 characters)." });
    }
    let journey = null;
    if (journeyId) {
      if (!mongoose.isValidObjectId(journeyId)) return res.status(400).json({ success: false, message: "Invalid journey." });
      journey = await Journey.findOne({ _id: journeyId, user: req.user._id });
      if (!journey) return res.status(404).json({ success: false, message: "Journey not found." });
    }
    if (type === "cancellation") {
      if (!journey) return res.status(400).json({ success: false, message: "Select the journey you want to cancel." });
      if (journey.status === "cancelled" || journey.status === "completed") return res.status(409).json({ success: false, message: "This journey cannot be cancelled." });
      if (await hasUnresolvedSwap(journey)) return res.status(409).json({ success: false, message: "This journey has a matched or unresolved SeatSwap activity. Resolve it before requesting cancellation." });
      const existing = await JourneySupportRequest.exists({ journey: journey._id, type: "cancellation", status: { $in: ["pending", "in_review"] } });
      if (existing) return res.status(409).json({ success: false, message: "A cancellation request is already pending for this journey." });
      // Freeze discovery while the cancellation request is reviewed; preserve the journey record.
      var previousExchangeAllowed = journey.exchangeAllowed;
      journey.exchangeAllowed = false;
      await journey.save();
    }
    const request = await JourneySupportRequest.create({ user: req.user._id, journey: journey?._id || null, previousExchangeAllowed: type === "cancellation" ? previousExchangeAllowed : null, type, subject: String(subject).trim().slice(0, 120), reason: cleanReason });
    return res.status(201).json({ success: true, message: "Your request has been submitted.", request });
  } catch (error) {
    console.error("Create journey support request:", error);
    return res.status(500).json({ success: false, message: "Unable to submit your request." });
  }
};

export const getMyJourneySupportRequests = async (req, res) => {
  try {
    const requests = await JourneySupportRequest.find({ user: req.user._id }).populate("journey", "trainName trainNumber journeyDate fromStation toStation coach seatNumber status").sort({ createdAt: -1 }).lean();
    return res.json({ success: true, requests });
  } catch (error) {
    console.error("Get journey support requests:", error);
    return res.status(500).json({ success: false, message: "Unable to load your requests." });
  }
};

export const withdrawJourneySupportRequest = async (req, res) => {
  try {
    const request = await JourneySupportRequest.findOne({ _id: req.params.id, user: req.user._id });
    if (!request) return res.status(404).json({ success: false, message: "Request not found." });
    if (request.status !== "pending") return res.status(409).json({ success: false, message: "Only pending requests can be withdrawn." });
    request.status = "withdrawn";
    await request.save();
    if (request.type === "cancellation" && request.journey) {
      const stillOpen = await JourneySupportRequest.exists({ journey: request.journey, type: "cancellation", status: { $in: ["pending", "in_review"] }, _id: { $ne: request._id } });
      if (!stillOpen && request.previousExchangeAllowed !== null) await Journey.updateOne({ _id: request.journey, user: req.user._id, status: "active" }, { $set: { exchangeAllowed: request.previousExchangeAllowed } });
    }
    return res.json({ success: true, message: "Request withdrawn.", request });
  } catch (error) {
    console.error("Withdraw journey support request:", error);
    return res.status(500).json({ success: false, message: "Unable to withdraw request." });
  }
};

export const adminListJourneySupportRequests = async (req, res) => {
  try {
    const filter = req.query.status ? { status: req.query.status } : {};
    const requests = await JourneySupportRequest.find(filter).populate("user", "name email").populate("journey", "trainName trainNumber journeyDate fromStation toStation coach seatNumber status").populate("reviewedBy", "name").sort({ createdAt: -1 }).lean();
    return res.json({ success: true, requests });
  } catch (error) {
    console.error("Admin list journey requests:", error);
    return res.status(500).json({ success: false, message: "Unable to load requests." });
  }
};

export const adminReviewJourneySupportRequest = async (req, res) => {
  try {
    const { status, adminNote = "" } = req.body;
    if (!["in_review", "resolved", "rejected"].includes(status)) return res.status(400).json({ success: false, message: "Invalid review status." });
    const request = await JourneySupportRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: "Request not found." });
    if (["withdrawn", "resolved", "rejected"].includes(request.status)) return res.status(409).json({ success: false, message: "This request is already closed." });
    if (request.type === "cancellation" && status === "resolved" && request.journey) {
      const journey = await Journey.findById(request.journey);
      if (!journey) return res.status(404).json({ success: false, message: "Related journey not found." });
      if (await hasUnresolvedSwap(journey)) return res.status(409).json({ success: false, message: "Cancellation cannot be approved while SeatSwap activity is matched or unresolved." });
      journey.status = "cancelled";
      journey.exchangeAllowed = false;
      await journey.save();
    }
    request.status = status;
    request.adminNote = String(adminNote).trim().slice(0, 1000);
    request.reviewedBy = req.user._id;
    request.reviewedAt = new Date();
    await request.save();
    if (request.type === "cancellation" && status === "rejected" && request.journey && request.previousExchangeAllowed !== null) {
      await Journey.updateOne({ _id: request.journey, status: "active" }, { $set: { exchangeAllowed: request.previousExchangeAllowed } });
    }
    const title = status === "in_review" ? "Request under review" : status === "resolved" ? "Request resolved" : "Request update";
    const message = request.type === "cancellation" && status === "resolved"
      ? "Your RailSwap journey listing has been cancelled. Your official railway ticket is unchanged."
      : `Your ${request.type.replaceAll("_", " ")} request is now ${status.replaceAll("_", " ")}.${request.adminNote ? ` Admin note: ${request.adminNote}` : ""}`;
    await createNotification(req.app.get("io"), { userId: request.user, title, message, type: "system", requestId: request._id, actionUrl: "/my-journeys" });
    return res.json({ success: true, message: "Request updated.", request });
  } catch (error) {
    console.error("Admin review journey request:", error);
    return res.status(500).json({ success: false, message: "Unable to update request." });
  }
};
