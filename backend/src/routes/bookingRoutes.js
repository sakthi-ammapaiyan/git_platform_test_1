const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

router.post('/', authenticateToken, authorizeRoles('customer'), bookingController.createBooking);
router.get('/', authenticateToken, bookingController.getAllBookings);
router.get('/:id', authenticateToken, bookingController.getBookingById);
router.put('/:id/accept', authenticateToken, authorizeRoles('worker', 'admin'), bookingController.acceptBooking);
router.put('/:id/reject', authenticateToken, authorizeRoles('worker', 'admin'), bookingController.rejectBooking);
router.put('/:id/complete', authenticateToken, authorizeRoles('worker', 'admin'), bookingController.markCompleted);
router.post('/:id/pay', authenticateToken, bookingController.payBooking);

// Real-time Live Tracking & XGBoost Inference Routes
router.post('/:id/live-location', authenticateToken, bookingController.updateLiveLocation);
router.get('/:id/live-location', authenticateToken, bookingController.getLiveLocation);
router.post('/:id/xgboost-eta', authenticateToken, bookingController.getXGBoostPrediction);

module.exports = router;
