const express = require('express');
const router = express.Router();
const emergencyBookingController = require('../controllers/emergencyBookingController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

router.post('/', authenticateToken, authorizeRoles('customer'), emergencyBookingController.createEmergencyBooking);
router.get('/', authenticateToken, authorizeRoles('admin', 'worker'), emergencyBookingController.getAllEmergencyBookings);
router.put('/:id/status', authenticateToken, authorizeRoles('admin', 'worker'), emergencyBookingController.updateEmergencyStatus);

module.exports = router;
