/* =========================================================
   TaskStream Unified Database & Backend Service (DBService)
   Manages Collections: bookings, payments, ratings, users/workers
   Supports: Firebase Firestore real-time sync + Local Persistent DB
   ========================================================= */

(function (window) {
  'use strict';

  var BOOKINGS_KEY = 'taskstream-bookings-list';
  var PAYMENTS_KEY = 'taskstream-payments-list';
  var RATINGS_KEY = 'taskstream-ratings-list';
  var EARNINGS_KEY = 'taskstream-workers-earnings';
  var WORKER_RATINGS_KEY = 'taskstream-worker-ratings';

  var listeners = [];

  function notifyListeners() {
    listeners.forEach(function (cb) {
      try { cb(); } catch (e) { console.error('Listener error:', e); }
    });
  }

  // Cross-tab storage listener
  window.addEventListener('storage', function (e) {
    if (e.key === BOOKINGS_KEY || e.key === PAYMENTS_KEY || e.key === RATINGS_KEY || e.key === EARNINGS_KEY) {
      notifyListeners();
    }
  });

  // ---- Helper Storage Utilities ----
  function getStorageList(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function setStorageList(key, list) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
      notifyListeners();
    } catch (e) {
      console.error('Storage set error:', e);
    }
  }

  // Check if Firebase Firestore is active with valid project credentials
  function isFirestoreActive() {
    return typeof isFirebaseConfigured === 'function' && isFirebaseConfigured() && typeof db !== 'undefined';
  }

  // Default seed workers for matching IDs
  var WORKER_ID_MAP = {
    'Robert Miller': 'w1',
    'Sarah Jenkins': 'w2',
    'Daniel Cruz': 'w3',
    'Meera Nair': 'w4'
  };

  function initSeedBookings() {
    try {
      var existing = localStorage.getItem(BOOKINGS_KEY);
      if (!existing || existing === '[]') {
        var defaultSeeds = [
          {
            bookingId: 'seed_rm_1',
            id: 'seed_rm_1',
            customerId: 'cust_anita_01',
            customerName: 'Anita Roy',
            customerMobile: '9876543210',
            workerId: 'w1',
            workerName: 'Robert Miller',
            serviceType: 'Plumber',
            skill: 'Plumber',
            task: 'Plumber work',
            description: 'Plumbing repair in bathroom',
            date: '2026-09-10',
            job_date: '2026-09-10',
            time: '09:00 AM',
            time_slot: '09:00 AM',
            location: 'Andheri West',
            distance_km: 1.8,
            amount: 400,
            pay: 400,
            status: 'PENDING',
            paymentStatus: 'UNPAID',
            payment_status: 'UNPAID',
            ratingStatus: 'NOT_PROVIDED',
            createdAt: new Date().toISOString()
          },
          {
            bookingId: 'seed_rm_done_1',
            id: 'seed_rm_done_1',
            customerId: 'cust_vikram_02',
            customerName: 'Vikram Seth',
            customerMobile: '9876543211',
            workerId: 'w1',
            workerName: 'Robert Miller',
            serviceType: 'Plumber',
            skill: 'Plumber',
            task: 'Tap Repair & Pipe Fixing',
            description: 'Tap repair',
            date: '2026-09-08',
            job_date: '2026-09-08',
            time: '11:00 AM',
            time_slot: '11:00 AM',
            location: 'Andheri West',
            distance_km: 1.8,
            amount: 400,
            pay: 400,
            status: 'COMPLETED',
            paymentStatus: 'PAID',
            payment_status: 'PAID',
            ratingStatus: 'PROVIDED',
            rating: 5,
            feedback: 'Excellent plumbing work! Solved the leak quickly.',
            createdAt: new Date().toISOString()
          },
          {
            bookingId: 'seed_sj_1',
            id: 'seed_sj_1',
            customerId: 'cust_david_03',
            customerName: 'David Lee',
            customerMobile: '9876543212',
            workerId: 'w2',
            workerName: 'Sarah Jenkins',
            serviceType: 'Electrician',
            skill: 'Electrician',
            task: 'Wiring repair',
            description: 'Short circuit check',
            date: '2026-09-11',
            job_date: '2026-09-11',
            time: '10:00 AM',
            time_slot: '10:00 AM',
            location: 'Bandra East',
            distance_km: 2.3,
            amount: 550,
            pay: 550,
            status: 'PENDING',
            paymentStatus: 'UNPAID',
            payment_status: 'UNPAID',
            ratingStatus: 'NOT_PROVIDED',
            createdAt: new Date().toISOString()
          },
          {
            bookingId: 'seed_sj_act_1',
            id: 'seed_sj_act_1',
            customerId: 'cust_priya_04',
            customerName: 'Priya Shah',
            customerMobile: '9876543213',
            workerId: 'w2',
            workerName: 'Sarah Jenkins',
            serviceType: 'Electrician',
            skill: 'Electrician',
            task: 'AC Maintenance & Wiring',
            description: 'AC wiring check',
            date: '2026-09-10',
            job_date: '2026-09-10',
            time: '11:00 AM',
            time_slot: '11:00 AM',
            location: 'Bandra West',
            distance_km: 1.2,
            amount: 600,
            pay: 600,
            status: 'ACCEPTED',
            paymentStatus: 'UNPAID',
            payment_status: 'UNPAID',
            ratingStatus: 'NOT_PROVIDED',
            createdAt: new Date().toISOString()
          },
          {
            bookingId: 'seed_sj_done_1',
            id: 'seed_sj_done_1',
            customerId: 'cust_rahul_05',
            customerName: 'Rahul Mehta',
            customerMobile: '9876543214',
            workerId: 'w2',
            workerName: 'Sarah Jenkins',
            serviceType: 'Electrician',
            skill: 'Electrician',
            task: 'Switch Replacement',
            description: 'Main switch board replacement',
            date: '2026-09-08',
            job_date: '2026-09-08',
            time: '03:00 PM',
            time_slot: '03:00 PM',
            location: 'Santacruz',
            distance_km: 2.0,
            amount: 300,
            pay: 300,
            status: 'COMPLETED',
            paymentStatus: 'PAID',
            payment_status: 'PAID',
            ratingStatus: 'PROVIDED',
            rating: 4,
            feedback: 'Very professional worker.',
            createdAt: new Date().toISOString()
          },
          {
            bookingId: 'seed_dc_act_1',
            id: 'seed_dc_act_1',
            customerId: 'cust_siddharth_06',
            customerName: 'Siddharth Rao',
            customerMobile: '9876543215',
            workerId: 'w3',
            workerName: 'Daniel Cruz',
            serviceType: 'Painter',
            skill: 'Painter',
            task: 'Wall Painting Touchup',
            description: 'Hallway paint touchup',
            date: '2026-09-10',
            job_date: '2026-09-10',
            time: '08:00 AM',
            time_slot: '08:00 AM',
            location: 'Juhu',
            distance_km: 0.8,
            amount: 700,
            pay: 700,
            status: 'ACCEPTED',
            paymentStatus: 'UNPAID',
            payment_status: 'UNPAID',
            ratingStatus: 'NOT_PROVIDED',
            createdAt: new Date().toISOString()
          },
          {
            bookingId: 'seed_dc_done_1',
            id: 'seed_dc_done_1',
            customerId: 'cust_karan_07',
            customerName: 'Karan Johar',
            customerMobile: '9876543216',
            workerId: 'w3',
            workerName: 'Daniel Cruz',
            serviceType: 'Painter',
            skill: 'Painter',
            task: 'Living Room Painting',
            description: 'Full wall painting',
            date: '2026-09-05',
            job_date: '2026-09-05',
            time: '09:00 AM',
            time_slot: '09:00 AM',
            location: 'Versova',
            distance_km: 1.5,
            amount: 500,
            pay: 500,
            status: 'COMPLETED',
            paymentStatus: 'PAID',
            payment_status: 'PAID',
            ratingStatus: 'PROVIDED',
            rating: 5,
            feedback: 'Super clean finish! Highly recommended.',
            createdAt: new Date().toISOString()
          },
          {
            bookingId: 'seed_mn_1',
            id: 'seed_mn_1',
            customerId: 'cust_sunita_08',
            customerName: 'Sunita Kapoor',
            customerMobile: '9876543217',
            workerId: 'w4',
            workerName: 'Meera Nair',
            serviceType: 'Cleaner',
            skill: 'Cleaner',
            task: 'Full Deep Cleaning',
            description: 'Kitchen and bathroom deep clean',
            date: '2026-09-11',
            job_date: '2026-09-11',
            time: '08:00 AM',
            time_slot: '08:00 AM',
            location: 'Powai',
            distance_km: 0.5,
            amount: 500,
            pay: 500,
            status: 'PENDING',
            paymentStatus: 'UNPAID',
            payment_status: 'UNPAID',
            ratingStatus: 'NOT_PROVIDED',
            createdAt: new Date().toISOString()
          }
        ];
        localStorage.setItem(BOOKINGS_KEY, JSON.stringify(defaultSeeds));
      }
    } catch (e) {
      console.error('Error initializing seed bookings:', e);
    }
  }

  // Ensure seeds exist on init
  initSeedBookings();

  var DBService = {
    // ---------------------------------------------------------
    // 1. CREATE SERVICE REQUEST
    // ---------------------------------------------------------
    createBooking: async function (bookingData) {
      var now = new Date().toISOString();
      var bId = 'bk_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      var wId = bookingData.workerId || WORKER_ID_MAP[bookingData.workerName] || ('worker_' + (bookingData.workerName || '').toLowerCase().replace(/\s+/g, '_'));

      var booking = {
        bookingId: bId,
        id: bId,
        customerId: bookingData.customerId || 'cust_local',
        customerName: bookingData.customerName || 'Customer',
        customerMobile: bookingData.customerMobile || '',
        workerId: wId,
        workerName: bookingData.workerName || 'Assigned Worker',
        serviceType: bookingData.serviceType || bookingData.skill || 'Plumber',
        skill: bookingData.serviceType || bookingData.skill || 'Plumber',
        task: (bookingData.serviceType || bookingData.skill || 'Service') + ' work',
        description: bookingData.description || '',
        date: bookingData.date || bookingData.job_date || new Date().toISOString().split('T')[0],
        job_date: bookingData.date || bookingData.job_date || new Date().toISOString().split('T')[0],
        time: bookingData.time || bookingData.time_slot || '09:00 AM',
        time_slot: bookingData.time || bookingData.time_slot || '09:00 AM',
        location: bookingData.location || 'Location',
        distance_km: bookingData.distance_km || 1.8,
        amount: Number(bookingData.amount || bookingData.pay || 400),
        pay: Number(bookingData.amount || bookingData.pay || 400),

        // Status Enums
        status: 'PENDING',
        paymentStatus: 'PENDING',
        payment_status: 'PENDING',
        ratingStatus: 'NOT_PROVIDED',
        rating_status: 'NOT_PROVIDED',

        createdAt: now,
        created_at: now
      };

      // 1. Save to Local Storage
      var list = getStorageList(BOOKINGS_KEY);
      list.unshift(booking);
      setStorageList(BOOKINGS_KEY, list);

      // 2. Try Firestore if configured
      if (isFirestoreActive()) {
        try {
          var fbCopy = Object.assign({}, booking);
          fbCopy.createdAt = firebase.firestore.FieldValue.serverTimestamp();
          await db.collection('bookings').doc(bId).set(fbCopy);
        } catch (e) {
          console.warn('Firestore booking create skipped:', e.message);
        }
      }

      return booking;
    },

    // ---------------------------------------------------------
    // 2. SUBSCRIBE TO WORKER REQUESTS
    // ---------------------------------------------------------
    subscribeWorkerRequests: function (workerId, workerName, callback) {
      function loadAndFilter() {
        var all = getStorageList(BOOKINGS_KEY);
        var requests = [];
        var active = [];
        var completed = [];

        var targetWId = workerId || WORKER_ID_MAP[workerName];

        all.forEach(function (b) {
          var matchWorkerId = (b.workerId && (b.workerId === workerId || (targetWId && b.workerId === targetWId)));
          var matchWorkerName = (b.workerName && workerName && b.workerName.toLowerCase() === workerName.toLowerCase());

          var bSkill = (b.serviceType || b.skill || b.task || '').toLowerCase();
          var wNameLower = (workerName || '').toLowerCase();
          var matchSkill = false;
          if (wNameLower.indexOf('miller') >= 0 || wNameLower.indexOf('robert') >= 0) {
            matchSkill = (bSkill.indexOf('plumb') >= 0 || bSkill.indexOf('leak') >= 0 || bSkill.indexOf('tap') >= 0);
          } else if (wNameLower.indexOf('jenkins') >= 0 || wNameLower.indexOf('sarah') >= 0) {
            matchSkill = (bSkill.indexOf('electr') >= 0 || bSkill.indexOf('wiring') >= 0 || bSkill.indexOf('ac') >= 0);
          } else if (wNameLower.indexOf('kumar') >= 0 || wNameLower.indexOf('arun') >= 0) {
            matchSkill = (bSkill.indexOf('carpent') >= 0 || bSkill.indexOf('wood') >= 0 || bSkill.indexOf('door') >= 0 || bSkill.indexOf('furniture') >= 0);
          } else if (wNameLower.indexOf('nair') >= 0 || wNameLower.indexOf('meera') >= 0) {
            matchSkill = (bSkill.indexOf('clean') >= 0 || bSkill.indexOf('wash') >= 0 || bSkill.indexOf('deep') >= 0);
          } else if (wNameLower.indexOf('solanki') >= 0 || wNameLower.indexOf('rajesh') >= 0) {
            matchSkill = (bSkill.indexOf('driver') >= 0 || bSkill.indexOf('drive') >= 0 || bSkill.indexOf('car') >= 0);
          } else if (wNameLower.indexOf('mehta') >= 0 || wNameLower.indexOf('anjali') >= 0) {
            matchSkill = (bSkill.indexOf('care') >= 0 || bSkill.indexOf('nurse') >= 0 || bSkill.indexOf('elder') >= 0 || bSkill.indexOf('health') >= 0);
          } else if (wNameLower.indexOf('cruz') >= 0 || wNameLower.indexOf('daniel') >= 0) {
            matchSkill = (bSkill.indexOf('paint') >= 0 || bSkill.indexOf('wall') >= 0);
          } else if (wNameLower.indexOf('chintale') >= 0 || wNameLower.indexOf('amit') >= 0) {
            matchSkill = (bSkill.indexOf('appliance') >= 0 || bSkill.indexOf('tech') >= 0 || bSkill.indexOf('fridge') >= 0 || bSkill.indexOf('repair') >= 0);
          }

          if (matchWorkerId || matchWorkerName || matchSkill) {
            var st = (b.status || 'PENDING').toUpperCase();
            if (st === 'PENDING' || st === 'NEW') {
              requests.push(b);
            } else if (st === 'ACCEPTED' || st === 'IN_PROGRESS' || st === 'ACTIVE') {
              active.push(b);
            } else if (st === 'COMPLETED' || st === 'FINISHED' || st === 'RATED') {
              completed.push(b);
            }
          }
        });

        callback({ newRequests: requests, activeJobs: active, completedJobs: completed });
      }

      // Initial load
      loadAndFilter();

      // Register reactive listener
      listeners.push(loadAndFilter);

      // Firestore Listener if configured
      if (isFirestoreActive()) {
        try {
          db.collection('bookings')
            .where('workerName', '==', workerName)
            .onSnapshot(function (snapshot) {
              var fsList = [];
              snapshot.forEach(function (doc) {
                fsList.push(doc.data());
              });
              if (fsList.length > 0) {
                setStorageList(BOOKINGS_KEY, fsList);
              }
            });
        } catch (e) {}
      }

      return function unsubscribe() {
        var idx = listeners.indexOf(loadAndFilter);
        if (idx >= 0) listeners.splice(idx, 1);
      };
    },

    // ---------------------------------------------------------
    // 3. SUBSCRIBE TO CUSTOMER BOOKINGS
    // ---------------------------------------------------------
    subscribeCustomerBookings: function (customerId, callback) {
      function loadAndFilter() {
        var all = getStorageList(BOOKINGS_KEY);
        var myBookings = all.filter(function (b) {
          if (!customerId) return true;
          return b.customerId === customerId || b.uid === customerId;
        });
        callback(myBookings);
      }

      loadAndFilter();
      listeners.push(loadAndFilter);

      return function unsubscribe() {
        var idx = listeners.indexOf(loadAndFilter);
        if (idx >= 0) listeners.splice(idx, 1);
      };
    },

    // ---------------------------------------------------------
    // 4. WORKER ACCEPT
    // ---------------------------------------------------------
    acceptBooking: async function (bookingId, workerId, workerName) {
      var now = new Date().toISOString();
      var list = getStorageList(BOOKINGS_KEY);
      var found = false;

      for (var i = 0; i < list.length; i++) {
        if (list[i].bookingId === bookingId || list[i].id === bookingId) {
          list[i].status = 'ACCEPTED';
          list[i].acceptedAt = now;
          if (workerId) list[i].workerId = workerId;
          if (workerName) list[i].workerName = workerName;
          found = true;
          break;
        }
      }

      if (!found) {
        throw new Error('Booking not found: ' + bookingId);
      }

      setStorageList(BOOKINGS_KEY, list);

      if (isFirestoreActive()) {
        try {
          var docRef = db.collection('bookings').doc(bookingId);
          var docSnap = await docRef.get();
          if (docSnap.exists) {
            await docRef.update({ status: 'ACCEPTED', acceptedAt: now, workerId: workerId, workerName: workerName });
          } else {
            var srRef = db.collection('service_requests').doc(bookingId);
            var srSnap = await srRef.get();
            if (srSnap.exists) {
              await srRef.update({ status: 'ACCEPTED', acceptedAt: now, workerId: workerId, workerName: workerName });
            }
          }
        } catch (e) {
          console.error('Firestore accept error:', e);
          throw e; // Rethrow to trigger UI error message
        }
      }

      return true;
    },

    // ---------------------------------------------------------
    // 5. WORKER REJECT
    // ---------------------------------------------------------
    rejectBooking: async function (bookingId, workerId, workerName) {
      var now = new Date().toISOString();
      var list = getStorageList(BOOKINGS_KEY);
      var found = false;

      for (var i = 0; i < list.length; i++) {
        if (list[i].bookingId === bookingId || list[i].id === bookingId) {
          list[i].status = 'REJECTED';
          list[i].rejectedAt = now;
          found = true;
          break;
        }
      }

      if (!found && bookingId && typeof window.WORKERS !== 'undefined') {
        for (var wIdx = 0; wIdx < window.WORKERS.length; wIdx++) {
          var wObj = window.WORKERS[wIdx];
          var seedMatch = (wObj.seedRequests || []).find(function (s) { return s.id === bookingId || s.bookingId === bookingId; });
          if (seedMatch) {
            var newBooking = {
              bookingId: bookingId,
              id: bookingId,
              customerId: seedMatch.customerId || 'cust_demo_01',
              customerName: seedMatch.customer_name || seedMatch.customerName || 'Asha Roy',
              customerMobile: seedMatch.customer_mobile || '9876543210',
              workerId: workerId || wObj.id,
              workerName: workerName || wObj.name,
              serviceType: seedMatch.task || wObj.profession || 'Plumber',
              task: seedMatch.task || (wObj.profession + ' work'),
              description: seedMatch.description || (wObj.profession + ' service'),
              date: seedMatch.job_date || new Date().toISOString().split('T')[0],
              job_date: seedMatch.job_date || new Date().toISOString().split('T')[0],
              time: seedMatch.time_slot || '09:00 AM',
              time_slot: seedMatch.time_slot || '09:00 AM',
              location: seedMatch.location || wObj.location,
              distance_km: seedMatch.distance_km || 1.8,
              amount: Number(seedMatch.pay || 400),
              pay: Number(seedMatch.pay || 400),
              status: 'REJECTED',
              rejectedAt: now,
              paymentStatus: 'PENDING',
              payment_status: 'PENDING',
              ratingStatus: 'NOT_PROVIDED',
              rating_status: 'NOT_PROVIDED',
              createdAt: now
            };
            list.unshift(newBooking);
            found = true;
            break;
          }
        }
      }

      setStorageList(BOOKINGS_KEY, list);

      if (isFirestoreActive()) {
        try {
          await db.collection('bookings').doc(bookingId).update({ status: 'REJECTED', rejectedAt: now });
        } catch (e) {
          throw e;
        }
      }

      return true;
    },


    // ---------------------------------------------------------
    // 6. WORKER MARK COMPLETED
    // ---------------------------------------------------------
    markCompleted: async function (bookingId) {
      var now = new Date().toISOString();
      var list = getStorageList(BOOKINGS_KEY);
      for (var i = 0; i < list.length; i++) {
        if (list[i].bookingId === bookingId || list[i].id === bookingId) {
          list[i].status = 'COMPLETED';
          list[i].completedAt = now;
          // IMPORTANT: Payment remains PENDING until Customer pays!
          list[i].paymentStatus = 'PENDING';
          list[i].payment_status = 'PENDING';
          break;
        }
      }
      setStorageList(BOOKINGS_KEY, list);

      if (isFirestoreActive()) {
        try {
          await db.collection('bookings').doc(bookingId).update({ status: 'COMPLETED', completedAt: now, paymentStatus: 'PENDING' });
        } catch (e) {}
      }
    },

    // ---------------------------------------------------------
    // 7. CUSTOMER PROCESS PAYMENT TRANSACTION
    // ---------------------------------------------------------
    processPayment: async function (bookingId, amount) {
      var now = new Date().toISOString();
      var pId = 'pay_' + Date.now();
      var dateCode = new Date().toISOString().split('T')[0].replace(/-/g, '');
      var randStr = Math.random().toString(36).substring(2, 8).toUpperCase();
      var txnId = 'TXN-' + dateCode + '-' + randStr;

      var list = getStorageList(BOOKINGS_KEY);
      var targetBooking = null;

      for (var i = 0; i < list.length; i++) {
        if (list[i].bookingId === bookingId || list[i].id === bookingId) {
          list[i].paymentStatus = 'PAID';
          list[i].payment_status = 'PAID';
          list[i].transactionId = txnId;
          list[i].paidAt = now;
          targetBooking = list[i];
          break;
        }
      }

      setStorageList(BOOKINGS_KEY, list);

      if (targetBooking) {
        // Save Payment Record to Payments collection
        var paymentRecord = {
          paymentId: pId,
          bookingId: bookingId,
          customerId: targetBooking.customerId,
          workerId: targetBooking.workerId,
          workerName: targetBooking.workerName,
          amount: Number(amount || targetBooking.amount || targetBooking.pay || 400),
          paymentStatus: 'PAID',
          transactionId: txnId,
          createdAt: now,
          paidAt: now
        };

        var paymentsList = getStorageList(PAYMENTS_KEY);
        paymentsList.unshift(paymentRecord);
        setStorageList(PAYMENTS_KEY, paymentsList);

        // Update Worker Earnings
        var earningsMap = getStorageList(EARNINGS_KEY);
        if (Array.isArray(earningsMap)) earningsMap = {};
        earningsMap[targetBooking.workerName] = (earningsMap[targetBooking.workerName] || 0) + Number(amount || targetBooking.amount || 400);
        localStorage.setItem(EARNINGS_KEY, JSON.stringify(earningsMap));

        if (isFirestoreActive()) {
          try {
            await db.collection('payments').doc(pId).set(paymentRecord);
            await db.collection('bookings').doc(bookingId).update({ paymentStatus: 'PAID', transactionId: txnId, paidAt: now });
          } catch (e) {}
        }
      }

      return { paymentId: pId, transactionId: txnId, paymentStatus: 'PAID' };
    },

    // ---------------------------------------------------------
    // 8. SUBMIT RATING & FEEDBACK (OR SKIP)
    // ---------------------------------------------------------
    submitRating: async function (bookingId, ratingVal, feedbackText, isSkipped) {
      var now = new Date().toISOString();
      var rId = 'rate_' + Date.now();

      var list = getStorageList(BOOKINGS_KEY);
      var targetBooking = null;

      for (var i = 0; i < list.length; i++) {
        if (list[i].bookingId === bookingId || list[i].id === bookingId) {
          if (isSkipped) {
            list[i].ratingStatus = 'SKIPPED';
            list[i].rating_status = 'SKIPPED';
          } else {
            list[i].ratingStatus = 'PROVIDED';
            list[i].rating_status = 'PROVIDED';
            if (ratingVal) list[i].rating = Number(ratingVal);
            if (feedbackText) list[i].feedback = feedbackText;
          }
          list[i].status = 'FINISHED';
          targetBooking = list[i];
          break;
        }
      }

      setStorageList(BOOKINGS_KEY, list);

      if (targetBooking && !isSkipped) {
        // Save Rating Record
        var ratingRecord = {
          ratingId: rId,
          bookingId: bookingId,
          customerId: targetBooking.customerId,
          workerId: targetBooking.workerId,
          workerName: targetBooking.workerName,
          rating: ratingVal ? Number(ratingVal) : null,
          feedback: feedbackText || null,
          createdAt: now
        };

        var ratingsList = getStorageList(RATINGS_KEY);
        ratingsList.unshift(ratingRecord);
        setStorageList(RATINGS_KEY, ratingsList);

        // Update Worker Rating Stats
        if (ratingVal) {
          var workerRatingsMap = getStorageList(WORKER_RATINGS_KEY);
          if (Array.isArray(workerRatingsMap)) workerRatingsMap = {};
          var current = workerRatingsMap[targetBooking.workerName] || { totalStars: 0, count: 0, avg: 4.8 };
          current.totalStars += Number(ratingVal);
          current.count += 1;
          current.avg = Number((current.totalStars / current.count).toFixed(1));
          workerRatingsMap[targetBooking.workerName] = current;
          localStorage.setItem(WORKER_RATINGS_KEY, JSON.stringify(workerRatingsMap));
        }

        if (isFirestoreActive()) {
          try {
            await db.collection('ratings').doc(rId).set(ratingRecord);
            await db.collection('bookings').doc(bookingId).update({
              ratingStatus: 'PROVIDED',
              status: 'FINISHED',
              rating: ratingVal ? Number(ratingVal) : null,
              feedback: feedbackText || null
            });
          } catch (e) {}
        }
      } else if (targetBooking && isSkipped) {
        if (isFirestoreActive()) {
          try {
            await db.collection('bookings').doc(bookingId).update({ ratingStatus: 'SKIPPED', status: 'FINISHED' });
          } catch (e) {}
        }
      }
    },

    // ---------------------------------------------------------
    // 9. GET WORKER EARNINGS
    // ---------------------------------------------------------
    getWorkerEarnings: function (workerName, defaultBase) {
      var earnings = defaultBase || 0;
      var payments = getStorageList(PAYMENTS_KEY);
      payments.forEach(function (p) {
        if (p.workerName && p.workerName.toLowerCase() === workerName.toLowerCase() && p.paymentStatus === 'PAID') {
          earnings += Number(p.amount || 0);
        }
      });
      return earnings;
    },

    // ---------------------------------------------------------
    // 10. GET WORKER RATING STATS
    // ---------------------------------------------------------
    getWorkerRatingStats: function (workerName, defaultRating) {
      try {
        var raw = localStorage.getItem(WORKER_RATINGS_KEY);
        var map = raw ? JSON.parse(raw) : {};
        if (map[workerName] && map[workerName].avg) {
          return { avg: map[workerName].avg, count: map[workerName].count + 125 };
        }
      } catch (e) {}
      return { avg: defaultRating || 4.8, count: 125 };
    }
  };

  window.DBService = DBService;
})(window);
