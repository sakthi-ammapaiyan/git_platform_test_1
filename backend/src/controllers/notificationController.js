const { notificationsDB } = require('../services/firestoreService');

exports.getUserNotifications = async (req, res) => {
  try {
    const userId = req.user.userId;
    const list = await notificationsDB.getAll({ recipientId: userId });
    return res.status(200).json({ success: true, count: list.length, data: list });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await notificationsDB.update(id, { read: true });
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
