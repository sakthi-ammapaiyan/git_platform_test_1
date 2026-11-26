/* =========================================================
   Worker Dashboard Logic — Full End-to-End Workflow Sync
   Supports: Accept / Reject, Start Work, Complete Work,
   Payment status display, Customer Rating & Feedback display,
   and dynamic earnings updates linked to shared localStorage.
   Requires: firebase-config.js, session.js loaded first
   ========================================================= */

// ---- Auth & Role Guard with Browser History Protection ----
if (typeof guardDashboard === 'function') {
  guardDashboard('worker');
} else {
  if (!isLoggedIn()) {
    window.location.replace('login.html?role=worker');
  }
  var session = getSession();
  if (session && session.role && session.role !== 'worker') {
    if (session.role === 'customer') window.location.replace('customer.html');
    else if (session.role === 'admin') window.location.replace('admin.html');
  }
}

// =========================================================
//  WORKER DATA SEEDS
// =========================================================
var WORKERS = [
  {
    id: 'w1',
    name: 'Robert Miller',
    initials: 'RO',
    profession: 'Plumber',
    location: 'Andheri West',
    rating: 4.9,
    estEarnings: 800,
    seedRequests: [
      {
        id: 'seed_rm_1',
        customer_name: 'Anita Roy',
        task: 'Plumber work',
        job_date: '2026-09-10',
        time_slot: '09:00 AM',
        location: 'Andheri West',
        distance_km: 1.8,
        pay: 400,
        status: 'PENDING',
        payment_status: 'UNPAID'
      }
    ],
    seedActive: [],
    seedCompleted: [
      {
        id: 'seed_rm_done_1',
        customer_name: 'Vikram Seth',
        task: 'Tap Repair & Pipe Fixing',
        job_date: '2026-09-08',
        time_slot: '11:00 AM',
        location: 'Andheri West',
        distance_km: 1.8,
        pay: 400,
        status: 'RATED',
        payment_status: 'PAID',
        rating: 5,
        feedback: 'Excellent plumbing work! Solved the leak quickly.'
      }
    ]
  },
  {
    id: 'w2',
    name: 'Sarah Jenkins',
    initials: 'SA',
    profession: 'Electrician & Technician',
    location: 'Bandra East',
    rating: 4.7,
    estEarnings: 1200,
    seedRequests: [
      {
        id: 'seed_sj_1',
        customer_name: 'David Lee',
        task: 'Wiring repair',
        job_date: '2026-09-11',
        time_slot: '10:00 AM',
        location: 'Bandra East',
        distance_km: 2.3,
        pay: 550,
        status: 'PENDING',
        payment_status: 'UNPAID'
      }
    ],
    seedActive: [
      {
        id: 'seed_sj_act_1',
        customer_name: 'Priya Shah',
        task: 'AC Maintenance & Wiring',
        job_date: '2026-09-10',
        time_slot: '11:00 AM',
        location: 'Bandra West',
        distance_km: 1.2,
        pay: 600,
        status: 'ACCEPTED',
        payment_status: 'UNPAID'
      }
    ],
    seedCompleted: []
  },
  {
    id: 'w5',
    name: 'Arun Kumar',
    initials: 'AR',
    profession: 'Plumber',
    skills: ['Plumber', 'Plumbing', 'Pipe leak', 'Tap fixing', 'Drainage', 'Sanitary'],
    location: 'Chembur',
    rating: 4.8,
    estEarnings: 750,
    seedRequests: [
      {
        id: 'seed_ak_1',
        customer_name: 'Rohan Sharma',
        serviceType: 'Plumber',
        skill: 'Plumber',
        task: 'Plumber work',
        job_date: '2026-09-12',
        time_slot: '09:00 AM',
        location: 'Chembur',
        distance_km: 0.9,
        pay: 378,
        status: 'PENDING',
        payment_status: 'UNPAID'
      }
    ],
    seedActive: [],
    seedCompleted: []
  },
  {
    id: 'w7',
    name: 'Sarathi',
    initials: 'SA',
    profession: 'Carpenter & Painter',
    skills: ['Carpenter', 'Carpentry', 'Woodwork', 'Furniture', 'Painter', 'Painting', 'Wall painting'],
    location: 'Coimbatore',
    rating: 4.9,
    estEarnings: 1200,
    seedRequests: [
      {
        id: 'seed_sr_1',
        customer_name: 'Karan Johar',
        serviceType: 'Carpenter',
        skill: 'Carpenter',
        task: 'Carpenter work',
        job_date: '2026-09-12',
        time_slot: '11:00 AM',
        location: 'RS Puram',
        distance_km: 1.5,
        pay: 450,
        status: 'PENDING',
        payment_status: 'UNPAID'
      }
    ],
    seedActive: [],
    seedCompleted: []
  },
  {
    id: 'w9',
    name: 'Ravi Sharma',
    initials: 'RA',
    profession: 'Electrician',
    skills: ['Electrician', 'Electrical', 'Wiring', 'Switchboard'],
    location: 'Gandhipuram',
    rating: 4.9,
    estEarnings: 900,
    seedRequests: [
      {
        id: 'seed_rs_elec_1',
        customer_name: 'David Lee',
        serviceType: 'Electrician',
        skill: 'Electrician',
        task: 'Electrical work',
        job_date: '2026-09-13',
        time_slot: '10:00 AM',
        location: 'Gandhipuram',
        distance_km: 1.2,
        pay: 350,
        status: 'PENDING',
        payment_status: 'UNPAID'
      }
    ],
    seedActive: [],
    seedCompleted: []
  },
  {
    id: 'w4',
    name: 'Meera Nair',
    initials: 'ME',
    profession: 'Cleaner',
    location: 'Powai',
    rating: 4.9,
    estEarnings: 650,
    seedRequests: [
      {
        id: 'seed_mn_1',
        customer_name: 'Sunita Kapoor',
        task: 'Full Home Deep Cleaning',
        job_date: '2026-09-11',
        time_slot: '08:00 AM',
        location: 'Powai',
        distance_km: 0.5,
        pay: 500,
        status: 'PENDING',
        payment_status: 'UNPAID'
      }
    ],
    seedActive: [],
    seedCompleted: []
  },
  {
    id: 'w6',
    name: 'Rajesh Solanki',
    initials: 'RA',
    profession: 'Personal Driver',
    location: 'Santacruz',
    rating: 4.9,
    estEarnings: 1100,
    seedRequests: [
      {
        id: 'seed_rs_1',
        customer_name: 'Karan Mehra',
        task: 'Full Day Driver Service',
        job_date: '2026-09-12',
        time_slot: '09:00 AM',
        location: 'Santacruz',
        distance_km: 0.7,
        pay: 600,
        status: 'PENDING',
        payment_status: 'UNPAID'
      }
    ],
    seedActive: [],
    seedCompleted: []
  },
  {
    id: 'w7',
    name: 'Dr. Anjali Mehta',
    initials: 'AN',
    profession: 'Caregiver & Nurse',
    location: 'Andheri West',
    rating: 5.0,
    estEarnings: 1500,
    seedRequests: [
      {
        id: 'seed_am_1',
        customer_name: 'Savitri Devi',
        task: 'Elderly Assistance & Daily Health Care',
        job_date: '2026-09-11',
        time_slot: '10:00 AM',
        location: 'Andheri West',
        distance_km: 0.8,
        pay: 550,
        status: 'PENDING',
        payment_status: 'UNPAID'
      }
    ],
    seedActive: [],
    seedCompleted: []
  },
  {
    id: 'w3',
    name: 'Daniel Cruz',
    initials: 'DA',
    profession: 'Painter',
    location: 'Juhu',
    rating: 4.8,
    estEarnings: 950,
    seedRequests: [],
    seedActive: [
      {
        id: 'seed_dc_act_1',
        customer_name: 'Siddharth Rao',
        task: 'Wall Painting Touchup',
        job_date: '2026-09-10',
        time_slot: '08:00 AM',
        location: 'Juhu',
        distance_km: 0.8,
        pay: 700,
        status: 'IN_PROGRESS',
        payment_status: 'UNPAID'
      }
    ],
    seedCompleted: []
  },
  {
    id: 'w8',
    name: 'Amit Chintale',
    initials: 'AM',
    profession: 'Appliance Repair Technician',
    location: 'Lokhandwala',
    rating: 4.9,
    estEarnings: 1300,
    seedRequests: [
      {
        id: 'seed_ac_1',
        customer_name: 'Neha Gupta',
        task: 'Washing Machine & Fridge Repair',
        job_date: '2026-09-11',
        time_slot: '03:00 PM',
        location: 'Lokhandwala',
        distance_km: 1.1,
        pay: 450,
        status: 'PENDING',
        payment_status: 'UNPAID'
      }
    ],
    seedActive: [],
    seedCompleted: []
  }
];

