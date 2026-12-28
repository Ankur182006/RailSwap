import mongoose from "mongoose";
import Journey from "../models/Journey.js";
import ExchangeRequest from "../models/ExchangeRequest.js";
import User from "../models/User.js";
import SeatSwapRequest from "../models/SeatSwapRequest.js";
import SwapProposal from "../models/SwapProposal.js";
import SeatSwapReport from "../models/SeatSwapReport.js";
import { createNotification } from "../services/notificationService.js";

const PREFS = ["LOWER", "MIDDLE", "UPPER", "SIDE_LOWER", "SIDE_UPPER", "WINDOW", "AISLE", "ANY"];
const dateStart = (v) => {
  if (!v) return null;
  const raw = v instanceof Date ? new Date(v) : new Date(`${String(v).slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(raw.getTime())) return null;
  return new Date(Date.UTC(raw.getUTCFullYear(), raw.getUTCMonth(), raw.getUTCDate()));
};
const endOfDay = (d) => new Date(d.getTime() + 86400000);

const routeSegment = (journey) => {
  const stations = Array.isArray(journey?.routeStations) ? journey.routeStations : [];
  const seq = new Map(stations.map((s, i) => [String(s.code || "").trim().toUpperCase(), Number(s.sequence ?? i + 1)]));
  const from = seq.get(String(journey?.fromStationCode || "").trim().toUpperCase());
  const to = seq.get(String(journey?.toStationCode || "").trim().toUpperCase());
  if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to) return null;
  return { from, to };
};
const routesOverlap = (a, b) => {
  const x = routeSegment(a), y = routeSegment(b);
  if (x && y) return Math.max(x.from, y.from) < Math.min(x.to, y.to);
  const norm = (v) => String(v || "").trim().toLowerCase();
  return norm(a.fromStationCode || a.fromStation) === norm(b.fromStationCode || b.fromStation) &&
    norm(a.toStationCode || a.toStation) === norm(b.toStationCode || b.toStation);
};


export const createSeatSwapRequest = async (req, res) => {
  try {
    const { journeyId, preferredBerthType, preferredCoach = "", message = "" } = req.body;
    if (!mongoose.isValidObjectId(journeyId)) return res.status(400).json({ success: false, message: "Select a valid verified journey." });
    if (!PREFS.includes(preferredBerthType)) return res.status(400).json({ success: false, message: "Select a valid preferred berth type." });
    if (typeof preferredCoach !== "string" || preferredCoach.length > 20) return res.status(400).json({ success: false, message: "Preferred coach must be 20 characters or fewer." });
    if (typeof message !== "string" || message.length > 500) return res.status(400).json({ success: false, message: "Message must be 500 characters or fewer." });
    const journey = await Journey.findOne({ _id: journeyId, user: req.user._id });
    if (!journey) return res.status(404).json({ success: false, message: "Your journey was not found." });
    if (journey.pnrVerified !== true || journey.pnrReviewStatus !== "approved") return res.status(403).json({ success: false, message: "Your PNR must be approved by RailSwap admin before publishing a SeatSwap request." });
    const now = new Date();
    if (journey.status !== "active" || journey.seatSwapMatched === true || (journey.seatLockedUntil && journey.seatLockedUntil > now) || journey.exchangeAllowed !== true) {
      return res.status(400).json({ success: false, message: "Only your active journey can be published." });
    }
    const legacyPending = await ExchangeRequest.exists({ status: "pending", $or: [{ requesterJourney: journey._id }, { receiverJourney: journey._id }] });
    if (legacyPending) return res.status(409).json({ success: false, message: "This journey already has a pending exchange proposal in the existing RailSwap workflow." });
    const start = dateStart(journey.journeyDate);
    if (!start || endOfDay(start) <= now) return res.status(400).json({ success: false, message: "Journey date must be today or in the future." });
    const existing = await SeatSwapRequest.findOne({ owner: req.user._id, trainNumber: journey.trainNumber, journeyDate: start, status: { $in: ["draft", "active"] }, expiresAt: { $gt: now } });
    if (existing) return res.status(409).json({ success: false, message: "A SeatSwap request already exists for this journey. Check My Swaps.", request: existing });
    const request = await SeatSwapRequest.create({
      owner: req.user._id, journey: journey._id, trainNumber: journey.trainNumber, trainName: journey.trainName, seatClass: journey.seatClass,
      journeyDate: start, boardingStation: journey.fromStation, boardingStationCode: journey.fromStationCode || "",
      destinationStation: journey.toStation, destinationStationCode: journey.toStationCode || "",
      coachNumber: journey.coach, seatNumber: journey.seatNumber, berthType: journey.berthType || "UNKNOWN",
      preferredBerthType, preferredCoach: String(preferredCoach).trim().slice(0, 20), message: message.trim(),
      expiresAt: endOfDay(start), status: "draft"
    });
    return res.status(201).json({ success: true, message: "SeatSwap request created as draft. Push it when you are ready to publish.", request });
  } catch (error) {
    console.error("Create SeatSwap request:", error);
    if (error?.code === 11000) return res.status(409).json({ success: false, message: "An active SeatSwap request already exists for this train and journey date." });
    return res.status(500).json({ success: false, message: "Unable to publish SeatSwap request." });
  }
};

export const pushSeatSwapRequest = async (req, res) => {
  try {
    const request = await SeatSwapRequest.findOne({ _id: req.params.requestId, owner: req.user._id, status: "draft" });
    if (!request) return res.status(404).json({ success: false, message: "Draft request not found." });
    const journey = await Journey.findOne({ _id: request.journey, user: req.user._id });
    if (!journey) return res.status(404).json({ success: false, message: "Related journey was not found." });
    if (journey.pnrVerified !== true || journey.pnrReviewStatus !== "approved") {
      return res.status(403).json({ success: false, message: "Your journey PNR must be admin-approved before publishing a SeatSwap request." });
    }
    if (journey.status !== "active" || journey.exchangeAllowed !== true || journey.seatSwapMatched === true || (journey.seatLockedUntil && journey.seatLockedUntil > new Date())) {
      return res.status(409).json({ success: false, message: "This journey is not available for SeatSwap publishing." });
    }
    const now = new Date();
    if (!request.expiresAt || request.expiresAt <= now) return res.status(400).json({ success: false, message: "Journey date has passed. This request cannot be published." });
    request.status = "active";
    await request.save();
    return res.json({ success: true, message: "Request pushed successfully and is now visible in Find a Swap.", request });
  } catch (error) {
    console.error("Push SeatSwap request:", error);
    return res.status(500).json({ success: false, message: "Unable to publish SeatSwap request." });
  }
};

export const searchSeatSwapRequests = async (req, res) => {
  try {
    const { train, trainNumber, trainName, journeyDate, coach, seatClass, berthType, boardingStation, destinationStation } = req.query;
    const queryTrain = String(train || trainNumber || trainName || "").trim();
    const date = dateStart(journeyDate);
    if (!queryTrain || queryTrain.length > 100 || !/^\d{4}-\d{2}-\d{2}$/.test(String(journeyDate || "")) || !date) return res.status(400).json({ success: false, message: "A valid train number/name and journey date are required." });
    if (seatClass && !["1A", "2A", "3A", "SL", "CC", "EC", "2S", "3E"].includes(seatClass)) return res.status(400).json({ success: false, message: "Invalid coach type filter." });
    if (berthType && !["LOWER", "MIDDLE", "UPPER", "SIDE_LOWER", "SIDE_UPPER", "WINDOW", "AISLE", "NONE", "UNKNOWN"].includes(berthType)) return res.status(400).json({ success: false, message: "Invalid berth type filter." });
    if (endOfDay(date) <= new Date()) return res.status(400).json({ success: false, message: "Search date must be today or in the future." });
    const filter = {
      owner: { $ne: req.user._id }, status: "active", expiresAt: { $gt: new Date() },
      journeyDate: { $gte: date, $lt: endOfDay(date) },
      $or: [
        { trainNumber: { $regex: queryTrain.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
        { trainName: { $regex: queryTrain.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } }
      ]
    };
    if (coach) filter.coachNumber = { $regex: `^${String(coach).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" };
    if (seatClass) filter.seatClass = seatClass;
    if (berthType) filter.berthType = berthType;
    if (boardingStation) filter.boardingStation = { $regex: String(boardingStation).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    if (destinationStation) filter.destinationStation = { $regex: String(destinationStation).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    const requests = await SeatSwapRequest.find(filter).populate("owner", "name").sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ success: true, count: requests.length, requests });
  } catch (error) {
    console.error("Search SeatSwap:", error);
    return res.status(500).json({ success: false, message: "Unable to search SeatSwap requests." });
  }
};

export const getMySeatSwapData = async (req, res) => {
  try {
    const requests = await SeatSwapRequest.find({ owner: req.user._id })
      .populate("owner", "name")
      .sort({ createdAt: -1 })
      .lean();

    // Received proposals belong to the owner of the referenced SeatSwap request.
    // Include requestOwner for current records and request IDs for legacy records.
    const ownRequestIds = requests.map((request) => request._id);
    const receivedFilter = ownRequestIds.length
      ? { $or: [{ requestOwner: req.user._id }, { request: { $in: ownRequestIds } }] }
      : { requestOwner: req.user._id };

    const [receivedRaw, sent] = await Promise.all([
      SwapProposal.find(receivedFilter)
        .populate("request", "requestCode trainNumber trainName seatClass journeyDate boardingStation destinationStation coachNumber seatNumber berthType preferredBerthType status")
        .populate("requester", "name")
        .populate("requestOwner", "name")
        .populate("proposerJourney", "trainNumber trainName journeyDate fromStation toStation coach seatNumber berthType seatClass")
        .sort({ createdAt: -1 })
        .lean(),
      SwapProposal.find({ requester: req.user._id })
        .populate("request", "requestCode trainNumber trainName seatClass journeyDate boardingStation destinationStation coachNumber seatNumber berthType preferredBerthType status")
        .populate("requestOwner", "name")
        .populate("proposerJourney", "trainNumber trainName journeyDate fromStation toStation coach seatNumber berthType seatClass")
        .sort({ createdAt: -1 })
        .lean()
    ]);
    // Defensive ownership check prevents unrelated records from appearing in Received.
    const ownRequestIdSet = new Set(ownRequestIds.map((id) => String(id)));
    const received = receivedRaw.filter((proposal) =>
      String(proposal.requestOwner?._id || proposal.requestOwner || "") === String(req.user._id) ||
      ownRequestIdSet.has(String(proposal.request?._id || proposal.request || ""))
    );

    const completed = [...received, ...sent].filter(p => ["accepted", "completed"].includes(p.status));
    return res.json({ success: true, requests, receivedProposals: received, sentProposals: sent, completedSwaps: completed });
  } catch (error) {
    console.error("SeatSwap dashboard:", error);
    return res.status(500).json({ success: false, message: "Unable to load SeatSwap dashboard." });
  }
};

export const createSwapProposal = async (req, res) => {
  try {
    const { requestId, proposerJourneyId, message = "" } = req.body;
    if (!mongoose.isValidObjectId(requestId) || !mongoose.isValidObjectId(proposerJourneyId)) return res.status(400).json({ success: false, message: "A valid request and your journey are required." });
    if (typeof message !== "string" || message.length > 500) return res.status(400).json({ success: false, message: "Message must be 500 characters or fewer." });
    const request = await SeatSwapRequest.findOne({ _id: requestId, status: "active", expiresAt: { $gt: new Date() } });
    if (!request) return res.status(410).json({ success: false, message: "This SeatSwap request is no longer available." });
    if (String(request.owner) === String(req.user._id)) return res.status(400).json({ success: false, message: "You cannot propose on your own request." });
    const journey = await Journey.findOne({ _id: proposerJourneyId, user: req.user._id });
    if (!journey) return res.status(404).json({ success: false, message: "Your journey was not found." });
    if (journey.pnrVerified !== true || journey.pnrReviewStatus !== "approved") return res.status(403).json({ success: false, message: "Your journey PNR must be admin-approved before sending a proposal." });
    const journeyDay = dateStart(journey.journeyDate);
    if (journey.status !== "active" || journey.seatSwapMatched === true || !journey.exchangeAllowed || !journeyDay || journeyDay.getTime() !== dateStart(request.journeyDate)?.getTime() || String(journey.trainNumber).trim().toLowerCase() !== request.trainNumber.trim().toLowerCase()) {
      return res.status(400).json({ success: false, message: "Your journey must be active and on the same train/date." });
    }
    const legacyPending = await ExchangeRequest.exists({ status: "pending", $or: [{ requesterJourney: journey._id }, { receiverJourney: journey._id }] });
    if (legacyPending) return res.status(409).json({ success: false, message: "Your journey already has a pending proposal in the existing RailSwap workflow." });
    // A passenger may have published their own request before finding a better
    // matching request. Their own listing is withdrawn after this proposal is
    // successfully created, so the same journey is not advertised twice.
    if (journey.seatLockedUntil && journey.seatLockedUntil > new Date()) return res.status(409).json({ success: false, message: "Your journey is temporarily locked by another exchange request." });
    const ownerJourney = await Journey.findById(request.journey);
    if (!ownerJourney || ownerJourney.seatSwapMatched === true || ownerJourney.status !== "active") {
      return res.status(409).json({ success: false, message: "The request owner's journey is no longer eligible." });
    }
    const ownerLegacyPending = await ExchangeRequest.exists({ status: "pending", $or: [{ requesterJourney: ownerJourney._id }, { receiverJourney: ownerJourney._id }] });
    if (ownerLegacyPending) return res.status(409).json({ success: false, message: "The request owner's journey already has a pending exchange proposal." });
    if (journey.seatClass !== ownerJourney.seatClass || journey.seatClass !== request.seatClass) return res.status(400).json({ success: false, message: "Both journeys must be in the same travel class." });
    if (!routesOverlap(journey, ownerJourney)) return res.status(400).json({ success: false, message: "Your boarding and destination segment must overlap the request owner's journey." });
    if (request.preferredBerthType !== "ANY" && journey.berthType !== request.preferredBerthType) return res.status(400).json({ success: false, message: "Your berth does not match the request owner's preferred berth." });
    if (request.preferredCoach && String(journey.coach).toLowerCase() !== request.preferredCoach.toLowerCase()) return res.status(400).json({ success: false, message: "Your coach does not match the requested coach." });
    const duplicate = await SwapProposal.findOne({ request: request._id, requester: req.user._id, status: "pending" });
    if (duplicate) return res.status(409).json({ success: false, message: "You already have an active proposal for this request." });
    const proposal = await SwapProposal.create({
      request: request._id, requester: req.user._id, requestOwner: request.owner, proposerJourney: journey._id,
      trainNumber: journey.trainNumber, trainName: journey.trainName, journeyDate: journeyDay,
      boardingStation: journey.fromStation, destinationStation: journey.toStation, coachNumber: journey.coach,
      seatNumber: journey.seatNumber, berthType: journey.berthType || "UNKNOWN", message: message.trim()
    });

    // Withdraw the proposer's own listing for this same journey to prevent
    // two public requests from representing one seat after they make a proposal.
    const ownListings = await SeatSwapRequest.find({
      owner: req.user._id,
      journey: journey._id,
      status: { $in: ["draft", "active"] }
    }).select("_id");
    if (ownListings.length) {
      const ownListingIds = ownListings.map((item) => item._id);
      await SeatSwapRequest.updateMany(
        { _id: { $in: ownListingIds }, owner: req.user._id, status: { $in: ["draft", "active"] } },
        { $set: { status: "cancelled" } }
      );
      await SwapProposal.updateMany(
        { request: { $in: ownListingIds }, status: "pending" },
        { $set: { status: "closed", respondedAt: new Date() } }
      );
    }

    try {
      await createNotification(req.app.get("io"), { userId: request.owner, title: "New SeatSwap proposal", message: `${req.user.name || "A passenger"} sent you a proposal for ${request.trainNumber}.`, type: "swap_request", requestId: proposal._id, actionUrl: "/seat-swap" });
      req.app.get("io")?.to(`user:${request.owner}`).emit("seatswap:proposal", { requestId: request._id, proposalId: proposal._id });
    } catch (notificationError) { console.error("SeatSwap proposal notification failed:", notificationError.message); }
    return res.status(201).json({ success: true, message: "Swap proposal sent.", proposal });
  } catch (error) {
    console.error("Create SeatSwap proposal:", error);
    if (error?.code === 11000) return res.status(409).json({ success: false, message: "You already have an active proposal for this request." });
    return res.status(500).json({ success: false, message: "Unable to send proposal." });
  }
};

export const respondToSwapProposal = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    const { action } = req.body;
    if (!["accept", "reject"].includes(action)) return res.status(400).json({ success: false, message: "Action must be accept or reject." });
    let updatedProposal;
    let requestOwnerId;
    let proposerId;
    let closedProposerIds = [];
    await session.withTransaction(async () => {
      const proposal = await SwapProposal.findById(req.params.proposalId).session(session);
      if (!proposal || String(proposal.requestOwner) !== String(req.user._id)) throw Object.assign(new Error("Proposal not found or you are not its owner."), { status: 404 });
      if (proposal.status !== "pending") throw Object.assign(new Error("This proposal has already been answered."), { status: 409 });
      const request = await SeatSwapRequest.findOne({ _id: proposal.request, owner: req.user._id, status: "active", expiresAt: { $gt: new Date() } }).session(session);
      if (!request) throw Object.assign(new Error("This SeatSwap request is no longer active."), { status: 410 });
      if (action === "accept") {
        const journey = await Journey.findById(proposal.proposerJourney).session(session);
        const ownerJourney = await Journey.findById(request.journey).session(session);
        if (!journey || !ownerJourney || String(journey.user) !== String(proposal.requester) || String(ownerJourney.user) !== String(request.owner) || journey.status !== "active" || ownerJourney.status !== "active" || journey.exchangeAllowed !== true || ownerJourney.exchangeAllowed !== true || journey.seatSwapMatched === true || ownerJourney.seatSwapMatched === true || journey.pnrVerified !== true || journey.pnrReviewStatus !== "approved" || ownerJourney.pnrVerified !== true || ownerJourney.pnrReviewStatus !== "approved") throw Object.assign(new Error("One of the journeys is no longer eligible or its PNR approval is no longer valid."), { status: 409 });
        if (String(ownerJourney.trainNumber) !== String(request.trainNumber) || String(ownerJourney.coach) !== String(request.coachNumber) || String(ownerJourney.seatNumber) !== String(request.seatNumber)) throw Object.assign(new Error("The request owner's journey details changed. Cancel and repost the request."), { status: 409 });
        const legacyPending = await ExchangeRequest.findOne({ status: "pending", $or: [{ requesterJourney: ownerJourney._id }, { receiverJourney: ownerJourney._id }, { requesterJourney: journey._id }, { receiverJourney: journey._id }] }).session(session);
        if (legacyPending) throw Object.assign(new Error("A pending exchange proposal already uses one of these journeys."), { status: 409 });
        if ((journey.seatLockedUntil && journey.seatLockedUntil > new Date()) || (ownerJourney.seatLockedUntil && ownerJourney.seatLockedUntil > new Date())) throw Object.assign(new Error("One of these journeys is locked by another exchange proposal."), { status: 409 });
        if (String(journey.trainNumber).trim().toLowerCase() !== String(request.trainNumber).trim().toLowerCase() || dateStart(journey.journeyDate)?.getTime() !== dateStart(request.journeyDate)?.getTime() || String(journey.coach) !== String(proposal.coachNumber) || String(journey.seatNumber) !== String(proposal.seatNumber) || String(journey.seatClass) !== String(request.seatClass) || (request.preferredBerthType !== "ANY" && journey.berthType !== request.preferredBerthType) || (request.preferredCoach && String(journey.coach).toLowerCase() !== request.preferredCoach.toLowerCase()) || !routesOverlap(journey, ownerJourney)) throw Object.assign(new Error("The proposal journey details changed or no longer match the request."), { status: 409 });
        const locked = await SeatSwapRequest.findOneAndUpdate(
          { _id: request._id, owner: req.user._id, status: "active", expiresAt: { $gt: new Date() } },
          { $set: { status: "matched", matchedProposal: proposal._id } }, { new: true, session }
        );
        if (!locked) throw Object.assign(new Error("Another proposal was accepted first. Refresh your dashboard."), { status: 409 });
        // Write both journey records inside the same transaction. This serializes
        // competing acceptances that attempt to use the same journey.
        const lockOwnerJourney = await Journey.updateOne(
          { _id: ownerJourney._id, seatSwapMatched: { $ne: true }, status: "active" },
          { $set: { seatSwapMatched: true } }, { session }
        );
        const lockProposerJourney = await Journey.updateOne(
          { _id: journey._id, seatSwapMatched: { $ne: true }, status: "active" },
          { $set: { seatSwapMatched: true } }, { session }
        );
        if (lockOwnerJourney.modifiedCount !== 1 || lockProposerJourney.modifiedCount !== 1) {
          throw Object.assign(new Error("One of these journeys has already been matched in another swap."), { status: 409 });
        }
        proposal.status = "accepted";
        proposal.swapCode = `RS-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
        proposal.respondedAt = new Date();
        await proposal.save({ session });
        const otherPending = await SwapProposal.find({ _id: { $ne: proposal._id }, request: request._id, status: "pending" }).select("requester").session(session);
        closedProposerIds = otherPending.map(item => item.requester);
        await SwapProposal.updateMany({ _id: { $ne: proposal._id }, request: request._id, status: "pending" }, { $set: { status: "closed", respondedAt: new Date() } }, { session });
        updatedProposal = proposal.toObject();
        requestOwnerId = request.owner;
        proposerId = proposal.requester;
      } else {
        proposal.status = "rejected";
        proposal.respondedAt = new Date();
        await proposal.save({ session });
        updatedProposal = proposal.toObject();
        requestOwnerId = proposal.requestOwner;
        proposerId = proposal.requester;
      }
    });
    const io = req.app.get("io");
    if (action === "accept") {
      try {
        await Promise.all([
          createNotification(io, { userId: requestOwnerId, title: "SeatSwap proposal accepted", message: "You accepted a proposal. The request is now matched.", type: "swap_accepted", requestId: updatedProposal._id, actionUrl: "/seat-swap" }),
          createNotification(io, { userId: proposerId, title: "Your SeatSwap proposal was accepted", message: "The request owner accepted your proposal.", type: "swap_accepted", requestId: updatedProposal._id, actionUrl: "/seat-swap" }),
          ...closedProposerIds.map(userId => createNotification(io, { userId, title: "SeatSwap request matched", message: "The request owner accepted another passenger's proposal. This request is no longer available.", type: "swap_cancelled", requestId: updatedProposal._id, actionUrl: "/seat-swap" }))
        ]);
        io?.to(`user:${requestOwnerId}`).emit("seatswap:matched", { proposalId: updatedProposal._id });
        io?.to(`user:${proposerId}`).emit("seatswap:matched", { proposalId: updatedProposal._id });
      } catch (notificationError) { console.error("SeatSwap acceptance notification failed:", notificationError.message); }
    } else {
      try { await createNotification(io, { userId: proposerId, title: "SeatSwap proposal declined", message: "The request owner declined your proposal.", type: "swap_rejected", requestId: updatedProposal._id, actionUrl: "/seat-swap" }); }
      catch (notificationError) { console.error("SeatSwap rejection notification failed:", notificationError.message); }
    }
    return res.json({ success: true, message: action === "accept" ? "Proposal accepted. The request is now matched." : "Proposal rejected.", proposal: updatedProposal });
  } catch (error) {
    console.error("Respond SeatSwap proposal:", error);
    return res.status(error.status || 500).json({ success: false, message: error.status ? error.message : "Unable to respond to proposal." });
  } finally { await session.endSession(); }
};


export const completeSeatSwap = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    let result;
    let becameCompleted = false;

    await session.withTransaction(async () => {
      const proposal = await SwapProposal.findById(req.params.proposalId).session(session);
      if (!proposal) throw Object.assign(new Error("Swap proposal not found."), { status: 404 });
      const uid = String(req.user._id);
      const requesterId = String(proposal.requester);
      const ownerId = String(proposal.requestOwner);

      if (![requesterId, ownerId].includes(uid)) {
        throw Object.assign(new Error("You are not a participant in this swap."), { status: 403 });
      }
      if (!["accepted", "completed"].includes(proposal.status)) {
        throw Object.assign(new Error("Only an accepted swap can be confirmed completed."), { status: 409 });
      }

      const now = new Date();
      if (uid === requesterId && !proposal.requesterCompletedAt) {
        proposal.requesterCompletedAt = now;
      }
      if (uid === ownerId && !proposal.requestOwnerCompletedAt) {
        proposal.requestOwnerCompletedAt = now;
      }

      const bothConfirmed = Boolean(
        proposal.requesterCompletedAt && proposal.requestOwnerCompletedAt
      );

      if (bothConfirmed && proposal.status !== "completed") {
        proposal.status = "completed";
        proposal.respondedAt = now;
        becameCompleted = true;
      }

      await proposal.save({ session });

      if (becameCompleted) {
        const completedRequest = await SeatSwapRequest.updateOne(
          { _id: proposal.request, status: "matched" },
          { $set: { status: "completed" } },
          { session }
        );
        if (completedRequest.modifiedCount !== 1) {
          throw Object.assign(
            new Error("The matching SeatSwap request is no longer in matched state."),
            { status: 409 }
          );
        }
      }

      result = proposal.toObject();
    });

    const io = req.app.get("io");
    const isCompleted = result.status === "completed";
    const notifyMessage = isCompleted
      ? "Both passengers confirmed. SeatSwap coordination is completed in RailSwap."
      : "Your completion confirmation has been recorded. Waiting for the other passenger.";

    try {
      await Promise.all([
        createNotification(io, {
          userId: result.requester,
          title: isCompleted ? "SeatSwap completed" : "Completion confirmation received",
          message: notifyMessage,
          type: "swap_accepted",
          requestId: result._id,
          actionUrl: "/seat-swap"
        }),
        createNotification(io, {
          userId: result.requestOwner,
          title: isCompleted ? "SeatSwap completed" : "Completion confirmation received",
          message: notifyMessage,
          type: "swap_accepted",
          requestId: result._id,
          actionUrl: "/seat-swap"
        })
      ]);
    } catch (notificationError) {
      console.error("SeatSwap completion notification failed:", notificationError.message);
    }

    return res.json({
      success: true,
      message: isCompleted
        ? "Both passengers confirmed. Swap completed in RailSwap."
        : "Your confirmation was recorded. Waiting for the other passenger.",
      proposal: result
    });
  } catch (error) {
    console.error("Complete SeatSwap:", error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : "Unable to confirm swap completion."
    });
  } finally {
    await session.endSession();
  }
};


export const cancelSeatSwapRequest = async (req, res) => {
  try {
    const request = await SeatSwapRequest.findOneAndUpdate({ _id: req.params.requestId, owner: req.user._id, status: { $in: ["draft", "active"] } }, { $set: { status: "cancelled" } }, { new: true });
    if (!request) return res.status(404).json({ success: false, message: "Request not found or it can no longer be cancelled." });
    const pending = await SwapProposal.find({ request: request._id, status: "pending" }).select("requester");
    await SwapProposal.updateMany({ request: request._id, status: "pending" }, { $set: { status: "closed", respondedAt: new Date() } });
    await Promise.all(pending.map(p => createNotification(req.app.get("io"), { userId: p.requester, title: "SeatSwap request cancelled", message: "The request owner cancelled this seat request.", type: "swap_cancelled", requestId: request._id, actionUrl: "/seat-swap" })));
    return res.json({ success: true, message: "SeatSwap request cancelled." });
  } catch (error) { console.error("Cancel SeatSwap:", error); return res.status(500).json({ success: false, message: "Unable to cancel request." }); }
};

export const reportSeatSwapUser = async (req, res) => {
  try {
    const { requestId, reportedUserId, reason, details = "" } = req.body;
    const reasons = ["fake_request", "harassment", "suspicious_activity", "incorrect_details", "other"];
    if (!mongoose.isValidObjectId(reportedUserId) || !reasons.includes(reason) || typeof details !== "string" || details.length > 1000) return res.status(400).json({ success: false, message: "Invalid report details." });
    if (String(reportedUserId) === String(req.user._id)) return res.status(400).json({ success: false, message: "You cannot report yourself." });
    if (!await User.exists({ _id: reportedUserId })) return res.status(404).json({ success: false, message: "Reported user was not found." });
    if (requestId && !mongoose.isValidObjectId(requestId)) return res.status(400).json({ success: false, message: "Invalid request ID." });
    if (requestId) {
      const reportedRequest = await SeatSwapRequest.findById(requestId).select("owner");
      if (!reportedRequest || String(reportedRequest.owner) !== String(reportedUserId)) return res.status(400).json({ success: false, message: "The reported user does not own this request." });
    }
    const duplicate = await SeatSwapReport.findOne({ reporter: req.user._id, reportedUser: reportedUserId, request: requestId || null, status: "open" });
    if (duplicate) return res.status(409).json({ success: false, message: "You have already reported this user for this request." });
    const report = await SeatSwapReport.create({ reporter: req.user._id, reportedUser: reportedUserId, request: requestId || null, reason, details: details.trim() });
    const admins = await (await import("../models/User.js")).default.find({ role: { $in: ["admin", "support_admin", "operations_admin", "verification_admin", "super_admin"] }, status: "active" }).select("_id");
    try { await Promise.all(admins.map(a => createNotification(req.app.get("io"), { userId: a._id, title: "New SeatSwap user report", message: "A passenger submitted a SeatSwap safety report for review.", type: "admin_action", actionUrl: "/admin-dashboard" }))); }
    catch (notificationError) { console.error("SeatSwap report notification failed:", notificationError.message); }
    return res.status(201).json({ success: true, message: "Report submitted for review.", reportId: report._id });
  } catch (error) {
    console.error("SeatSwap report:", error);
    if (error?.code === 11000) return res.status(409).json({ success: false, message: "You have already submitted an open report for this user/request." });
    return res.status(500).json({ success: false, message: "Unable to submit report." });
  }
};

export const expireSeatSwapRequests = async (io) => {
  const now = new Date();
  const expired = await SeatSwapRequest.find({ status: { $in: ["draft", "active"] }, expiresAt: { $lte: now } }).select("_id owner");
  if (!expired.length) return;
  const ids = expired.map(x => x._id);
  await SeatSwapRequest.updateMany({ _id: { $in: ids }, status: { $in: ["draft", "active"] } }, { $set: { status: "expired" } });
  const pending = await SwapProposal.find({ request: { $in: ids }, status: "pending" }).select("requester request");
  await SwapProposal.updateMany({ request: { $in: ids }, status: "pending" }, { $set: { status: "closed", respondedAt: now } });
  const notifications = expired.map(r => createNotification(io, { userId: r.owner, title: "SeatSwap request expired", message: "Your SeatSwap request expired because the journey date has passed.", type: "swap_expired", requestId: r._id, actionUrl: "/seat-swap" }));
  await Promise.all([...notifications, ...pending.map(p => createNotification(io, { userId: p.requester, title: "SeatSwap request expired", message: "A request you proposed on has expired.", type: "swap_expired", requestId: p.request, actionUrl: "/seat-swap" }))]);
};
