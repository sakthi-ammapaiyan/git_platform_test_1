const { workersDB, bookingsDB, paymentsDB, reviewsDB, emergencyBookingsDB, usersDB } = require('../services/firestoreService');

exports.getWorkerProfile = async (req, res) => {
  try {
    const workerId = req.params.id || req.user?.userId;
    const worker = (await workersDB.getById(workerId)) || (await usersDB.getById(workerId));
    if (!worker) return res.status(404).json({ success: false, message: 'Worker profile not found.' });
    return res.status(200).json({ success: true, data: worker });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateWorkerProfile = async (req, res) => {
  try {
    const workerId = req.user?.userId;
    const updated = (await workersDB.update(workerId, req.body)) || (await usersDB.update(workerId, req.body));
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getBookingRequests = async (req, res) => {
  try {
    const workerId = req.user?.userId;
    const workerName = req.user?.name;
    const userProfile = (await usersDB.getById(workerId)) || (await workersDB.getById(workerId)) || {};
    const workerSkills = userProfile.skills || req.user?.skills || [];
    const workerProfession = userProfile.profession || '';

    const allBookings = await bookingsDB.getAll();
    const emergencyBookings = await emergencyBookingsDB.getAll();

    // Normal pending requests specifically for THIS worker or matching worker skills
    const normalRequests = allBookings.filter(b => {
      const isPending = (b.status === 'PENDING' || b.status === 'NEW');
      if (!isPending) return false;

      // 1. Direct match by workerId or workerName
      if (b.workerId === workerId || (b.workerName && b.workerName.toLowerCase() === workerName?.toLowerCase())) {
        return true;
      }

      // 2. Default fallback for demo worker 'w1' if logged in as default worker
      if ((workerId === 'w1' || workerName === 'Robert Miller') && (b.workerId === 'w1' || !b.workerId)) {
        return true;
      }

      // 3. Match by serviceType skill if request has no specific workerId
      if (!b.workerId) {
        const matchesSkill = workerSkills.some(s => s.toLowerCase() === b.serviceType?.toLowerCase()) ||
                             (workerProfession && workerProfession.toLowerCase() === b.serviceType?.toLowerCase());
        return matchesSkill;
      }

      return false;
    });

    // Emergency pending/dispatched requests specifically for THIS worker
    const emergencyRequests = emergencyBookings
      .filter(e => {
        const isDispatched = (e.status === 'DISPATCHED' || e.status === 'PENDING');
        if (!isDispatched) return false;

        if (e.assignedWorkerId === workerId || (e.assignedWorkerName && e.assignedWorkerName.toLowerCase() === workerName?.toLowerCase())) {
          return true;
        }

        if ((workerId === 'w1' || workerName === 'Robert Miller') && (e.assignedWorkerId === 'w1' || !e.assignedWorkerId)) {
          return true;
        }

        const matchesSkill = workerSkills.some(s => s.toLowerCase() === e.serviceType?.toLowerCase()) ||
                             (workerProfession && workerProfession.toLowerCase() === e.serviceType?.toLowerCase());
        return matchesSkill;
      })
      .map(e => ({
        bookingId: e.emergencyId || e.id,
        id: e.emergencyId || e.id,
        serviceType: `🚨 [EMERGENCY] ${e.serviceType}`,
        customerName: e.customerName,
        customerMobile: e.customerMobile,
        location: e.location,
        date: new Date().toISOString().split('T')[0],
        time: 'IMMEDIATE',
        description: e.description,
        amount: 800,
        status: 'PENDING',
        isEmergency: true
      }));

    return res.status(200).json({ success: true, data: [...emergencyRequests, ...normalRequests] });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getActiveJobs = async (req, res) => {
  try {
    const workerId = req.user?.userId;
    const workerName = req.user?.name;
    const allBookings = await bookingsDB.getAll();
    const emergencyBookings = await emergencyBookingsDB.getAll();

    const activeNormal = allBookings.filter(b => 
      (b.workerId === workerId || b.workerName === workerName || (workerId === 'w1' && b.workerId === 'w1')) && 
      (b.status === 'ACCEPTED' || b.status === 'IN_PROGRESS')
    );
    const activeEmergency = emergencyBookings.filter(e => 
      (e.assignedWorkerId === workerId || e.assignedWorkerName === workerName || (workerId === 'w1' && e.assignedWorkerId === 'w1')) && 
      (e.status === 'ACCEPTED' || e.status === 'IN_PROGRESS')
    );

    return res.status(200).json({ success: true, data: [...activeNormal, ...activeEmergency] });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getCompletedJobs = async (req, res) => {
  try {
    const workerId = req.user?.userId;
    const workerName = req.user?.name;
    const allBookings = await bookingsDB.getAll();
    const emergencyBookings = await emergencyBookingsDB.getAll();

    const completedNormal = allBookings.filter(b => 
      (b.workerId === workerId || b.workerName === workerName || (workerId === 'w1' && b.workerId === 'w1')) && 
      (b.status === 'COMPLETED' || b.status === 'FINISHED')
    );
    const completedEmergency = emergencyBookings.filter(e => 
      (e.assignedWorkerId === workerId || e.assignedWorkerName === workerName || (workerId === 'w1' && e.assignedWorkerId === 'w1')) && 
      (e.status === 'COMPLETED' || e.status === 'FINISHED')
    );

    return res.status(200).json({ success: true, data: [...completedNormal, ...completedEmergency] });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getEarnings = async (req, res) => {
  try {
    const workerName = req.user?.name || '';
    const workerId = req.user?.userId || '';
    const payments = await paymentsDB.getAll();
    const myPayments = payments.filter(p => p.workerId === workerId || p.workerName === workerName || (workerId === 'w1' && p.workerName === 'Robert Miller'));
    const totalEarnings = myPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    return res.status(200).json({ success: true, totalEarnings: totalEarnings || (workerId === 'w1' ? 3450 : 0), history: myPayments });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getWorkerRatings = async (req, res) => {
  try {
    const workerName = req.user?.name || '';
    const workerId = req.user?.userId || '';
    const reviews = await reviewsDB.getAll();
    const myReviews = reviews.filter(r => r.workerId === workerId || r.workerName === workerName || (workerId === 'w1' && r.workerName === 'Robert Miller'));
    const count = myReviews.length;
    const avg = count > 0 ? Number((myReviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / count).toFixed(1)) : 4.8;
    return res.status(200).json({ success: true, averageRating: avg, totalReviews: count || (workerId === 'w1' ? 14 : 0), reviews: myReviews });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
