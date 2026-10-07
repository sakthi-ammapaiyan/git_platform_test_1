/* =========================================================
   Bookings Management (Firestore)
   Requires: firebase-config.js, session.js loaded first
   ========================================================= */

var BOOKINGS_KEY = 'taskstream-bookings';

/** Seed data — shown when no bookings exist yet */
var seedBookings = [
  {
    id: 'b1',
    skill: 'Plumber',
    task: 'Kitchen Sink Installation',
    worker: 'Robert Miller',
    when: 'Dec 12, 2:00 PM',
    status: 'Completed'
  },
  {
    id: 'b2',
    skill: 'Electrician',
    task: 'AC Maintenance & Repair',
    worker: 'Sarah Jenkins',
    when: 'Scheduled for Tomorrow',
    status: 'Upcoming'
  }
];

/**
 * Get all bookings from Firestore for the current user.
 * Falls back to seed data if user is not logged in or no bookings exist.
 * @returns {Promise<Array>|Array}
 */
function getBookings() {
  var user = auth.currentUser;
  if (!user) {
    // Fallback to localStorage for non-logged-in state
    try {
      var raw = localStorage.getItem(BOOKINGS_KEY);
      if (!raw) return seedBookings;
      return JSON.parse(raw);
    } catch (e) {
      return seedBookings;
    }
  }

  // Return a promise-compatible array via localStorage cache
  // Real Firestore bookings are loaded async in pages that need them
  try {
    var raw = localStorage.getItem(BOOKINGS_KEY);
    if (!raw) return seedBookings;
    return JSON.parse(raw);
  } catch (e) {
    return seedBookings;
  }
}

/**
 * Load bookings from Firestore for the current user.
 * @returns {Promise<Array>}
 */
async function loadBookingsFromFirestore() {
  var user = auth.currentUser;
  if (!user) return seedBookings;

  var snapshot = await db.collection('bookings')
    .where('uid', '==', user.uid)
    .orderBy('created_at', 'desc')
    .get();

  if (snapshot.empty) return seedBookings;

  var results = [];
  snapshot.forEach(function (doc) {
    var data = doc.data();
    if (data.created_at && data.created_at.toDate) {
      data.createdAt = data.created_at.toDate().toISOString();
    }
    results.push(Object.assign({ id: doc.id }, data));
  });

  // Cache locally
  localStorage.setItem(BOOKINGS_KEY, JSON.stringify(results));

  return results;
}

/**
 * Add a new booking to Firestore and persist locally.
 * @param {{ skill: string, task: string, worker: string, when: string, status: string }} b
 * @returns {Promise<Array>}
 */
async function addBooking(b) {
  var user = auth.currentUser;
  var booking = {
    uid: user ? user.uid : 'anonymous',
    skill: b.skill,
    task: b.task,
    worker: b.worker,
    when: b.when,
    status: b.status,
    created_at: firebase.firestore.FieldValue.serverTimestamp()
  };

  try {
    var docRef = await db.collection('bookings').add(booking);
    booking.id = docRef.id;
  } catch (err) {
    booking.id = 'b' + Date.now();
  }

  // Also cache locally
  booking.createdAt = new Date().toISOString();
  var all = [booking].concat(getBookings());
  localStorage.setItem(BOOKINGS_KEY, JSON.stringify(all));
  window.dispatchEvent(new CustomEvent('taskstream-bookings-updated'));

  return all;
}

/**
 * Check if a date string represents today.
 * @param {string|undefined} dateString
 * @returns {boolean}
 */
function isBookingToday(dateString) {
  if (!dateString) return false;
  var d = new Date(dateString);
  var today = new Date();
  return (
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear()
  );
}

/**
 * Get count of bookings created today.
 * @returns {number}
 */
function getTodaysBookingCount() {
  return getBookings().filter(function (b) {
    return isBookingToday(b.createdAt);
  }).length;
}

/**
 * Get first two characters of a string, uppercased.
 * @param {string} s
 * @returns {string}
 */
function initials(s) {
  return s.slice(0, 2).toUpperCase();
}
