const { usersDB, workersDB, bookingsDB, reviewsDB } = require('../services/firestoreService');

exports.getProfile = async (req, res) => {
  try {
    const user = await usersDB.getById(req.user.userId);
    if (!user) return res.status(404).json({ success: false, message: 'Customer profile not found.' });
    delete user.password;
    return res.status(200).json({ success: true, data: user });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const updated = await usersDB.update(req.user.userId, req.body);
    delete updated.password;
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.searchServices = async (req, res) => {
  try {
    const { skill, location } = req.query;
    let workers = await workersDB.getAll();

    if (skill) {
      workers = workers.filter(w => (w.skills || []).some(s => s.toLowerCase().includes(skill.toLowerCase())) || (w.profession && w.profession.toLowerCase().includes(skill.toLowerCase())));
    }
    if (location) {
      workers = workers.filter(w => w.location && w.location.toLowerCase().includes(location.toLowerCase()));
    }

    return res.status(200).json({ success: true, count: workers.length, data: workers });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getWorkerRecommendations = async (req, res) => {
  try {
    const { serviceType } = req.query;
    let workers = await workersDB.getAll();

    if (serviceType) {
      workers = workers.filter(w => (w.skills || []).includes(serviceType) || w.profession === serviceType);
    }

    // Sort by highest rating
    workers.sort((a, b) => (b.rating || 0) - (a.rating || 0));

    return res.status(200).json({ success: true, data: workers.slice(0, 5) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getBookingHistory = async (req, res) => {
  try {
    const customerId = req.user.userId;
    const bookings = await bookingsDB.getAll({ customerId });
    return res.status(200).json({ success: true, data: bookings });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
