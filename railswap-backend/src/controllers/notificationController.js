import Notification from "../models/Notification.js";

export const getNotifications = async (req, res) => {
  try {
    const userId = req.user._id;
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ user: userId }).sort({ createdAt: -1 }).limit(30).lean(),
      Notification.countDocuments({ user: userId, isRead: false }),
    ]);
    return res.json({ success: true, notifications, unreadCount });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Unable to load notifications." });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id }, { $set: { isRead: true } }, { new: true }
    );
    if (!notification) return res.status(404).json({ success: false, message: "Notification not found." });
    return res.json({ success: true, notification });
  } catch (error) {
    return res.status(400).json({ success: false, message: "Invalid notification ID." });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    await Notification.updateMany({ user: req.user._id, isRead: false }, { $set: { isRead: true } });
    return res.json({ success: true, message: "All notifications marked as read." });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Unable to update notifications." });
  }
};


// Permanently remove all notifications belonging to the authenticated user.
export const deleteAllNotifications = async (req, res) => {
  try {
    const result = await Notification.deleteMany({ user: req.user._id });
    return res.json({
      success: true,
      message: "All notifications permanently deleted.",
      deletedCount: result.deletedCount || 0,
    });
  } catch (error) {
    console.error("Delete all notifications:", error);
    return res.status(500).json({ success: false, message: "Unable to clear notifications." });
  }
};