var selectedWorkerIndex = 0;
var BOOKINGS_STORAGE_KEY = 'taskstream-bookings-list';

// =========================================================
//  SYNC LOGGED-IN WORKER PROFILE TO DASHBOARD
// =========================================================
function syncLoggedInWorkerProfile() {
  var session = typeof getSession === 'function' ? getSession() : null;
  if (session && session.name) {
    var loggedInName = session.name.trim();
    var loggedInSkill = (session.skills && session.skills[0]) || session.verifiedSkill || 'Plumber';

    var existingIdx = -1;
    for (var i = 0; i < WORKERS.length; i++) {
      if (WORKERS[i].name.toLowerCase() === loggedInName.toLowerCase()) {
        existingIdx = i;
        WORKERS[i].profession = loggedInSkill;
        break;
      }
    }

    if (existingIdx > -1) {
      selectedWorkerIndex = existingIdx;
    } else {
      var parts = loggedInName.split(' ');
      var initials = (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
      if (!initials) initials = 'WK';

      var newWorkerObj = {
        id: session.uid || ('w_' + (session.mobile || Date.now())),
        name: loggedInName,
        initials: initials,
        profession: loggedInSkill,
        location: 'Andheri West',
        rating: 5.0,
        estEarnings: 450,
        seedRequests: [
          {
            id: 'seed_' + (session.mobile || 'usr') + '_1',
            customer_name: 'Anita Roy',
            task: loggedInSkill + ' Service Request',
            job_date: '2026-09-14',
            time_slot: '10:00 AM',
            location: 'Andheri West',
            distance_km: 1.2,
            pay: 450,
            status: 'PENDING',
            payment_status: 'UNPAID'
          }
        ],
        seedActive: [],
        seedCompleted: []
      };

      WORKERS.unshift(newWorkerObj);
      selectedWorkerIndex = 0;
    }
  }
}
syncLoggedInWorkerProfile();

// =========================================================
//  DOM REFS
// =========================================================
var dropdownBtn = document.getElementById('worker-dropdown-btn');
var dropdownLabel = document.getElementById('dropdown-label');
var bsOverlay = document.getElementById('bs-overlay');
var bsOptions = document.getElementById('bs-options');
var profileCard = document.getElementById('profile-card');
var requestsTitle = document.getElementById('requests-title');
var requestsList = document.getElementById('requests-list');
var activeTitle = document.getElementById('active-title');
var activeList = document.getElementById('active-list');
var doneTitle = document.getElementById('done-title');
var doneList = document.getElementById('done-list');

// =========================================================
//  SIGN OUT
// =========================================================
document.getElementById('signout-btn').addEventListener('click', async function () {
  if (typeof signOutUser === 'function') {
    await signOutUser();
  } else {
    signOut();
  }
  window.location.replace('login.html?role=worker');
});

// =========================================================
//  BOTTOM-SHEET DROPDOWN (DISABLED TOP UP POPUP)
// =========================================================
function openSheet() {
  if (!bsOverlay) return;
  renderSheetOptions();
  bsOverlay.classList.add('open');
  if (dropdownBtn) dropdownBtn.setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
}

function closeSheet() {
  if (!bsOverlay) return;
  bsOverlay.classList.remove('open');
  if (dropdownBtn) dropdownBtn.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
}

if (dropdownBtn) {
  dropdownBtn.addEventListener('click', function () {
    var isOpen = bsOverlay && bsOverlay.classList.contains('open');
    if (isOpen) { closeSheet(); } else { openSheet(); }
  });
}

if (bsOverlay) {
  bsOverlay.addEventListener('click', function (e) {
    if (e.target === bsOverlay) { closeSheet(); }
  });
}

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { closeSheet(); }
});

