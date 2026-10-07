/* =========================================================
   Service Requests (Firestore)
   Requires: firebase-config.js loaded first
   ========================================================= */

/**
 * Send a new service request (booking) to Firestore.
 * @param {Object} req
 * @returns {Promise<Object>}
 */
async function sendRequestToWorker(req) {
  req.status = req.status || 'new';
  req.payment_status = req.payment_status || 'unpaid';
  req.pay = req.pay || Math.floor(Math.random() * 400 + 200);
  req.created_at = firebase.firestore.FieldValue.serverTimestamp();

  var docRef = await db.collection('service_requests').add(req);
  var snap = await docRef.get();
  return Object.assign({ id: docRef.id }, snap.data());
}

/**
 * Get all service requests for a specific worker.
 * @param {string} workerName
 * @returns {Promise<Array>}
 */
async function getRequestsForWorker(workerName) {
  var snapshot = await db.collection('service_requests')
    .where('worker_name', '==', workerName)
    .orderBy('created_at', 'desc')
    .get();

  var results = [];
  snapshot.forEach(function (doc) {
    results.push(Object.assign({ id: doc.id }, doc.data()));
  });
  return results;
}

/**
 * Update the status of a service request.
 * @param {string} id
 * @param {string} status - "new" | "active" | "completed"
 */
async function setRequestStatus(id, status) {
  await db.collection('service_requests').doc(id).update({ status: status });
}

/**
 * Get all service requests for a specific customer.
 * @param {string} customerName
 * @returns {Promise<Array>}
 */
async function getRequestsForCustomer(customerName) {
  var snapshot = await db.collection('service_requests')
    .where('customer_name', 'in', [customerName, 'Customer'])
    .orderBy('created_at', 'desc')
    .get();

  var results = [];
  snapshot.forEach(function (doc) {
    results.push(Object.assign({ id: doc.id }, doc.data()));
  });
  return results;
}

/**
 * Mark a service request as paid.
 * @param {string} id
 */
async function payForRequest(id) {
  await db.collection('service_requests').doc(id).update({
    payment_status: 'paid',
    paid_at: new Date().toISOString()
  });
}

/**
 * Submit a review (rating + feedback) for a service request.
 * @param {string} id
 * @param {number} rating
 * @param {string} feedback
 */
async function submitReview(id, rating, feedback) {
  await db.collection('service_requests').doc(id).update({
    rating: rating,
    feedback: feedback
  });
}
