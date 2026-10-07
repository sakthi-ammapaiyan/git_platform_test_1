const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customerController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

router.get('/profile', authenticateToken, authorizeRoles('customer'), customerController.getProfile);
router.put('/profile', authenticateToken, authorizeRoles('customer'), customerController.updateProfile);
router.get('/search-services', customerController.searchServices);
router.get('/recommendations', customerController.getWorkerRecommendations);
router.get('/bookings', authenticateToken, authorizeRoles('customer'), customerController.getBookingHistory);

module.exports = router;
