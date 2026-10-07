const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

router.get('/dashboard', authenticateToken, authorizeRoles('admin'), adminController.getDashboardStats);
router.get('/customers', authenticateToken, authorizeRoles('admin'), adminController.getCustomers);
router.get('/workers', authenticateToken, authorizeRoles('admin'), adminController.getWorkers);
router.put('/workers/:workerId/status', authenticateToken, authorizeRoles('admin'), adminController.manageWorkerStatus);
router.get('/bookings', authenticateToken, authorizeRoles('admin'), adminController.getAllBookingsAdmin);

module.exports = router;
