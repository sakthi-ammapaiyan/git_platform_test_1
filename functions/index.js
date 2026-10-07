const functions = require("firebase-functions");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();

/**
 * Trigger: On new booking created in Firestore
 * Action: Auto-assign timestamp, log audit, and notify worker
 */
exports.onBookingCreated = functions.firestore
  .document("bookings/{bookingId}")
  .onCreate(async (snap, context) => {
    const booking = snap.data();
    const bookingId = context.params.bookingId;

    console.log(`[Cloud Function] New booking created: ${bookingId} for worker ${booking.workerName}`);

    // Audit log entry
    return db.collection("audit_logs").add({
      event: "BOOKING_CREATED",
      bookingId: bookingId,
      customerId: booking.customerId || "anonymous",
      workerName: booking.workerName || "unassigned",
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
  });

/**
 * Trigger: On booking document updated
 * Action: If status changes to COMPLETED, log completion stats
 */
exports.onBookingStatusUpdated = functions.firestore
  .document("bookings/{bookingId}")
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    const bookingId = context.params.bookingId;

    if (before.status !== after.status) {
      console.log(`[Cloud Function] Booking ${bookingId} status changed: ${before.status} -> ${after.status}`);

      if (after.status === "COMPLETED" && after.workerId) {
        // Increment completed jobs counter for worker
        const workerRef = db.collection("workers").doc(after.workerId);
        const workerSnap = await workerRef.get();
        if (workerSnap.exists) {
          await workerRef.update({
            completedJobs: admin.firestore.FieldValue.increment(1)
          });
        }
      }
    }
  });

/**
 * Trigger: On rating submitted
 * Action: Recalculate worker's aggregate average rating score
 */
exports.onRatingSubmitted = functions.firestore
  .document("ratings/{ratingId}")
  .onCreate(async (snap, context) => {
    const ratingData = snap.data();
    if (!ratingData.workerName || !ratingData.rating) return null;

    console.log(`[Cloud Function] New rating submitted for ${ratingData.workerName}: ${ratingData.rating} stars`);

    const ratingsSnap = await db.collection("ratings")
      .where("workerName", "==", ratingData.workerName)
      .get();

    let totalStars = 0;
    let count = 0;
    ratingsSnap.forEach(doc => {
      const data = doc.data();
      if (data.rating) {
        totalStars += Number(data.rating);
        count++;
      }
    });

    const avgRating = count > 0 ? Number((totalStars / count).toFixed(1)) : 5.0;

    // Update aggregate rating record
    return db.collection("worker_stats").doc(ratingData.workerName).set({
      workerName: ratingData.workerName,
      avgRating: avgRating,
      ratingCount: count,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
  });

/**
 * HTTP Callable Cloud Function: Admin Analytics Summary
 */
exports.getMarketplaceOverview = functions.https.onRequest(async (req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  if (req.method === "OPTIONS") {
    res.set("Access-Control-Allow-Methods", "GET");
    res.set("Access-Control-Allow-Headers", "Content-Type");
    return res.status(204).send("");
  }

  try {
    const bookingsSnap = await db.collection("bookings").get();
    const paymentsSnap = await db.collection("payments").get();
    const usersSnap = await db.collection("users").get();

    let totalRevenue = 0;
    paymentsSnap.forEach(doc => {
      totalRevenue += Number(doc.data().amount || 0);
    });

    return res.status(200).json({
      success: true,
      data: {
        totalBookings: bookingsSnap.size,
        totalPayments: paymentsSnap.size,
        totalRevenue: totalRevenue,
        totalUsers: usersSnap.size,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error("Admin stats error:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
});
