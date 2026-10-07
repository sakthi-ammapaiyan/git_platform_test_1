const { emergencyBookingsDB, workersDB, notificationsDB } = require('../services/firestoreService');

exports.createEmergencyBooking = async (req, res) => {
  try {
    const { serviceType, description, location, date, time, distanceKm, urgencyLevel = 'HIGH' } = req.body;
    const customerId = req.user.userId;
    const customerName = req.user.name;
    const customerMobile = req.user.mobile;

    if (!serviceType || !location) {
      return res.status(400).json({ success: false, message: 'Service type and location are required for emergency booking.' });
    }

    const emergencyId = `emg_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    // Find active workers matching skill
    const availableWorkers = await workersDB.getAll();
    const matchingWorker = availableWorkers.find(w => (w.skills || []).includes(serviceType) || w.profession === serviceType) || availableWorkers[0];

    const emergencyData = {
      emergencyId,
      customerId,
      customerName,
      customerMobile,
      serviceType,
      date: date || new Date().toISOString().split('T')[0],
      time: time || 'Immediate (15-30 mins)',
      location,
      distanceKm: distanceKm || '2.5 km',
      description: description || 'Emergency urgent dispatch note',
      urgencyLevel,
      amount: 800,
      status: 'DISPATCHED',
      assignedWorkerId: matchingWorker ? matchingWorker.id : '',
      assignedWorkerName: matchingWorker ? matchingWorker.name : '',
      createdAt: new Date().toISOString()
    };

    const created = await emergencyBookingsDB.create(emergencyData, emergencyId);

    // Notify worker immediately
    if (matchingWorker) {
      await notificationsDB.create({
        recipientId: matchingWorker.id,
        title: '🚨 URGENT EMERGENCY DISPATCH',
        message: `High urgency emergency booking in ${location} for ${serviceType}. Respond immediately!`,
        read: false
      });
    }

    return res.status(201).json({ success: true, message: 'Emergency dispatch initialized.', data: created });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getAllEmergencyBookings = async (req, res) => {
  try {
    const list = await emergencyBookingsDB.getAll();
    return res.status(200).json({ success: true, count: list.length, data: list });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateEmergencyStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const updated = await emergencyBookingsDB.update(req.params.id, { status });
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