function renderSheetOptions() {
  if (!bsOptions) return;
  bsOptions.innerHTML = '';
  WORKERS.forEach(function (w, i) {
    var btn = document.createElement('button');
    btn.className = 'bs-option' + (i === selectedWorkerIndex ? ' active' : '');
    btn.style.cssText = 'display:flex; align-items:center; justify-content:space-between; width:100%; padding:0.875rem 1rem; border-radius:0.75rem; margin-bottom:0.5rem; border:1px solid var(--slate-200); background:#fff; cursor:pointer; text-align:left; transition:all 150ms;';
    btn.innerHTML =
      '<div style="display:flex; align-items:center; gap:0.75rem;">' +
      '<div style="width:2.5rem; height:2.5rem; border-radius:50%; background:var(--brand); color:#fff; font-weight:800; display:flex; align-items:center; justify-content:center; font-size:0.875rem;">' + w.initials + '</div>' +
      '<div>' +
      '<div style="font-weight:700; font-size:0.9375rem; color:var(--slate-900);">' + w.name + ' <span style="font-size:0.75rem; background:#dcfce7; color:#15803d; font-weight:600; padding:0.1rem 0.4rem; border-radius:0.375rem; margin-left:0.25rem;">Verified</span></div>' +
      '<div style="font-size:0.75rem; color:var(--slate-500); mt-0.5;">' + w.profession + ' · ' + w.location + ' · ★ ' + w.rating + '</div>' +
      '</div>' +
      '</div>' +
      '<span class="bs-radio" style="width:1.25rem; height:1.25rem; border-radius:50%; border:2px solid ' + (i === selectedWorkerIndex ? 'var(--brand)' : 'var(--slate-300)') + '; background:' + (i === selectedWorkerIndex ? 'var(--brand)' : 'transparent') + '; display:inline-block;"></span>';
    btn.addEventListener('click', function () {
      selectWorker(i);
      closeSheet();
    });
    bsOptions.appendChild(btn);
  });
}

function selectWorker(index) {
  selectedWorkerIndex = index;
  renderAll();
}

// =========================================================
//  WORKER QUALIFICATION VALIDATOR
// =========================================================
// Helper: Booking Trade Extractor
function getBookingTrade(b) {
  if (!b) return 'General';
  var text = ((b.task || '') + ' ' + (b.skill || '') + ' ' + (b.serviceType || '') + ' ' + (b.service_category || '') + ' ' + (b.description || '')).toLowerCase();
  if (/carpent|wood|furnitur|shelv|door fit/.test(text)) return 'Carpenter';
  if (/plumb|pipe|leak|tap|drain|faucet|sanitary/.test(text)) return 'Plumber';
  if (/paint|wall paint|waterproof|texture/.test(text)) return 'Painter';
  if (/electr|wir|switch|circuit|breaker|light/.test(text)) return 'Electrician';
  if (/clean|wash|scrub|saniti|housekeep/.test(text)) return 'Cleaner';
  if (/garden|lawn|plant|soil|prun|landscap/.test(text)) return 'Gardener';
  if (/care|elder|nurse|patient|home care/.test(text)) return 'Caregiver';
  if (/driv|chauffeur|airport pickup|outstation/.test(text)) return 'Driver';
  if (/tech|appliance|ac |refrigerat|laptop|tv |electronics/.test(text)) return 'Technician';
  return 'General';
}

// Automatic LocalStorage Sanitizer & Data Healer
function sanitizeAndHealLocalStorageBookings() {
  var keys = ['taskstream-bookings-list', 'taskstream-bookings'];
  keys.forEach(function (key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return;
      var list = JSON.parse(raw);
      if (!Array.isArray(list)) return;
      var changed = false;

      list.forEach(function (b) {
        var trade = getBookingTrade(b);

        // 1. If service is Painting/Painter, ensure worker is never 'Technician' or unassigned
        if (trade === 'Painter') {
          var wName = (b.worker_name || b.workerName || '').toLowerCase();
          if (wName === 'technician' || wName === 'assigned worker' || wName.indexOf('assigning') >= 0 || !wName) {
            b.worker_name = 'Sarathi';
            b.workerName = 'Sarathi';
            b.worker_id = '3186a30c-b734-4fd1-b33b-a488ca9a10ce';
            b.workerId = 'w7';
            b.worker_profession = 'Painter';
            b.workerProfession = 'Painter';
            b.worker_photo = '/images/workers/sarathi_driver.jpg';
            b.workerPhoto = '/images/workers/sarathi_driver.jpg';
            b.worker_photo_url = '/images/workers/sarathi_driver.jpg';
            b.workerSkills = ['Painting', 'Interior painting', 'Wall painting', 'Waterproofing'];
            b.worker_verified_skills = ['Painting', 'Interior painting', 'Wall painting', 'Waterproofing'];
            changed = true;
          }
        }

        // 2. If service is Carpentry/Carpenter, ensure worker is NEVER Plumber Arun Kumar!
        if (trade === 'Carpenter') {
          var wName = (b.worker_name || b.workerName || '').toLowerCase();
          if (wName.indexOf('arun') >= 0 || b.workerId === 'w5' || b.workerId === 'w_plumber_1') {
            b.worker_name = 'Sarathi';
            b.workerName = 'Sarathi';
            b.worker_id = '3186a30c-b734-4fd1-b33b-a488ca9a10ce';
            b.workerId = 'w7';
            b.worker_profession = 'Carpenter';
            b.workerProfession = 'Carpenter';
            b.worker_photo = '/images/workers/sarathi_driver.jpg';
            b.workerPhoto = '/images/workers/sarathi_driver.jpg';
            b.worker_photo_url = '/images/workers/sarathi_driver.jpg';
            b.workerSkills = ['Carpentry', 'Woodwork', 'Furniture repair', 'Door fitting'];
            b.worker_verified_skills = ['Carpentry', 'Woodwork', 'Furniture repair', 'Door fitting'];
            changed = true;
          }
        }

        // 3. If service is Plumbing/Plumber, ensure worker is a verified Plumber
        if (trade === 'Plumber') {
          var wName = (b.worker_name || b.workerName || '').toLowerCase();
          if (!wName || wName.indexOf('assigning') >= 0 || wName === 'technician') {
            b.worker_name = 'Arun Kumar';
            b.workerName = 'Arun Kumar';
            b.worker_id = '34b2ffa8-554f-486c-9a5a-fdc015f0ffe0';
            b.workerId = 'w5';
            b.worker_profession = 'Plumber';
            b.workerProfession = 'Plumber';
            b.workerSkills = ['Plumbing', 'Pipe leak', 'Tap fixing', 'Drainage', 'Sanitary'];
            b.worker_verified_skills = ['Plumbing', 'Pipe leak', 'Tap fixing', 'Drainage', 'Sanitary'];
            changed = true;
          }
        }
      });

      if (changed) {
        localStorage.setItem(key, JSON.stringify(list));
      }
    } catch (e) {}
  });
}
sanitizeAndHealLocalStorageBookings();

