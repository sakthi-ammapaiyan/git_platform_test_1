const express = require('express');
const router = express.Router();
const workerController = require('../controllers/workerController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

router.get('/profile', authenticateToken, authorizeRoles('worker'), workerController.getWorkerProfile);
router.get('/profile/:id', workerController.getWorkerProfile);
router.put('/profile', authenticateToken, authorizeRoles('worker'), workerController.updateWorkerProfile);
router.get('/requests', authenticateToken, authorizeRoles('worker'), workerController.getBookingRequests);
router.get('/active-jobs', authenticateToken, authorizeRoles('worker'), workerController.getActiveJobs);
router.get('/completed-jobs', authenticateToken, authorizeRoles('worker'), workerController.getCompletedJobs);
router.get('/earnings', authenticateToken, authorizeRoles('worker'), workerController.getEarnings);
router.get('/ratings', authenticateToken, authorizeRoles('worker'), workerController.getWorkerRatings);

module.exports = router;
