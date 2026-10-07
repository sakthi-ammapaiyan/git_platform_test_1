const { reviewsDB, bookingsDB, workersDB } = require('../services/firestoreService');

exports.createReview = async (req, res) => {
  try {
    const { bookingId, workerId, workerName, rating, feedback } = req.body;
    const customerId = req.user.userId;
    const customerName = req.user.name;

    if (!workerName || !rating) {
      return res.status(400).json({ success: false, message: 'Worker name and rating score are required.' });
    }

    const reviewId = `rev_${Date.now()}`;
    const newReview = await reviewsDB.create({
      reviewId,
      bookingId: bookingId || '',
      customerId,
      customerName,
      workerId: workerId || '',
      workerName,
      rating: Number(rating),
      feedback: feedback || '',
      createdAt: new Date().toISOString()
    }, reviewId);

    if (bookingId) {
      await bookingsDB.update(bookingId, {
        ratingStatus: 'PROVIDED',
        rating: Number(rating),
        feedback: feedback || ''
      });
    }

    return res.status(201).json({ success: true, data: newReview });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getWorkerReviews = async (req, res) => {
  try {
    const { workerName } = req.params;
    const reviews = await reviewsDB.getAll({ workerName });
    return res.status(200).json({ success: true, count: reviews.length, data: reviews });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