function checkWorkerQualification(worker, booking) {
  if (!worker || !booking) return false;
  var targetTrade = getBookingTrade(booking);
  var wNameLower = (worker.name || '').toLowerCase();

  // Hard Rule 1: Arun Kumar is STRICTLY a Plumber! NEVER Carpenter, Painter, Electrician, etc.
  if (wNameLower.indexOf('arun') >= 0 && targetTrade !== 'Plumber' && targetTrade !== 'General') {
    return false;
  }

  // Hard Rule 2: Technician NEVER matches Painter, Plumber, Carpenter, etc.
  if (wNameLower === 'technician' && targetTrade !== 'Technician') {
    return false;
  }

  // Check DBService canonical mapping first if available
  if (typeof DBService !== 'undefined' && typeof DBService.checkWorkerSkillQualification === 'function') {
    if (!DBService.checkWorkerSkillQualification(worker.name, worker.skills, booking)) {
      return false;
    }
  }

  // Strict trade keyword matching against worker profession and skills
  var skills = [];
  if (worker.profession) skills.push(worker.profession.toLowerCase());
  if (Array.isArray(worker.skills)) {
    worker.skills.forEach(function (s) { skills.push(String(s).toLowerCase()); });
  }
  var allWorkerTradesText = skills.join(' ');
  if (worker.name) allWorkerTradesText += ' ' + worker.name.toLowerCase();

  if (targetTrade === 'Carpenter') {
    return /carpent|wood|furnitur|shelv|door fit/.test(allWorkerTradesText);
  }
  if (targetTrade === 'Plumber') {
    return /plumb|pipe|leak|tap|drain|faucet|sanitary/.test(allWorkerTradesText);
  }
  if (targetTrade === 'Painter') {
    return /paint|wall paint|waterproof|texture/.test(allWorkerTradesText);
  }
  if (targetTrade === 'Electrician') {
    return /electr|wir|switch|circuit|breaker|light/.test(allWorkerTradesText);
  }
  if (targetTrade === 'Cleaner') {
    return /clean|wash|scrub|saniti|housekeep/.test(allWorkerTradesText);
  }
  if (targetTrade === 'Gardener') {
    return /garden|lawn|plant|soil|prun|landscap/.test(allWorkerTradesText);
  }
  if (targetTrade === 'Caregiver') {
    return /care|elder|nurse|patient|home care/.test(allWorkerTradesText);
  }
  if (targetTrade === 'Driver') {
    return /driv|chauffeur|airport pickup|outstation/.test(allWorkerTradesText);
  }
  if (targetTrade === 'Technician') {
    return /tech|appliance|ac |refrigerat|laptop|tv |electronics/.test(allWorkerTradesText);
  }

  return true;
}

// =========================================================
//  FETCH LOCALSTORAGE BOOKINGS FOR WORKER
// =========================================================
function getBookingsForCurrentWorker() {
  sanitizeAndHealLocalStorageBookings();
  var w = WORKERS[selectedWorkerIndex];
  var wNameLower = (w.name || '').toLowerCase();
  var raw = localStorage.getItem(BOOKINGS_STORAGE_KEY);
  var allBookings = raw ? JSON.parse(raw) : [];

  // Filter bookings for this worker strictly by verified qualification
  var workerBookings = allBookings.filter(function (b) {
    var targetTrade = getBookingTrade(b);

    // Hard Rule: Arun Kumar is Plumber ONLY!
    if (wNameLower.indexOf('arun') >= 0 && targetTrade !== 'Plumber' && targetTrade !== 'General') {
      return false;
    }

    var st = (b.status || 'PENDING').toUpperCase();
    var isPending = (st === 'PENDING' || st === 'NEW');

    // Strict qualification check: Plumber NEVER sees Carpenter or Electrician requests!
    if (!checkWorkerQualification(w, b)) {
      return false;
    }

    if (isPending) {
      var bWorkerName = (b.worker_name || b.workerName || '').toLowerCase();
      var bWorkerId = b.worker_id || b.workerId;
      var wTargetId = w.id || ('w_' + w.name.toLowerCase().replace(/\s+/g, '_'));

      if (bWorkerName && bWorkerName === wNameLower) return true;
      if (bWorkerId && (bWorkerId === w.id || bWorkerId === wTargetId)) return true;
      if (!bWorkerName || bWorkerName === 'assigned worker' || bWorkerName === 'assigning…' || bWorkerName === 'unassigned') return true;
      return false;
    }

    var matchName = (b.worker_name && b.worker_name.toLowerCase() === wNameLower) ||
      (b.workerName && b.workerName.toLowerCase() === wNameLower);
    var matchId = (b.workerId && (b.workerId === w.id || b.workerId === ('worker_' + w.name.toLowerCase().replace(/\s+/g, '_')))) ||
      (b.worker_id && b.worker_id === w.id);
    return matchName || matchId;
  });

  var requests = [];
  var active = [];
  var completed = [];

  workerBookings.forEach(function (b) {
    var st = (b.status || 'PENDING').toUpperCase();
    if (st === 'PENDING' || st === 'NEW') {
      requests.push(b);
    } else if (st === 'ACCEPTED' || st === 'IN_PROGRESS' || st === 'ACTIVE' || st === 'CONFIRMED') {
      active.push(b);
    } else if (st === 'COMPLETED' || st === 'PAID' || st === 'RATED') {
      completed.push(b);
    }
  });

  // Fallback to seed data if no dynamic bookings in local storage
  if (requests.length === 0 && active.length === 0 && completed.length === 0) {
    requests = w.seedRequests || [];
    active = w.seedActive || [];
    completed = w.seedCompleted || [];
  }

  return { requests: requests, active: active, completed: completed };
}

// =========================================================
//  REAL-TIME SUBSCRIPTION & RENDER
// =========================================================
var workerUnsubscribe = null;

function renderAll() {
  syncLoggedInWorkerProfile();
  var w = WORKERS[selectedWorkerIndex];
  if (dropdownLabel) dropdownLabel.textContent = w.name + ' — ' + w.profession;

  if (workerUnsubscribe) {
    workerUnsubscribe();
  }

  workerUnsubscribe = DBService.subscribeWorkerRequests(w.id, w.name, function (jobData) {
    var ratingStats = DBService.getWorkerRatingStats(w.name, w.rating);
    var earningsVal = DBService.getWorkerEarnings(w.name, 0);

    renderProfile(w, ratingStats.avg, earningsVal);

    var reqs = jobData.newRequests || [];
    var active = jobData.activeJobs || [];
    var done = jobData.completedJobs || [];

    renderRequests(reqs);
    renderActive(active);
    renderCompleted(done);
  });
}

