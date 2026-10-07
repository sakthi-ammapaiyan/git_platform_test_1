const { bookingsDB, workersDB, notificationsDB, emergencyBookingsDB, paymentsDB } = require('../services/firestoreService');
const xgboostService = require('../services/xgboostService');

// In-memory live location tracker cache indexed by bookingId
const liveLocations = new Map();

exports.createBooking = async (req, res) => {
  try {
    const { workerId, workerName, serviceType, description, date, time, location, amount } = req.body;
    const customerId = req.user.userId;
    const customerName = req.user.name;
    const customerMobile = req.user.mobile;

    if (!serviceType || !location) {
      return res.status(400).json({ success: false, message: 'Service type and location are required.' });
    }

    let assignedWorkerId = workerId || '';
    let assignedWorkerName = workerName || '';

    // If customer selected service but no specific worker, match available worker by service skill
    if (!assignedWorkerId) {
      const availableWorkers = await workersDB.getAll();
      const match = availableWorkers.find(w => (w.skills || []).includes(serviceType) || w.profession === serviceType);
      if (match) {
        assignedWorkerId = match.id;
        assignedWorkerName = match.name;
      }
    }

    const bookingId = `bk_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    const bookingData = {
      bookingId,
      customerId,
      customerName,
      customerMobile,
      workerId: assignedWorkerId,
      workerName: assignedWorkerName,
      serviceType,
      description: description || '',
      date: date || new Date().toISOString().split('T')[0],
      time: time || '09:00 AM',
      location,
      amount: Number(amount || 400),
      status: 'PENDING',
      paymentStatus: 'UNPAID',
      ratingStatus: 'NOT_PROVIDED'
    };

    const newBooking = await bookingsDB.create(bookingData, bookingId);

    // Create notification for assigned worker
    if (assignedWorkerId) {
      await notificationsDB.create({
        recipientId: assignedWorkerId,
        title: 'New Service Request',
        message: `New request from ${customerName} for ${serviceType} at ${location}`,
        read: false
      });
    }

    return res.status(201).json({ success: true, data: newBooking });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getAllBookings = async (req, res) => {
  try {
    const bookings = await bookingsDB.getAll();
    return res.status(200).json({ success: true, count: bookings.length, data: bookings });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getBookingById = async (req, res) => {
  try {
    const booking = await bookingsDB.getById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });
    return res.status(200).json({ success: true, data: booking });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.acceptBooking = async (req, res) => {
  try {
    const bookingId = req.params.id;
    let updated;

    if (bookingId.startsWith('emg_')) {
      updated = await emergencyBookingsDB.update(bookingId, {
        status: 'ACCEPTED',
        acceptedAt: new Date().toISOString(),
        assignedWorkerId: req.user?.userId || 'w1',
        assignedWorkerName: req.user?.name || 'Worker'
      });
    } else {
      updated = await bookingsDB.update(bookingId, {
        status: 'ACCEPTED',
        acceptedAt: new Date().toISOString(),
        workerId: req.user?.userId || 'w1',
        workerName: req.user?.name || 'Worker'
      });
    }

    if (!updated) return res.status(404).json({ success: false, message: 'Booking not found.' });

    // Notify customer
    await notificationsDB.create({
      recipientId: updated.customerId,
      title: 'Booking Accepted',
      message: `Worker ${req.user?.name || 'Worker'} has accepted your request.`,
      read: false
    });

    return res.status(200).json({ success: true, message: 'Booking accepted successfully.', data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.rejectBooking = async (req, res) => {
  try {
    const bookingId = req.params.id;
    let updated;

    if (bookingId.startsWith('emg_')) {
      updated = await emergencyBookingsDB.update(bookingId, {
        status: 'REJECTED',
        rejectedAt: new Date().toISOString()
      });
    } else {
      updated = await bookingsDB.update(bookingId, {
        status: 'REJECTED',
        rejectedAt: new Date().toISOString()
      });
    }

    if (!updated) return res.status(404).json({ success: false, message: 'Booking not found.' });

    return res.status(200).json({ success: true, message: 'Booking rejected.', data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.markCompleted = async (req, res) => {
  try {
    const bookingId = req.params.id;
    const updated = await bookingsDB.update(bookingId, {
      status: 'COMPLETED',
      completedAt: new Date().toISOString()
    });

    if (!updated) return res.status(404).json({ success: false, message: 'Booking not found.' });

    // Notify customer to make payment
    await notificationsDB.create({
      recipientId: updated.customerId,
      title: 'Job Completed',
      message: `Your job for ${updated.serviceType} is marked completed. Please complete payment.`,
      read: false
    });

    return res.status(200).json({ success: true, message: 'Booking marked as completed.', data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.payBooking = async (req, res) => {
  try {
    const bookingId = req.params.id;
    const { refNumber = '369639448', paymentMethod = 'UPI_QR' } = req.body;

    let updated;
    if (bookingId.startsWith('emg_')) {
      updated = await emergencyBookingsDB.update(bookingId, {
        paymentStatus: 'PAID',
        paymentRef: refNumber,
        paidAt: new Date().toISOString()
      });
    } else {
      updated = await bookingsDB.update(bookingId, {
        paymentStatus: 'PAID',
        paymentRef: refNumber,
        paidAt: new Date().toISOString()
      });
    }

    if (!updated) return res.status(404).json({ success: false, message: 'Booking not found.' });

    // Store payment record in paymentsDB (Firestore payments collection)
    await paymentsDB.create({
      bookingId,
      customerId: req.user?.userId || updated.customerId,
      customerName: updated.customerName,
      workerId: updated.workerId || updated.assignedWorkerId,
      workerName: updated.workerName || updated.assignedWorkerName,
      amount: updated.amount || 400,
      refNumber: refNumber || '369639448',
      paymentMethod,
      status: 'SUCCESS',
      createdAt: new Date().toISOString()
    });

    return res.status(200).json({
      success: true,
      message: 'Payment processed successfully.',
      data: updated,
      refNumber: refNumber || '369639448'
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Real-time Live Location Sync Endpoint
 * Accepts live lat/lng updates from either Worker or Customer for an ACCEPTED booking
 */
exports.updateLiveLocation = async (req, res) => {
  try {
    const bookingId = req.params.id;
    const { lat, lng, heading, speed, role } = req.body;

    if (!lat || !lng) {
      return res.status(400).json({ success: false, message: 'Latitude and longitude are required.' });
    }

    const currentLocState = liveLocations.get(bookingId) || {
      bookingId,
      worker: { lat: 19.1197, lng: 72.8464, lastUpdated: new Date().toISOString() },
      customer: { lat: 19.0760, lng: 72.8777, lastUpdated: new Date().toISOString() },
      lastUpdated: new Date().toISOString()
    };

    const senderRole = role || (req.user?.role === 'worker' ? 'worker' : 'customer');
    currentLocState[senderRole] = {
      lat: Number(lat),
      lng: Number(lng),
      heading: heading || 0,
      speed: speed || 0,
      lastUpdated: new Date().toISOString()
    };
    currentLocState.lastUpdated = new Date().toISOString();

    liveLocations.set(bookingId, currentLocState);

    // Also persist coordinates to Firestore booking record
    await bookingsDB.update(bookingId, {
      [`${senderRole}Coordinates`]: { lat: Number(lat), lng: Number(lng), updated: new Date().toISOString() }
    }).catch(() => {});

    return res.status(200).json({
      success: true,
      message: `Live location updated for ${senderRole}`,
      data: currentLocState
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Retrieve Live Coordinates & XGBoost ETA Prediction for Booking
 */
exports.getLiveLocation = async (req, res) => {
  try {
    const bookingId = req.params.id;
    const locData = liveLocations.get(bookingId) || {
      bookingId,
      worker: { lat: 19.1197, lng: 72.8464, lastUpdated: new Date().toISOString() },
      customer: { lat: 19.0760, lng: 72.8777, lastUpdated: new Date().toISOString() },
      lastUpdated: new Date().toISOString()
    };

    // Calculate straight-line distance in km between worker and customer
    const R = 6371; // Earth radius in km
    const dLat = (locData.customer.lat - locData.worker.lat) * Math.PI / 180;
    const dLng = (locData.customer.lng - locData.worker.lng) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(locData.worker.lat * Math.PI / 180) * Math.cos(locData.customer.lat * Math.PI / 180) *
              Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distanceKm = Number((R * c).toFixed(2)) || 2.5;

    // Run XGBoost ML Model for predictive ETA
    const xgbPrediction = xgboostService.predictETA({
      distance_km: distanceKm,
      worker_rating: 4.9,
      completed_jobs: 120,
      time_of_day_hour: new Date().getHours(),
      urgency_level: bookingId.startsWith('emg_') ? 'HIGH' : 'NORMAL'
    });

    return res.status(200).json({
      success: true,
      data: {
        ...locData,
        distanceKm,
        xgboostPrediction: xgbPrediction
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Direct XGBoost Predictive Inference Endpoint
 */
exports.getXGBoostPrediction = async (req, res) => {
  try {
    const { distance_km = 3.0, worker_rating = 4.8, completed_jobs = 80, urgency_level = 'NORMAL' } = req.body;
    const prediction = xgboostService.predictETA({
      distance_km: Number(distance_km),
      worker_rating: Number(worker_rating),
      completed_jobs: Number(completed_jobs),
      time_of_day_hour: new Date().getHours(),
      urgency_level
    });

    return res.status(200).json({
      success: true,
      model: 'XGBoost-v2-Gradient-Boosting-Regressor',
      prediction
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
