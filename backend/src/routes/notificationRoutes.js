const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { authenticateToken } = require('../middleware/authMiddleware');

router.get('/', authenticateToken, notificationController.getUserNotifications);
router.put('/:id/read', authenticateToken, notificationController.markNotificationRead);

module.exports = router;
