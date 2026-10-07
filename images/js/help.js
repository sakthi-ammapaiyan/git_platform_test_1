/* =========================================================
   Help Requests (Firestore)
   Requires: firebase-config.js loaded first
   ========================================================= */

var HELP_SECTORS = [
  'Electrician',
  'Carpentry',
  'Painter',
  'Home Cleaning',
  'Plumbing',
  'Gardening',
  'Personal Driver',
  'Appliance & Tech Repair',
  'Elderly Care & Assistance'
];

var HELPLINE_NUMBER = '1800 200 4567';
var HELP_LINE_EMAIL = 'marketplaceserivce@gmail.com';

/**
 * Create a new help request in Firestore.
 * @param {Object} req - { name, email, phone?, sector, problem }
 * @returns {Promise<Object>}
 */
async function createHelpRequest(req) {
  req.status = req.status || 'open';
  req.created_at = firebase.firestore.FieldValue.serverTimestamp();

  var docRef = await db.collection('help_requests').add(req);
  var snap = await docRef.get();
  return Object.assign({ id: docRef.id }, snap.data());
}

/**
 * Get all help requests from Firestore.
 * @returns {Promise<Array>}
 */
async function getHelpRequests() {
  var snapshot = await db.collection('help_requests')
    .orderBy('created_at', 'desc')
    .get();

  var results = [];
  snapshot.forEach(function (doc) {
    var data = doc.data();
    // Convert Firestore Timestamp to ISO string for display
    if (data.created_at && data.created_at.toDate) {
      data.created_at = data.created_at.toDate().toISOString();
    }
    if (data.helped_at && data.helped_at.toDate) {
      data.helped_at = data.helped_at.toDate().toISOString();
    }
    results.push(Object.assign({ id: doc.id }, data));
  });
  return results;
}

/**
 * Mark a help request as "helped".
 * @param {string} id
 */
async function markHelped(id) {
  await db.collection('help_requests').doc(id).update({
    status: 'helped',
    helped_at: new Date().toISOString()
  });
}

/**
 * Check if an ISO date string is today.
 * @param {string|null} iso
 * @returns {boolean}
 */
function isToday(iso) {
  if (!iso) return false;
  var d = new Date(iso);
  var now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}