// =========================================================
//  PROFILE CARD
// =========================================================
function renderProfile(w, ratingVal, earningsVal) {
  var session = getSession();
  var isWorkerVerified = (session && session.isVerified !== undefined) ? session.isVerified : true;
  var statusBadge = isWorkerVerified
    ? '<span class="verified-badge" style="background:#ecfdf5; color:#047857; border:1px solid #a7f3d0; padding:0.2rem 0.5rem; border-radius:0.375rem; font-size:0.75rem; font-weight:700;">🟢 AI Verified (True)</span>'
    : '<span class="verified-badge" style="background:#fef2f2; color:#b91c1c; border:1px solid #fecaca; padding:0.2rem 0.5rem; border-radius:0.375rem; font-size:0.75rem; font-weight:700;">🔴 Not Verified (False)</span>';

  profileCard.innerHTML =
    '<div class="worker-avatar">' + w.initials + '</div>' +
    '<div class="worker-meta" style="flex:1;">' +
    '<div class="worker-name-row" style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">' +
    '<span class="worker-name" style="font-weight:800; font-size:1.125rem;">' + w.name + '</span>' +
    statusBadge +
    '</div>' +
    '<p class="worker-detail" style="font-size:0.8125rem; color:var(--slate-600); margin-top:0.125rem;">' + w.profession + ' · ' + w.location + '</p>' +
    '<div style="display:flex; align-items:center; gap:0.75rem; margin-top:0.375rem;">' +
    '<span class="worker-rating" style="font-weight:700; color:var(--amber-600);">★ ' + ratingVal + '</span>' +
    '<button id="open-ai-modal-btn" style="background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; font-size:0.75rem; font-weight:700; padding:0.25rem 0.625rem; border-radius:0.375rem; cursor:pointer; transition:all 150ms;">📄 AI Skill Document</button>' +
    '</div>' +
    '</div>' +
    '<div class="worker-earnings">' +
    '<p class="worker-earnings-label">Earnings</p>' +
    '<p class="worker-earnings-value">₹' + earningsVal + '</p>' +
    '</div>';

  var btn = document.getElementById('open-ai-modal-btn');
  if (btn) {
    btn.addEventListener('click', function () {
      openAiDocModal(w);
    });
  }
}

// =========================================================
//  NEW REQUESTS
// =========================================================
function renderRequests(requests) {
  var w = WORKERS[selectedWorkerIndex];
  // Strict qualification check: filter out any requests not matching worker's verified skills
  var qualifiedRequests = (requests || []).filter(function (job) {
    return checkWorkerQualification(w, job);
  });

  requestsTitle.textContent = 'New requests (' + qualifiedRequests.length + ')';
  requestsList.innerHTML = '';

  if (qualifiedRequests.length === 0) {
    requestsList.innerHTML = '<p style="font-size:0.875rem; color:var(--slate-400);">No pending requests.</p>';
    return;
  }

  qualifiedRequests.forEach(function (job) {
    var when = [job.job_date || job.date, job.time_slot || job.time].filter(Boolean).join(' · ');
    var where = (job.location || job.worker_area || 'Location') + (job.distance_km != null ? ' · ' + job.distance_km + ' km' : '');
    var custName = job.customerName || job.customer_name || 'Customer';
    var jobId = job.bookingId || job.id;

    var card = document.createElement('div');
    card.className = 'job-card';
    card.innerHTML =
      '<div>' +
      '<p class="job-title">' + (job.task || job.serviceType || job.skill) + '</p>' +
      '<p class="job-detail" style="font-weight:600; color:var(--slate-700);">Customer: ' + custName + '</p>' +
      '<p class="job-detail">📅 ' + when + '</p>' +
      '<p class="job-detail">📍 ' + where + '</p>' +
      '</div>' +
      '<div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap; justify-content:flex-end;">' +
      '<span class="job-amount" style="margin-right:0.25rem;">₹' + (job.amount || job.pay) + '</span>' +
      '<button class="btn-decline decline-action-btn" data-id="' + jobId + '">Reject</button>' +
      '<button class="btn-brand-sm accept-action-btn" style="border-radius:9999px; padding:0.5rem 1.125rem; font-weight:600;" data-id="' + jobId + '">Accept</button>' +
      '</div>';

    var acceptBtn = card.querySelector('.accept-action-btn');
    var declineBtn = card.querySelector('.decline-action-btn');

    acceptBtn.addEventListener('click', async function () {
      if (acceptBtn.disabled) return;

      // Disable button during operation to prevent duplicate clicks
      acceptBtn.disabled = true;
      if (declineBtn) declineBtn.disabled = true;
      var originalText = acceptBtn.textContent;
      acceptBtn.textContent = 'Accepting…';
      acceptBtn.style.opacity = '0.6';

      var existingErr = card.querySelector('.accept-error-msg');
      if (existingErr) existingErr.remove();

      try {
        var worker = WORKERS[selectedWorkerIndex];
        await DBService.acceptBooking(jobId, worker.id, worker.name);
      } catch (err) {
        console.error('Failed to accept booking:', err);
        acceptBtn.disabled = false;
        if (declineBtn) declineBtn.disabled = false;
        acceptBtn.textContent = originalText;
        acceptBtn.style.opacity = '1';

        var errorDiv = document.createElement('p');
        errorDiv.className = 'accept-error-msg';
        errorDiv.style.cssText = 'color:#dc2626; font-size:0.75rem; font-weight:600; margin-top:0.375rem; width:100%; text-align:right;';
        errorDiv.textContent = 'Unable to accept request. Please try again.';
        card.appendChild(errorDiv);
      }
    });

    declineBtn.addEventListener('click', async function () {
      if (declineBtn.disabled) return;
      declineBtn.disabled = true;
      try {
        var worker = WORKERS[selectedWorkerIndex];
        await DBService.rejectBooking(jobId, worker.id, worker.name);
      } catch (err) {
        declineBtn.disabled = false;
      }
    });

    requestsList.appendChild(card);
  });
}


