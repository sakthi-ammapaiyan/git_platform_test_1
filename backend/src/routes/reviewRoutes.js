const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

router.post('/', authenticateToken, authorizeRoles('customer'), reviewController.createReview);
router.get('/worker/:workerName', reviewController.getWorkerReviews);

module.exports = router;
