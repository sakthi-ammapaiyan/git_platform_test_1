const { usersDB, workersDB, bookingsDB, emergencyBookingsDB, paymentsDB, servicesDB } = require('../services/firestoreService');

exports.getDashboardStats = async (req, res) => {
  try {
    const users = await usersDB.getAll();
    const workers = await workersDB.getAll();
    const bookings = await bookingsDB.getAll();
    const emergencies = await emergencyBookingsDB.getAll();
    const payments = await paymentsDB.getAll();

    const totalRevenue = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const activeJobs = bookings.filter(b => b.status === 'ACCEPTED' || b.status === 'IN_PROGRESS').length;
    const completedJobs = bookings.filter(b => b.status === 'COMPLETED' || b.status === 'FINISHED').length;

    return res.status(200).json({
      success: true,
      stats: {
        totalUsers: users.length,
        totalWorkers: workers.length,
        totalBookings: bookings.length,
        totalEmergencyBookings: emergencies.length,
        activeJobs,
        completedJobs,
        totalRevenue,
        platformStatus: 'OPERATIONAL'
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getCustomers = async (req, res) => {
  try {
    const users = await usersDB.getAll({ role: 'customer' });
    const cleanUsers = users.map(u => { const { password, ...rest } = u; return rest; });
    return res.status(200).json({ success: true, count: cleanUsers.length, data: cleanUsers });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getWorkers = async (req, res) => {
  try {
    const workers = await workersDB.getAll();
    return res.status(200).json({ success: true, count: workers.length, data: workers });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.manageWorkerStatus = async (req, res) => {
  try {
    const { workerId } = req.params;
    const { status } = req.body;
    const updated = await workersDB.update(workerId, { status });
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getAllBookingsAdmin = async (req, res) => {
  try {
    const bookings = await bookingsDB.getAll();
    return res.status(200).json({ success: true, count: bookings.length, data: bookings });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