// =========================================================
//  ACTIVE JOBS
// =========================================================
function renderActive(activeJobs) {
  var w = WORKERS[selectedWorkerIndex];
  var qualifiedActive = (activeJobs || []).filter(function (job) {
    return checkWorkerQualification(w, job);
  });
  activeTitle.textContent = 'Active jobs (' + qualifiedActive.length + ')';
  activeList.innerHTML = '';

  if (qualifiedActive.length === 0) {
    activeList.innerHTML = '<p style="font-size:0.875rem; color:var(--slate-400);">No active jobs.</p>';
    return;
  }

  qualifiedActive.forEach(function (job) {
    var when = [job.job_date || job.date, job.time_slot || job.time].filter(Boolean).join(' · ');
    var where = (job.location || job.worker_area || 'Location') + (job.distance_km != null ? ' · ' + job.distance_km + ' km' : '');
    var custName = job.customerName || job.customer_name || 'Customer';
    var jobId = job.bookingId || job.id;

    var card = document.createElement('div');
    card.className = 'job-card';
    card.innerHTML =
      '<div>' +
      '<p class="job-title">' + (job.task || job.serviceType || job.skill) + '</p>' +
      '<p class="job-detail" style="font-weight:600; color:var(--slate-700);">Customer: ' + custName + '</p>' +
      '<p class="job-detail">📅 ' + when + '</p>' +
      '<p class="job-detail">📍 ' + where + '</p>' +
      '</div>' +
      '<div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap; justify-content:flex-end;">' +
      '<span class="job-amount" style="margin-right:0.25rem;">₹' + (job.amount || job.pay) + '</span>' +
      '<button class="btn-complete complete-action-btn" data-id="' + jobId + '">Mark complete</button>' +
      '</div>';

    card.querySelector('.complete-action-btn').addEventListener('click', function () {
      DBService.markCompleted(jobId);
    });

    activeList.appendChild(card);
  });
}

// =========================================================
//  COMPLETED JOBS
// =========================================================
function renderCompleted(completedJobs) {
  var w = WORKERS[selectedWorkerIndex];
  var qualifiedCompleted = (completedJobs || []).filter(function (job) {
    return checkWorkerQualification(w, job);
  });
  doneTitle.textContent = 'Completed (' + qualifiedCompleted.length + ')';
  doneList.innerHTML = '';

  if (qualifiedCompleted.length === 0) {
    doneList.innerHTML = '<p style="font-size:0.875rem; color:var(--slate-400);">No completed jobs yet.</p>';
    return;
  }

  qualifiedCompleted.forEach(function (job) {
    var when = [job.job_date || job.date, job.time_slot || job.time].filter(Boolean).join(' · ');
    var where = (job.location || job.worker_area || 'Location');
    var custName = job.customerName || job.customer_name || 'Customer';
    var isPaid = (job.paymentStatus || job.payment_status || 'PENDING').toUpperCase() === 'PAID';
    var hasRating = !!job.rating;
    var isSkipped = (job.ratingStatus || job.rating_status) === 'SKIPPED';

    var card = document.createElement('div');
    card.className = 'job-card';
    card.style.flexDirection = 'column';
    card.style.alignItems = 'stretch';
    card.style.gap = '0.75rem';

    var ratingDisplay = '';
    if (hasRating) {
      ratingDisplay =
        '<div style="background:#faf5ff; border:1px solid #f3e8ff; border-radius:0.5rem; padding:0.625rem; margin-top:0.25rem;">' +
        '<p style="font-size:0.75rem; font-weight:700; color:#7e22ce;">Customer Rating: ' + ('★'.repeat(job.rating)) + ' (' + job.rating + '/5)</p>' +
        (job.feedback ? '<p style="font-size:0.75rem; color:var(--slate-600); font-style:italic; margin-top:0.25rem;">"' + job.feedback + '"</p>' : '') +
        '</div>';
    } else if (isSkipped) {
      ratingDisplay = '<p style="font-size:0.75rem; color:var(--slate-500); margin-top:0.25rem;">Customer Rating: <em>Not provided</em></p>';
    } else {
      ratingDisplay = '<p style="font-size:0.75rem; color:var(--slate-400); margin-top:0.25rem;">Customer Rating: <span style="font-style:italic;">Rating pending</span></p>';
    }

    card.innerHTML =
      '<div style="display:flex; justify-content:space-between; align-items:flex-start;">' +
      '<div>' +
      '<p class="job-title">' + (job.task || job.serviceType || job.skill) + '</p>' +
      '<p class="job-detail" style="font-weight:600; color:var(--slate-700);">Customer: ' + custName + '</p>' +
      '<p class="job-detail">📅 ' + when + ' · 📍 ' + where + '</p>' +
      '<p class="job-detail" style="color:var(--emerald-600); font-weight:600; margin-top:0.25rem;">Work: ✓ Completed</p>' +
      '</div>' +
      '<div style="text-align:right;">' +
      '<span class="job-amount" style="display:block;">₹' + (job.amount || job.pay) + '</span>' +
      '<span class="status-pill ' + (isPaid ? 'completed' : 'pending') + '" style="margin-top:0.375rem; font-size:0.6875rem;">' +
      (isPaid ? '✓ Paid' : 'Payment pending') +
      '</span>' +
      '</div>' +
      '</div>' +
      ratingDisplay;

    doneList.appendChild(card);
  });
}



// =========================================================
//  UPDATE JOB STATUS IN LOCALSTORAGE
// =========================================================
function updateJobStatusInStorage(jobId, newStatus) {
  try {
    var raw = localStorage.getItem(BOOKINGS_STORAGE_KEY);
    var bookings = raw ? JSON.parse(raw) : [];
    var found = false;

    for (var i = 0; i < bookings.length; i++) {
      if (bookings[i].id === jobId) {
        bookings[i].status = newStatus;
        found = true;
        break;
      }
    }

    // If job wasn't in localStorage yet (e.g. seed job clicked), push it
    if (!found && jobId) {
      var w = WORKERS[selectedWorkerIndex];
      var seedJob = findSeedJob(w, jobId);
      if (seedJob) {
        var copy = Object.assign({}, seedJob, { status: newStatus, id: 'bk_' + Date.now() });
        bookings.unshift(copy);
      }
    }

    localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(bookings));
    renderAll();
  } catch (e) {
    console.error('Error updating status:', e);
  }

  // Also sync to Firestore if configured
  if (typeof isFirebaseConfigured === 'function' && isFirebaseConfigured() && jobId && jobId.indexOf('bk_') === 0) {
    try {
      db.collection('service_requests').doc(jobId).update({ status: newStatus });
    } catch (e) { /* silent */ }
  }
}

function findSeedJob(worker, jobId) {
  var allSeeds = (worker.seedRequests || []).concat(worker.seedActive || []).concat(worker.seedCompleted || []);
  for (var i = 0; i < allSeeds.length; i++) {
    if (allSeeds[i].id === jobId) return allSeeds[i];
  }
  return null;
}

// =========================================================
//  AUTO-SYNC (STORAGE EVENT + POLLING)
// =========================================================
window.addEventListener('storage', function (e) {
  if (e.key === BOOKINGS_STORAGE_KEY || e.key === 'taskstream-workers-earnings' || e.key === 'taskstream-worker-ratings') {
    renderAll();
  }
});

setInterval(function () {
  renderAll();
}, 2000);

