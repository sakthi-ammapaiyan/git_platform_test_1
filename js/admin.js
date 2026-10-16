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
}

// =========================================================
//  INIT
// =========================================================
loadAdminData();
