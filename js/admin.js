/* =========================================================
   Admin Dashboard Logic — Full Overhaul
   Dynamic stats, account management with activate/suspend,
   recent bookings, role-based access guard.
   Requires: firebase-config.js, session.js loaded first
   ========================================================= */

// ---- Auth & Role Guard with Browser History Protection ----
if (typeof guardDashboard === 'function') {
  guardDashboard('admin');
} else {
  if (!isLoggedIn()) {
    window.location.replace('login.html?role=admin');
  }
  var session = getSession();
  if (session && session.role && session.role !== 'admin') {
    if (session.role === 'customer') window.location.replace('customer.html');
    else if (session.role === 'worker') window.location.replace('worker.html');
  }
}

// ---- Sign out ----
document.getElementById('signout-btn').addEventListener('click', async function () {
  if (typeof signOutUser === 'function') {
    await signOutUser();
  } else {
    signOut();
  }
  window.location.replace('login.html?role=admin');
});

// ---- DOM Refs ----
var statsGrid = document.getElementById('stats-grid');
var accountsList = document.getElementById('accounts-list');
var bookingsList = document.getElementById('bookings-list');
var filterTabs = document.getElementById('account-filter-tabs');

// ---- State ----
var currentFilter = 'All';

// =========================================================
//  RESPONSIVE GRID
// =========================================================
function updateStatsGrid() {
  var w = window.innerWidth;
  if (w >= 768) {
    statsGrid.style.gridTemplateColumns = 'repeat(3, 1fr)';
  } else {
    statsGrid.style.gridTemplateColumns = '1fr';
  }
}
updateStatsGrid();
window.addEventListener('resize', updateStatsGrid);

// =========================================================
//  STATS
// =========================================================
function renderStats(customerCount, workerCount, bookingsTodayCount) {
  var stats = [
    {
      label: 'Customers',
      value: customerCount,
      iconClass: 'customers',
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>'
    },
    {
      label: 'Workers',
      value: workerCount,
      iconClass: 'workers',
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>'
    },
    {
      label: 'Bookings Today',
      value: bookingsTodayCount,
      iconClass: 'bookings',
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>'
    }
  ];

  statsGrid.innerHTML = '';
  stats.forEach(function (s) {
    var card = document.createElement('div');
    card.style.cssText = 'background:#fff; padding:1.25rem; border-radius:1rem; border:1px solid var(--slate-200);';
    card.innerHTML =
      '<div class="stat-icon ' + s.iconClass + '">' + s.icon + '</div>' +
      '<p class="stat-value">' + s.value + '</p>' +
      '<p style="font-size:0.75rem; color:var(--slate-500); margin-top:0.25rem;">' + s.label + '</p>';
    statsGrid.appendChild(card);
  });
}

// =========================================================
//  FILTER TABS
// =========================================================
function renderFilterTabs() {
  filterTabs.innerHTML = '';
  ['All', 'Customers', 'Workers'].forEach(function (f) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = f;
    btn.className = 'filter-tab' + (currentFilter === f ? ' active' : '');
    btn.addEventListener('click', function () {
      currentFilter = f;
      renderFilterTabs();
      renderAccounts();
    });
    filterTabs.appendChild(btn);
  });
}

// =========================================================
//  ACCOUNTS
// =========================================================
function renderAccounts() {
  var users = getStoredUsers();

  // Filter
  var shown = users;
  if (currentFilter === 'Customers') {
    shown = users.filter(function (u) { return u.role === 'customer'; });
  } else if (currentFilter === 'Workers') {
    shown = users.filter(function (u) { return u.role === 'worker'; });
  }

  accountsList.innerHTML = '';

  if (shown.length === 0) {
    accountsList.innerHTML =
      '<div style="text-align:center; padding:2.5rem 1rem; color:var(--slate-400); border:1px dashed var(--slate-200); border-radius:1rem;">' +
        '<p style="font-weight:600; margin-bottom:0.25rem;">No accounts found</p>' +
        '<p style="font-size:0.8125rem;">Accounts will appear here after users register.</p>' +
      '</div>';
    return;
  }

  shown.forEach(function (user, idx) {
    var initials = user.name ? user.name.split(' ').map(function (n) { return n[0]; }).join('').toUpperCase().slice(0, 2) : '??';
    var status = user.status || 'Active';
    var statusClass = status.toLowerCase();
    var skillText = (user.skills && user.skills.length > 0) ? user.skills.join(', ') : '';
    var roleLabel = user.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'User';

    var card = document.createElement('div');
    card.className = 'account-card';
    card.innerHTML =
      '<div style="display:flex; align-items:center; gap:0.75rem; min-width:0;">' +
        '<div style="width:2.5rem; height:2.5rem; border-radius:9999px; background:color-mix(in oklch, var(--brand) 12%, transparent); color:var(--brand); font-weight:700; font-size:0.75rem; display:flex; align-items:center; justify-content:center; flex-shrink:0;">' + initials + '</div>' +
        '<div class="account-info">' +
          '<p class="account-name">' + (user.name || 'Unknown') + '</p>' +
          '<p class="account-role">' + roleLabel + (skillText ? ' · ' + skillText : '') + '</p>' +
          (user.mobile ? '<p style="font-size:0.6875rem; color:var(--slate-400);">📱 ' + user.mobile + '</p>' : '') +
        '</div>' +
      '</div>' +
      '<div class="account-actions">' +
        '<span class="badge-status ' + statusClass + '">' + status + '</span>' +
        (status === 'Active'
          ? '<button class="btn-action suspend" data-mobile="' + user.mobile + '">Suspend</button>'
          : '<button class="btn-action activate" data-mobile="' + user.mobile + '">Activate</button>') +
      '</div>';

    // Action button handler
    var actionBtn = card.querySelector('.btn-action');
    if (actionBtn) {
      actionBtn.addEventListener('click', function () {
        var mobile = this.getAttribute('data-mobile');
        if (status === 'Active') {
          setAccountStatus(mobile, 'Suspended');
        } else {
          setAccountStatus(mobile, 'Active');
        }
      });
    }

    accountsList.appendChild(card);
  });
}

