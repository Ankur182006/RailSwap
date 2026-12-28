
import mongoose from "mongoose";

import ExchangeRequest from "../models/ExchangeRequest.js";
import SwapProposal from "../models/SwapProposal.js";
import ChatMessage from "../models/ChatMessage.js";
import { createNotification } from "../services/notificationService.js";

const isMember = (document, userId, fields) => {
  if (!document || !userId) return false;

  return fields.some(
    (field) =>
      document[field] &&
      String(document[field]) === String(userId)
  );
};

// Find the conversation and verify that the logged-in user belongs to it.
const getConversation = async (req) => {
  const userId = req.user?._id;

  if (!userId) {
    return { unauthorized: true };
  }

  // SeatSwap conversation
  if (req.params.proposalId) {
    const proposalId = req.params.proposalId;

    if (!mongoose.isValidObjectId(proposalId)) {
      return { error: "Invalid SeatSwap proposal ID." };
    }

    const proposal = await SwapProposal.findById(proposalId);

    if (!proposal) {
      return { error: "SeatSwap conversation not found." };
    }

    if (
      !isMember(proposal, userId, [
        "requester",
        "requestOwner",
      ])
    ) {
      return { forbidden: true };
    }

    if (!["accepted", "completed"].includes(proposal.status)) {
      return { locked: true };
    }

    return { proposal };
  }

  // Legacy ExchangeRequest conversation
  const requestId = req.params.requestId;

  if (!mongoose.isValidObjectId(requestId)) {
    return { error: "Invalid conversation ID." };
  }

  const request = await ExchangeRequest.findById(requestId);

  if (!request) {
    return { error: "Conversation not found." };
  }

  if (
    !isMember(request, userId, [
      "requester",
      "receiver",
    ])
  ) {
    return { forbidden: true };
  }

  if (request.status !== "accepted") {
    return { locked: true };
  }

  return { request };
};

const guardConversation = (conversation, res) => {
  if (conversation.unauthorized) {
    res.status(401).json({
      success: false,
      message: "Please login to continue.",
    });
    return true;
  }

  if (conversation.error) {
    res.status(404).json({
      success: false,
      message: conversation.error,
    });
    return true;
  }

  if (conversation.forbidden) {
    res.status(403).json({
      success: false,
      message: "You are not a member of this conversation.",
    });
    return true;
  }

  if (conversation.locked) {
    res.status(403).json({
      success: false,
      message: "Chat is available after swap acceptance.",
    });
    return true;
  }

  return false;
};

// GET conversation messages
export const getChatMessages = async (req, res) => {
  try {
    const conversation = await getConversation(req);

    if (guardConversation(conversation, res)) {
      return;
    }

    const filter = conversation.proposal
      ? {
        swapProposal: conversation.proposal._id,
      }
      : {
        request: conversation.request._id,
      };

    const messages = await ChatMessage.find(filter)
      .populate("sender", "name")
      .sort({ createdAt: 1 })
      .limit(500)
      .lean();

    return res.status(200).json({
      success: true,
      messages,
    });
  } catch (error) {
    console.error("Get chat messages:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load messages.",
    });
  }
};

// POST a new message
export const sendChatMessage = async (req, res) => {
  try {
    const messageText = String(req.body?.text || "").trim();

    if (!messageText) {
      return res.status(400).json({
        success: false,
        message: "Please enter a message.",
      });
    }

    if (messageText.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Message cannot exceed 2000 characters.",
      });
    }

    const conversation = await getConversation(req);

    if (guardConversation(conversation, res)) {
      return;
    }

    const isSeatSwap = Boolean(conversation.proposal);
    const document = isSeatSwap
      ? conversation.proposal
      : conversation.request;

    // Save the message in MongoDB.
    const messageData = {
      sender: req.user._id,
      text: messageText,
    };

    if (isSeatSwap) {
      messageData.swapProposal = document._id;
    } else {
      messageData.request = document._id;
    }

    const savedMessage = await ChatMessage.create(messageData);

    const populatedMessage = await ChatMessage.findById(
      savedMessage._id
    ).populate("sender", "name");

    const messagePayload = {
      _id: populatedMessage._id,
      request: populatedMessage.request,
      swapProposal: populatedMessage.swapProposal,
      sender: populatedMessage.sender,
      text: populatedMessage.text,
      createdAt: populatedMessage.createdAt,
    };

    // Emit the message to the correct Socket.IO room.
    const io = req.app.get("io");

    const room = isSeatSwap
      ? `chat:seatswap:${document._id}`
      : `chat:${document._id}`;

    if (io) {
      io.to(room).emit("chat:new-message", messagePayload);
    }

    // Identify the other passenger.
    const otherUserId = isSeatSwap
      ? (
        String(document.requester) === String(req.user._id)
          ? document.requestOwner
          : document.requester
      )
      : (
        String(document.requester) === String(req.user._id)
          ? document.receiver
          : document.requester
      );

    // Notifications are best-effort.
    // A notification failure must not undo a successfully saved message.
    try {
      if (otherUserId) {
        await createNotification(io, {
          userId: otherUserId,
          title: "New chat message",
          message: `${req.user.name || "Passenger"} sent you a message.`,
          type: "system",
          requestId: isSeatSwap ? null : document._id,
          actionUrl: isSeatSwap
            ? `/chat/seatswap/${document._id}`
            : `/chat/${document._id}`,
        });
      }
    } catch (notificationError) {
      console.error(
        "Chat notification failed. Message was saved:",
        notificationError
      );
    }

    return res.status(201).json({
      success: true,
      message: messagePayload,
    });
  } catch (error) {
    console.error("Send chat message:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to send message.",
    });
  }
};
