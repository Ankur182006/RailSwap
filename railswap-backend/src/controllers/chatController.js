import mongoose from "mongoose";
import ExchangeRequest from "../models/ExchangeRequest.js";
import SwapProposal from "../models/SwapProposal.js";
import ChatMessage from "../models/ChatMessage.js";
import { createNotification } from "../services/notificationService.js";
const isMember = (doc, uid, fields) => doc && fields.some(f => String(doc[f]) === String(uid));
const getConversation = async (req) => {
  if (req.params.proposalId) {
    if (!mongoose.isValidObjectId(req.params.proposalId)) return { error: "Invalid proposal ID." };
    const proposal = await SwapProposal.findById(req.params.proposalId);
    if (!isMember(proposal, req.user._id, ["requester", "requestOwner"])) return { forbidden: true };
    if (!["accepted", "completed"].includes(proposal.status)) return { locked: true };
    return { proposal };
  }
  if (!mongoose.isValidObjectId(req.params.requestId)) return { error: "Invalid request ID." };
  const request = await ExchangeRequest.findById(req.params.requestId);
  if (!isMember(request, req.user._id, ["requester", "receiver"])) return { forbidden: true };
  if (request.status !== "accepted") return { locked: true };
  return { request };
};
const guard = (c,res) => { if (c.error) {res.status(400).json({success:false,message:c.error});return true;} if(c.forbidden){res.status(403).json({success:false,message:"You are not part of this conversation."});return true;} if(c.locked){res.status(403).json({success:false,message:"Chat opens after proposal acceptance."});return true;} return false; };
export const getChatMessages = async (req,res) => { try { const c=await getConversation(req); if(guard(c,res))return; const filter=c.proposal?{swapProposal:c.proposal._id}:{request:c.request._id}; const messages=await ChatMessage.find(filter).populate("sender","name").sort({createdAt:1}).limit(500).lean(); return res.json({success:true,messages}); } catch(e){console.error("Get chat messages:",e);return res.status(500).json({success:false,message:"Unable to load chat."});} };
export const sendChatMessage = async (req,res) => { try { const text=String(req.body.text||"").trim(); if(!text||text.length>2000)return res.status(400).json({success:false,message:"Message must contain 1–2000 characters."}); const c=await getConversation(req); if(guard(c,res))return; const isProposal=!!c.proposal; const doc=isProposal?c.proposal:c.request; const message=await ChatMessage.create({...(isProposal?{swapProposal:doc._id}:{request:doc._id}),sender:req.user._id,text}); const populated=await message.populate("sender","name"); const payload={_id:populated._id,request:populated.request,swapProposal:populated.swapProposal,sender:populated.sender,text:populated.text,createdAt:populated.createdAt}; const io=req.app.get("io"); const room=isProposal?`chat:seatswap:${doc._id}`:`chat:${doc._id}`; io?.to(room).emit("chat:new-message",payload); const other=isProposal?(String(doc.requester)===String(req.user._id)?doc.requestOwner:doc.requester):(String(doc.requester)===String(req.user._id)?doc.receiver:doc.requester); await createNotification(io,{userId:other,title:"New chat message",message:`${req.user.name||"Passenger"} sent you a message.`,type:"system",requestId:doc._id,actionUrl:isProposal?`/chat/seatswap/${doc._id}`:`/chat/${doc._id}`}); return res.status(201).json({success:true,message:payload}); }catch(e){console.error("Send chat message:",e);return res.status(500).json({success:false,message:"Unable to send message."});} };