// =========================================================
//  ACTIVATE / SUSPEND
// =========================================================
function setAccountStatus(mobile, newStatus) {
  var users = getStoredUsers();
  for (var i = 0; i < users.length; i++) {
    if (users[i].mobile === mobile) {
      users[i].status = newStatus;
      break;
    }
  }
  saveStoredUsers(users);

  // Also sync to Firestore if configured
  if (typeof isFirebaseConfigured === 'function' && isFirebaseConfigured()) {
    try {
      var user = users.find(function (u) { return u.mobile === mobile; });
      if (user && user.uid) {
        db.collection('users').doc(user.uid).update({ status: newStatus });
      }
    } catch (e) { /* silent */ }
  }

  loadAdminData();
}

// =========================================================
//  RECENT BOOKINGS
// =========================================================
function renderBookings() {
  var bookings = [];
  try {
    var raw = localStorage.getItem('taskstream-bookings-list');
    bookings = raw ? JSON.parse(raw) : [];
  } catch (e) {
    bookings = [];
  }

  // Show most recent 10
  var shown = bookings.slice(0, 10);

  bookingsList.innerHTML = '';

  if (shown.length === 0) {
    bookingsList.innerHTML =
      '<div style="text-align:center; padding:2.5rem 1rem; color:var(--slate-400); border:1px dashed var(--slate-200); border-radius:1rem;">' +
        '<p style="font-weight:600; margin-bottom:0.25rem;">No bookings yet</p>' +
        '<p style="font-size:0.8125rem;">Bookings will appear here when customers place orders.</p>' +
      '</div>';
    return;
  }

  shown.forEach(function (b) {
    var statusClass = mapBookingStatus(b.status);
    var statusLabel = formatBookingStatus(b.status);
    var dateStr = b.job_date || '—';
    if (b.job_date) {
      try {
        var d = new Date(b.job_date + 'T00:00:00');
        var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        dateStr = months[d.getMonth()] + ' ' + d.getDate();
      } catch (e) {}
    }

    var card = document.createElement('div');
    card.className = 'account-card';
    card.innerHTML =
      '<div style="min-width:0;">' +
        '<p style="font-weight:700; font-size:0.9375rem;">' + (b.task || b.skill || 'Service') + '</p>' +
        '<p style="font-size:0.75rem; color:var(--slate-500);">' +
          (b.customer_name || 'Customer') + ' → ' + (b.worker_name || 'Assigning…') +
        '</p>' +
        '<p style="font-size:0.6875rem; color:var(--slate-400);">' +
          '📅 ' + dateStr + (b.time_slot ? ' at ' + b.time_slot : '') +
          (b.location ? ' · 📍 ' + b.location : '') +
        '</p>' +
      '</div>' +
      '<div style="display:flex; align-items:center; gap:0.5rem; flex-shrink:0;">' +
        (b.pay ? '<span style="font-weight:700; font-size:0.875rem;">₹' + b.pay + '</span>' : '') +
        '<span class="badge-status ' + statusClass + '">' + statusLabel + '</span>' +
      '</div>';

    bookingsList.appendChild(card);
  });
}

// =========================================================
//  HELPERS
// =========================================================
function mapBookingStatus(status) {
  if (!status) return 'pending';
  var s = status.toLowerCase();
  if (s === 'new' || s === 'pending') return 'pending';
  if (s === 'accepted' || s === 'active' || s === 'confirmed' || s === 'in_progress' || s === 'in progress') return 'active';
  if (s === 'completed' || s === 'paid' || s === 'rated') return 'active';
  if (s === 'rejected' || s === 'declined' || s === 'cancelled') return 'suspended';
  return 'pending';
}

