import mongoose from "mongoose";
import Journey from "../models/Journey.js";
import { createNotification } from "../services/notificationService.js";
export const listPendingPnrReviews = async (_req,res) => {
  try { const journeys=await Journey.find({pnrReviewStatus:"pending"}).select("pnr passengerName trainNumber trainName journeyDate fromStation toStation seatClass coach seatNumber bookingStatus pnrReviewStatus createdAt").populate("user","name email").sort({createdAt:1}).lean(); return res.json({success:true,journeys}); }
  catch(e){console.error(e);return res.status(500).json({success:false,message:"Unable to load pending PNR reviews."});}
};
export const reviewPnr = async (req,res) => {
  try {
    const { decision, note="" }=req.body;
    if(!mongoose.isValidObjectId(req.params.journeyId)) return res.status(400).json({success:false,message:"Invalid journey ID."});
    if(!["approve","reject"].includes(decision) || typeof note!=="string" || note.length>500) return res.status(400).json({success:false,message:"Invalid review decision or note."});
    const journey=await Journey.findOne({_id:req.params.journeyId,pnrReviewStatus:"pending"});
    if(!journey) return res.status(404).json({success:false,message:"Pending PNR review not found."});
    journey.pnrReviewStatus=decision==="approve"?"approved":"rejected"; journey.pnrVerified=decision==="approve"; journey.pnrVerifiedAt=decision==="approve"?new Date():null; journey.pnrReviewedBy=req.user._id; journey.pnrReviewedAt=new Date(); journey.pnrReviewNote=note.trim(); journey.bookingStatus=decision==="approve"?"confirmed":"unverified"; await journey.save();
    await createNotification(req.app.get("io"),{userId:journey.user,title:decision==="approve"?"Journey PNR approved":"Journey PNR review rejected",message:decision==="approve"?"Your journey was approved by RailSwap admin.":`Your PNR review was rejected. ${note.trim()}`.trim(),type:"system",requestId:journey._id,actionUrl:"/my-journeys"});
    return res.json({success:true,message:decision==="approve"?"PNR approved.":"PNR rejected.",journey:{_id:journey._id,pnrReviewStatus:journey.pnrReviewStatus,pnrVerified:journey.pnrVerified}});
  } catch(e){console.error(e);return res.status(500).json({success:false,message:"Unable to review PNR."});}
};