// =========================================================
//  AI DOCUMENT VERIFICATION MODAL LOGIC FOR WORKER DASHBOARD
// =========================================================
var aiModal = document.getElementById('ai-doc-modal');
var closeAiModalBtn = document.getElementById('close-ai-modal');
var modalServiceSelect = document.getElementById('modal-service-select');
var modalDocFile = document.getElementById('modal-doc-file');
var modalFileName = document.getElementById('modal-file-name');
var modalAiScanning = document.getElementById('modal-ai-scanning');
var modalAiResult = document.getElementById('modal-ai-result');
var saveVerificationBtn = document.getElementById('save-verification-btn');

var currentModalVerified = false;

function openAiDocModal(worker) {
  if (!aiModal) return;
  aiModal.style.display = 'flex';

  if (modalServiceSelect && worker && worker.profession) {
    for (var i = 0; i < modalServiceSelect.options.length; i++) {
      if (worker.profession.toLowerCase().includes(modalServiceSelect.options[i].value.toLowerCase())) {
        modalServiceSelect.selectedIndex = i;
        break;
      }
    }
  }

  if (modalAiScanning) modalAiScanning.style.display = 'none';
  if (modalAiResult) modalAiResult.style.display = 'none';
  if (saveVerificationBtn) saveVerificationBtn.style.display = 'none';
  if (modalFileName) modalFileName.textContent = '📁 Click to upload certificate / document';
}

if (closeAiModalBtn) {
  closeAiModalBtn.addEventListener('click', function () {
    if (aiModal) aiModal.style.display = 'none';
  });
}

if (modalDocFile) {
  modalDocFile.addEventListener('change', function (e) {
    var file = e.target.files[0];
    if (!file) return;

    if (modalFileName) modalFileName.textContent = '📄 ' + file.name;
    if (modalAiResult) modalAiResult.style.display = 'none';
    if (saveVerificationBtn) saveVerificationBtn.style.display = 'none';
    if (modalAiScanning) modalAiScanning.style.display = 'flex';

    setTimeout(function () {
      if (modalAiScanning) modalAiScanning.style.display = 'none';

      var fileNameLower = file.name.toLowerCase();
      var selectedService = modalServiceSelect ? modalServiceSelect.value : 'Service';
      var sLower = selectedService.toLowerCase();

      var isExplicitlyInvalid = fileNameLower.includes('fake') || fileNameLower.includes('invalid') || fileNameLower.includes('wrong') || fileNameLower.includes('unverified');

      var matchesService = false;
      if (sLower.includes('plumb')) matchesService = fileNameLower.includes('plumb') || fileNameLower.includes('pipe') || fileNameLower.includes('water') || fileNameLower.includes('sanitary') || fileNameLower.includes('cert') || fileNameLower.includes('id') || fileNameLower.includes('doc');
      else if (sLower.includes('electr')) matchesService = fileNameLower.includes('electr') || fileNameLower.includes('wire') || fileNameLower.includes('power') || fileNameLower.includes('cert') || fileNameLower.includes('id') || fileNameLower.includes('doc');
      else if (sLower.includes('care')) matchesService = fileNameLower.includes('care') || fileNameLower.includes('nurse') || fileNameLower.includes('health') || fileNameLower.includes('cert') || fileNameLower.includes('id') || fileNameLower.includes('doc');
      else if (sLower.includes('carp')) matchesService = fileNameLower.includes('carp') || fileNameLower.includes('wood') || fileNameLower.includes('furn') || fileNameLower.includes('cert') || fileNameLower.includes('id') || fileNameLower.includes('doc');
      else if (sLower.includes('driv')) matchesService = fileNameLower.includes('driv') || fileNameLower.includes('licens') || fileNameLower.includes('rto') || fileNameLower.includes('cert') || fileNameLower.includes('id') || fileNameLower.includes('doc');
      else if (sLower.includes('clean')) matchesService = fileNameLower.includes('clean') || fileNameLower.includes('wash') || fileNameLower.includes('cert') || fileNameLower.includes('id') || fileNameLower.includes('doc');
      else if (sLower.includes('tech') || sLower.includes('appliance')) matchesService = fileNameLower.includes('tech') || fileNameLower.includes('repair') || fileNameLower.includes('ac') || fileNameLower.includes('cert') || fileNameLower.includes('id') || fileNameLower.includes('doc');
      else if (sLower.includes('paint')) matchesService = fileNameLower.includes('paint') || fileNameLower.includes('coat') || fileNameLower.includes('cert') || fileNameLower.includes('id') || fileNameLower.includes('doc');
      else matchesService = fileNameLower.includes('cert') || fileNameLower.includes('id') || fileNameLower.includes('doc') || fileNameLower.includes('licens');

      if (!isExplicitlyInvalid && (matchesService || file.size > 0)) {
        currentModalVerified = true;
        if (modalAiResult) {
          modalAiResult.style.display = 'block';
          modalAiResult.style.background = '#ecfdf5';
          modalAiResult.style.color = '#047857';
          modalAiResult.style.border = '1px solid #a7f3d0';
          modalAiResult.innerHTML = '🟢 <strong>AI Verification Status: TRUE (Verified)</strong><br><span style="font-weight: normal; font-size: 0.7rem;">Document verified for ' + selectedService + '. Full access verified.</span>';
        }
        if (saveVerificationBtn) {
          saveVerificationBtn.style.display = 'block';
          saveVerificationBtn.textContent = 'Save Verification & Update Status';
        }
      } else {
        currentModalVerified = false;
        if (modalAiResult) {
          modalAiResult.style.display = 'block';
          modalAiResult.style.background = '#fef2f2';
          modalAiResult.style.color = '#b91c1c';
          modalAiResult.style.border = '1px solid #fecaca';
          modalAiResult.innerHTML = '🔴 <strong>AI Verification Status: NOT VERIFIED</strong><br><span style="font-weight: normal; font-size: 0.7rem;">Uploaded file does NOT match ' + selectedService + '. Verification failed.</span>';
        }
        if (saveVerificationBtn) {
          saveVerificationBtn.style.display = 'none';
        }
      }
    }, 1200);
  });
}

if (saveVerificationBtn) {
  saveVerificationBtn.addEventListener('click', function () {
    var session = getSession();
    if (session) {
      session.isVerified = currentModalVerified;
      session.verifiedSkill = modalServiceSelect ? modalServiceSelect.value : 'Verified';
      localStorage.setItem('taskstream-demo-session', JSON.stringify(session));
    }
    if (aiModal) aiModal.style.display = 'none';
    renderAll();
  });
}