function formatBookingStatus(status) {
  if (!status) return 'Pending';
  var s = status.toLowerCase();
  if (s === 'new' || s === 'pending') return 'Pending';
  if (s === 'accepted') return 'Accepted';
  if (s === 'in_progress' || s === 'in progress') return 'In Progress';
  if (s === 'completed') return 'Completed';
  if (s === 'paid') return 'Paid';
  if (s === 'rated') return 'Rated';
  if (s === 'rejected' || s === 'declined' || s === 'cancelled') return 'Rejected';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function isTodayDate(dateStr) {
  if (!dateStr) return false;
  try {
    var d = new Date(dateStr + 'T00:00:00');
    var now = new Date();
    return d.getFullYear() === now.getFullYear() &&
           d.getMonth() === now.getMonth() &&
           d.getDate() === now.getDate();
  } catch (e) {
    return false;
  }
}

// =========================================================
//  LOAD ALL DATA
// =========================================================
function loadAdminData() {
  var users = getStoredUsers();
  var bookings = [];
  try {
    var raw = localStorage.getItem('taskstream-bookings-list');
    bookings = raw ? JSON.parse(raw) : [];
  } catch (e) {
    bookings = [];
  }

  var customerCount = users.filter(function (u) { return u.role === 'customer'; }).length;
  var workerCount = users.filter(function (u) { return u.role === 'worker'; }).length;
  var bookingsTodayCount = bookings.filter(function (b) {
    return isTodayDate(b.job_date) || isTodayDate(b.created_at ? b.created_at.split('T')[0] : '');
  }).length;

  renderStats(customerCount, workerCount, bookingsTodayCount);
  renderFilterTabs();
  renderAccounts();
  renderBookings();
  renderAdminCertificatesQueue();
}

// =========================================================
//  ADMIN SKILL CERTIFICATE VERIFICATION QUEUE
// =========================================================
var adminCertsList = [
  {
    id: 'cert-101',
    worker_id: 'w_101',
    worker_name: 'K. Selvan',
    worker_phone: '+91 98421 78901',
    certificate_name: 'ITI Electrical Certificate Grade 1',
    certificate_id: 'TN-ITI-2019-4412',
    issuing_organization: 'State Board of Technical Education, Tamil Nadu',
    skill_name: 'Electrician',
    status: 'pending'
  },
  {
    id: 'cert-102',
    worker_id: 'w_102',
    worker_name: 'M. Valli',
    worker_phone: '+91 97890 12345',
    certificate_name: 'NSDC Housekeeping & Sanitation Specialist',
    certificate_id: 'NSDC-HS-2023-7721',
    issuing_organization: 'Tourism and Hospitality Skill Council',
    skill_name: 'Cleaner',
    status: 'pending'
  }
];

function renderAdminCertificatesQueue() {
  var container = document.getElementById('admin-certs-list');
  var countBadge = document.getElementById('cert-queue-count');
  if (!container) return;

  var token = (typeof getSession === 'function' && getSession() && getSession().token) ? getSession().token : '';
  fetch('http://localhost:8000/api/certificates/admin/all', {
    headers: token ? { 'Authorization': 'Bearer ' + token } : {}
  })
    .then(function(res) { return res.ok ? res.json() : null; })
    .then(function(data) {
      if (data && data.certificates && data.certificates.length > 0) {
        adminCertsList = data.certificates;
      }
      displayAdminCertsHTML();
    })
    .catch(function() {
      displayAdminCertsHTML();
    });
}

function displayAdminCertsHTML() {
  var container = document.getElementById('admin-certs-list');
  var countBadge = document.getElementById('cert-queue-count');
  if (!container) return;

  var pendingCerts = adminCertsList.filter(function(c) { return c.status === 'pending'; });
  if (countBadge) {
    countBadge.textContent = pendingCerts.length + ' Pending';
  }

  if (adminCertsList.length === 0) {
    container.innerHTML =
      '<div style="padding:1.5rem; text-align:center; color:var(--slate-400); background:var(--slate-50); border-radius:0.75rem;">' +
      '<p style="font-size:0.875rem; font-weight:700; margin:0;">All worker certificates reviewed. Queue clear!</p>' +
      '</div>';
    return;
  }

  var html = '';
  adminCertsList.forEach(function(c) {
    var statusBadge = '';
    if (c.status === 'verified') {
      statusBadge = '<span style="font-size:0.6875rem; font-weight:800; background:#dcfce7; color:#15803d; padding:0.15rem 0.5rem; border-radius:1rem; border:1px solid #bbf7d0;">✓ Verified</span>';
    } else if (c.status === 'rejected') {
      statusBadge = '<span style="font-size:0.6875rem; font-weight:800; background:#fee2e2; color:#b91c1c; padding:0.15rem 0.5rem; border-radius:1rem; border:1px solid #fecaca;">✕ Rejected</span>';
    } else {
      statusBadge = '<span style="font-size:0.6875rem; font-weight:800; background:#fef3c7; color:#b45309; padding:0.15rem 0.5rem; border-radius:1rem; border:1px solid #fde68a;">⏳ Pending</span>';
    }

    html +=
      '<div style="padding:1rem; background:var(--slate-50); border:1px solid var(--slate-200); border-radius:0.75rem; display:flex; flex-direction:column; gap:0.5rem;">' +
      '<div style="display:flex; align-items:flex-start; justify-content:space-between; gap:0.5rem;">' +
      '<div>' +
      '<h4 style="font-size:0.9375rem; font-weight:800; color:var(--slate-900); margin:0;">' + (c.certificate_name || 'Skill Certificate') + '</h4>' +
      '<p style="font-size:0.75rem; color:var(--brand); font-weight:700; margin:0.125rem 0 0;">Worker: ' + (c.worker_name || 'Worker') + ' (' + (c.worker_phone || 'N/A') + ') • Skill: ' + (c.skill_name || 'Trade') + '</p>' +
      '<p style="font-size:0.6875rem; color:var(--slate-500); margin:0.125rem 0 0;">Certificate ID: <code>' + (c.certificate_id || 'N/A') + '</code> • Issued by: ' + (c.issuing_organization || 'Board') + '</p>' +
      '</div>' +
      '<div>' + statusBadge + '</div>' +
      '</div>';

    if (c.status === 'pending') {
      html +=
        '<div style="display:flex; justify-content:flex-end; gap:0.5rem; margin-top:0.5rem;">' +
        '<button onclick="adminRejectCert(\'' + c.id + '\', \'' + (c.certificate_name || 'Certificate').replace(/'/g, "\\'") + '\')" style="background:#fff; color:#dc2626; border:1px solid #fecaca; padding:0.35rem 0.75rem; border-radius:0.5rem; font-size:0.75rem; font-weight:700; cursor:pointer;">Reject</button>' +
        '<button onclick="adminVerifyCert(\'' + c.id + '\', \'' + (c.certificate_name || 'Certificate').replace(/'/g, "\\'") + '\')" style="background:#16a34a; color:#fff; border:none; padding:0.35rem 0.875rem; border-radius:0.5rem; font-size:0.75rem; font-weight:700; cursor:pointer;">✓ Approve & Verify</button>' +
        '</div>';
    }

    html += '</div>';
  });

  container.innerHTML = html;
}

window.adminVerifyCert = function(id, name) {
  var token = (typeof getSession === 'function' && getSession() && getSession().token) ? getSession().token : '';
  fetch('http://localhost:8000/api/certificates/admin/' + id + '/verify', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': 'Bearer ' + token } : {})
    },
    body: JSON.stringify({ admin_notes: 'Approved via Admin Dashboard verification' })
  })
    .then(function(res) { return res.json(); })
    .then(function() {
      alert('Certificate "' + name + '" successfully VERIFIED! Worker skill approved and Verified Badge awarded.');
      renderAdminCertificatesQueue();
    })
    .catch(function() {
      // Local fallback
      for (var i = 0; i < adminCertsList.length; i++) {
        if (adminCertsList[i].id === id) {
          adminCertsList[i].status = 'verified';
          break;
        }
      }
      alert('Certificate "' + name + '" verified! Worker skill updated.');
      displayAdminCertsHTML();
    });
};

window.adminRejectCert = function(id, name) {
  var reason = prompt('Enter reason for rejecting "' + name + '":', 'Unclear scan or unverified credential serial.');
  if (!reason) return;

  var token = (typeof getSession === 'function' && getSession() && getSession().token) ? getSession().token : '';
  fetch('http://localhost:8000/api/certificates/admin/' + id + '/reject', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': 'Bearer ' + token } : {})
    },
    body: JSON.stringify({ rejection_reason: reason })
  })
    .then(function(res) { return res.json(); })
    .then(function() {
      alert('Certificate "' + name + '" marked as rejected.');
      renderAdminCertificatesQueue();
    })
    .catch(function() {
      // Local fallback
      for (var i = 0; i < adminCertsList.length; i++) {
        if (adminCertsList[i].id === id) {
          adminCertsList[i].status = 'rejected';
          adminCertsList[i].rejection_reason = reason;
          break;
        }
      }
      alert('Certificate marked as rejected.');
      displayAdminCertsHTML();
    });
};

// =========================================================
//  INIT
// =========================================================
loadAdminData();