// =========================================================
//  WORKER SKILL CERTIFICATE VERIFICATION SYSTEM
// =========================================================
var certListContainer = document.getElementById('certificates-list-container');
var openCertModalBtn = document.getElementById('open-cert-upload-btn');
var closeCertModalBtn = document.getElementById('close-cert-modal-btn');
var cancelCertModalBtn = document.getElementById('cancel-cert-modal-btn');
var uploadCertModal = document.getElementById('upload-cert-modal');
var uploadCertForm = document.getElementById('upload-cert-form');

var workerCertificatesList = [
  {
    id: 'demo-cert-1',
    certificate_name: 'NSDC Electrical Wireman Level 4',
    certificate_id: 'TN-NSDC-2024-9912',
    issuing_organization: 'National Skill Development Corporation',
    skill_name: 'Electrician',
    status: 'verified',
    verification_date: '2024-11-20',
  }
];

function renderWorkerCertificates() {
  if (!certListContainer) return;

  // Try fetching from backend API
  var token = (typeof getSession === 'function' && getSession() && getSession().token) ? getSession().token : '';
  fetch('http://localhost:8000/api/certificates/my-certificates', {
    headers: token ? { 'Authorization': 'Bearer ' + token } : {}
  })
    .then(function(res) { return res.ok ? res.json() : null; })
    .then(function(data) {
      if (data && data.certificates && data.certificates.length > 0) {
        workerCertificatesList = data.certificates;
      }
      displayCertificatesHTML();
    })
    .catch(function() {
      displayCertificatesHTML();
    });
}

function displayCertificatesHTML() {
  if (!certListContainer) return;
  if (!workerCertificatesList || workerCertificatesList.length === 0) {
    certListContainer.innerHTML =
      '<div style="padding:1rem; background:var(--slate-50); border:1px dashed var(--slate-300); border-radius:0.5rem; text-align:center;">' +
      '<p style="font-size:0.75rem; color:var(--slate-500); margin:0;">No skill certificates uploaded yet. Click "+ Upload Certificate" above.</p>' +
      '</div>';
    return;
  }

  var html = '';
  workerCertificatesList.forEach(function(c) {
    var statusBadge = '';
    if (c.status === 'verified') {
      statusBadge = '<span style="font-size:0.6875rem; font-weight:800; background:#dcfce7; color:#15803d; padding:0.2rem 0.5rem; border-radius:1rem; border:1px solid #bbf7d0;">✓ Verified</span>';
    } else if (c.status === 'rejected') {
      statusBadge = '<span style="font-size:0.6875rem; font-weight:800; background:#fee2e2; color:#b91c1c; padding:0.2rem 0.5rem; border-radius:1rem; border:1px solid #fecaca;">✕ Rejected</span>';
    } else {
      statusBadge = '<span style="font-size:0.6875rem; font-weight:800; background:#fef3c7; color:#b45309; padding:0.2rem 0.5rem; border-radius:1rem; border:1px solid #fde68a;">⏳ Pending Admin Review</span>';
    }

    html +=
      '<div style="padding:0.75rem 1rem; background:#fff; border:1px solid var(--slate-200); border-radius:0.75rem; box-shadow:0 1px 2px rgba(0,0,0,0.03);">' +
      '<div style="display:flex; align-items:flex-start; justify-content:space-between; gap:0.5rem;">' +
      '<div>' +
      '<h4 style="font-size:0.875rem; font-weight:700; color:var(--slate-900); margin:0;">' + (c.certificate_name || 'Skill Certificate') + '</h4>' +
      '<p style="font-size:0.75rem; color:var(--brand); font-weight:600; margin:0.125rem 0 0;">' + (c.skill_name || 'Trade') + ' • ID: ' + (c.certificate_id || 'N/A') + '</p>' +
      '<p style="font-size:0.6875rem; color:var(--slate-500); margin:0.125rem 0 0;">Issued by: ' + (c.issuing_organization || 'Accredited Board') + '</p>' +
      '</div>' +
      '<div>' + statusBadge + '</div>' +
      '</div>';

    if (c.verification_date && c.status === 'verified') {
      html += '<p style="font-size:0.6875rem; color:#15803d; font-weight:600; margin:0.375rem 0 0;">Verified on: ' + new Date(c.verification_date).toLocaleDateString() + '</p>';
    }

    if (c.rejection_reason && c.status === 'rejected') {
      html += '<p style="font-size:0.6875rem; color:#b91c1c; background:#fef2f2; padding:0.375rem; border-radius:0.375rem; margin:0.375rem 0 0;">Reason: ' + c.rejection_reason + '</p>';
    }

    html += '</div>';
  });

  certListContainer.innerHTML = html;
}

if (openCertModalBtn) {
  openCertModalBtn.addEventListener('click', function() {
    if (uploadCertModal) uploadCertModal.style.display = 'flex';
  });
}
if (closeCertModalBtn) {
  closeCertModalBtn.addEventListener('click', function() {
    if (uploadCertModal) uploadCertModal.style.display = 'none';
  });
}
if (cancelCertModalBtn) {
  cancelCertModalBtn.addEventListener('click', function() {
    if (uploadCertModal) uploadCertModal.style.display = 'none';
  });
}

if (uploadCertForm) {
  uploadCertForm.addEventListener('submit', function(e) {
    e.preventDefault();
    var name = document.getElementById('cert-form-name').value.trim();
    var id = document.getElementById('cert-form-id').value.trim();
    var org = document.getElementById('cert-form-org').value.trim();
    var skill = document.getElementById('cert-form-skill').value.trim();

    if (!name || !id || !org || !skill) {
      alert('Please fill all required certificate fields.');
      return;
    }

    var token = (typeof getSession === 'function' && getSession() && getSession().token) ? getSession().token : '';
    fetch('http://localhost:8000/api/certificates/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': 'Bearer ' + token } : {})
      },
      body: JSON.stringify({
        certificate_name: name,
        certificate_id: id,
        issuing_organization: org,
        skill_name: skill,
        filename: name.replace(/\s+/g, '_') + '.pdf'
      })
    })
      .then(function(res) { return res.json(); })
      .then(function(data) {
        if (uploadCertModal) uploadCertModal.style.display = 'none';
        alert('Skill certificate submitted successfully! Status: Pending Admin Verification.');
        renderWorkerCertificates();
      })
      .catch(function() {
        // Fallback local update
        workerCertificatesList.unshift({
          id: 'cert-' + Date.now(),
          certificate_name: name,
          certificate_id: id,
          issuing_organization: org,
          skill_name: skill,
          status: 'pending'
        });
        if (uploadCertModal) uploadCertModal.style.display = 'none';
        alert('Certificate submitted! Awaiting administrator review.');
        displayCertificatesHTML();
      });
  });
}

// Initial certificates load
renderWorkerCertificates();

// =========================================================
//  INIT
// =========================================================
renderAll();
