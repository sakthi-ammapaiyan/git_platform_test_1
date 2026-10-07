/* =========================================================
   Customer Care / Help Line Page Logic
   Handles: stats, complaint form, sector dropdown,
   help request list with filter tabs, mark helped
   ========================================================= */

var currentFilter = 'All';
var selectedSector = HELP_SECTORS[0];
var sectorOpen = false;
var allRequests = [];
var isLoading = true;
var isPending = false;

// ---- Populate constants ----
document.getElementById('email-text').textContent = HELP_LINE_EMAIL;
document.getElementById('email-link').href = 'mailto:' + HELP_LINE_EMAIL;
document.getElementById('phone-text').textContent = HELPLINE_NUMBER;
document.getElementById('phone-link').href = 'tel:' + HELPLINE_NUMBER.replace(/\s/g, '');
document.getElementById('form-phone').textContent = HELPLINE_NUMBER;
document.getElementById('form-email-link').textContent = HELP_LINE_EMAIL;
document.getElementById('form-email-link').href = 'mailto:' + HELP_LINE_EMAIL;
document.getElementById('sector-label').textContent = selectedSector;

// ---- Responsive layouts ----
function updateLayouts() {
  var w = window.innerWidth;
  var statsGrid = document.getElementById('stats-grid');
  var careLayout = document.getElementById('care-layout');

  if (w >= 1024) {
    statsGrid.style.gridTemplateColumns = 'repeat(4, 1fr)';
    careLayout.style.gridTemplateColumns = '380px 1fr';
  } else {
    statsGrid.style.gridTemplateColumns = 'repeat(2, 1fr)';
    careLayout.style.gridTemplateColumns = '1fr';
  }
}
updateLayouts();
window.addEventListener('resize', updateLayouts);

// ---- Stats ----
function renderStats() {
  var complaintsToday = allRequests.filter(function (r) { return isToday(r.created_at); }).length;
  var helpedToday = allRequests.filter(function (r) { return isToday(r.helped_at); }).length;
  var totalHelped = allRequests.filter(function (r) { return r.status === 'helped'; }).length;

  var stats = [
    { label: 'Complaints today', value: complaintsToday, tone: 'bg-brand-10 text-brand',
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m4.93 4.93 14.14 14.14"/></svg>' },
    { label: 'Helped today', value: helpedToday, tone: 'bg-emerald-50 text-emerald-600',
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>' },
    { label: 'Total helped', value: totalHelped, tone: 'bg-amber-50 text-amber-600',
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="m9.5 14.5 5-5"/></svg>' },
    { label: 'Help line', value: HELPLINE_NUMBER, tone: 'bg-slate-100 text-slate-700',
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>' }
  ];

  var grid = document.getElementById('stats-grid');
  grid.innerHTML = '';
  stats.forEach(function (s) {
    var card = document.createElement('div');
    card.style.cssText = 'background:#fff; border-radius:1rem; border:1px solid var(--slate-200); padding:1.25rem;';
    card.innerHTML =
      '<span class="' + s.tone + '" style="width:2.25rem; height:2.25rem; border-radius:0.75rem; display:grid; place-items:center; margin-bottom:0.75rem;">' + s.icon + '</span>' +
      '<p style="font-size:1.5rem; font-weight:800; font-variant-numeric:tabular-nums;">' + s.value + '</p>' +
      '<p style="font-size:0.75rem; color:var(--slate-500);">' + s.label + '</p>';
    grid.appendChild(card);
  });
}

// ---- Sector Dropdown ----
document.getElementById('sector-btn').addEventListener('click', function () {
  sectorOpen = !sectorOpen;
  renderSectorDropdown();
});

function renderSectorDropdown() {
  var list = document.getElementById('sector-list');
  list.style.display = sectorOpen ? 'block' : 'none';
  if (!sectorOpen) return;

  list.innerHTML = '';
  HELP_SECTORS.forEach(function (s) {
    var li = document.createElement('li');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = s;
    btn.className = (s === selectedSector) ? 'active' : '';
    btn.addEventListener('click', function () {
      selectedSector = s;
      document.getElementById('sector-label').textContent = s;
      sectorOpen = false;
      list.style.display = 'none';
    });
    li.appendChild(btn);
    list.appendChild(li);
  });
}

// Close dropdown on outside click
document.addEventListener('click', function (e) {
  if (!e.target.closest('#sector-btn') && !e.target.closest('#sector-list')) {
    sectorOpen = false;
    document.getElementById('sector-list').style.display = 'none';
  }
});

// ---- Filter Tabs ----
function renderFilterTabs() {
  var container = document.getElementById('filter-tabs');
  container.innerHTML = '';
  ['All', 'Open', 'Helped'].forEach(function (f) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = f;
    btn.className = 'filter-tab' + (currentFilter === f ? ' active' : '');
    btn.addEventListener('click', function () {
      currentFilter = f;
      renderFilterTabs();
      renderRequestList();
    });
    container.appendChild(btn);
  });
}
renderFilterTabs();

// ---- Form Validation ----
function updateSubmitBtn() {
  var name = document.getElementById('help-name').value.trim();
  var email = document.getElementById('help-email').value.trim();
  var problem = document.getElementById('help-problem').value.trim();
  document.getElementById('submit-btn').disabled = !(name && email && problem && !isPending);
}

['help-name', 'help-email', 'help-problem'].forEach(function (id) {
  document.getElementById(id).addEventListener('input', updateSubmitBtn);
});

// ---- Submit Complaint ----
document.getElementById('submit-btn').addEventListener('click', async function () {
  var name = document.getElementById('help-name').value.trim();
  var email = document.getElementById('help-email').value.trim();
  var phone = document.getElementById('help-phone').value.trim();
  var problem = document.getElementById('help-problem').value.trim();

  if (!name || !email || !problem) return;

  isPending = true;
  var btn = document.getElementById('submit-btn');
  btn.textContent = 'Sending…';
  btn.disabled = true;
  document.getElementById('success-msg').style.display = 'none';
  document.getElementById('error-msg').style.display = 'none';

  try {
    var req = { name: name, email: email, sector: selectedSector, problem: problem };
    if (phone) req.phone = phone;
    await createHelpRequest(req);

    document.getElementById('help-name').value = '';
    document.getElementById('help-email').value = '';
    document.getElementById('help-phone').value = '';
    document.getElementById('help-problem').value = '';
    document.getElementById('success-msg').style.display = 'block';
    setTimeout(function () {
      document.getElementById('success-msg').style.display = 'none';
    }, 4000);
    await loadHelpRequests();
  } catch (err) {
    document.getElementById('error-msg').style.display = 'block';
  }

  isPending = false;
  btn.textContent = 'Send to help line';
  updateSubmitBtn();
});

// ---- Load Help Requests ----
async function loadHelpRequests() {
  isLoading = true;
  document.getElementById('loading-text').style.display = 'block';
  document.getElementById('requests-container').innerHTML = '';

  try {
    allRequests = await getHelpRequests();
  } catch (err) {
    allRequests = [];
  }

  isLoading = false;
  document.getElementById('loading-text').style.display = 'none';
  renderStats();
  renderRequestList();
}

// ---- Render Request List ----
function renderRequestList() {
  var container = document.getElementById('requests-container');
  container.innerHTML = '';

  var shown = allRequests;
  if (currentFilter === 'Open') {
    shown = allRequests.filter(function (r) { return r.status !== 'helped'; });
  } else if (currentFilter === 'Helped') {
    shown = allRequests.filter(function (r) { return r.status === 'helped'; });
  }

  if (shown.length === 0) {
    container.innerHTML = '<p style="font-size:0.875rem; color:var(--slate-400); padding:1.5rem; text-align:center; border:1px dashed var(--slate-200); border-radius:1rem;">No help requests yet.</p>';
    return;
  }

  shown.forEach(function (r) {
    var row = document.createElement('div');
    row.className = 'booking-row';
    row.style.cssText = 'gap:0.75rem;';

    var infoHtml =
      '<div style="min-width:0;">' +
        '<p style="font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">' + escapeHtml(r.problem) + '</p>' +
        '<p style="font-size:0.75rem; color:var(--slate-500); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">' +
          escapeHtml(r.name) + ' • ' + escapeHtml(r.email) +
          (r.phone ? ' • ' + escapeHtml(r.phone) : '') +
          ' • ' + new Date(r.created_at).toLocaleString() +
        '</p>' +
      '</div>';

    var actionsHtml = '<div style="display:flex; align-items:center; gap:0.75rem; flex-shrink:0;">';
    actionsHtml += '<span style="padding:0.25rem 0.625rem; border-radius:9999px; font-size:10px; font-weight:700; text-transform:uppercase; background:var(--blue-100); color:var(--blue-700);">' + escapeHtml(r.sector) + '</span>';

    if (r.status === 'helped') {
      actionsHtml += '<span style="padding:0.25rem 0.625rem; border-radius:9999px; font-size:10px; font-weight:700; text-transform:uppercase; background:var(--emerald-100); color:var(--emerald-700);">Helped</span>';
    } else {
      actionsHtml += '<span style="padding:0.25rem 0.625rem; border-radius:9999px; font-size:10px; font-weight:700; text-transform:uppercase; background:var(--amber-100); color:var(--amber-700);">Open</span>';
      actionsHtml += '<button class="mark-helped-btn" data-id="' + r.id + '" style="padding:0.375rem 0.75rem; border-radius:0.75rem; font-size:0.75rem; font-weight:700; background:var(--brand); color:#fff; border:none; cursor:pointer; transition:background 150ms;">Mark helped</button>';
    }

    actionsHtml += '</div>';
    row.innerHTML = infoHtml + actionsHtml;

    // Mark helped handler
    var helpBtn = row.querySelector('.mark-helped-btn');
    if (helpBtn) {
      helpBtn.addEventListener('click', async function () {
        this.disabled = true;
        this.style.opacity = '0.4';
        try {
          await markHelped(r.id);
          await loadHelpRequests();
        } catch (err) {
          this.disabled = false;
          this.style.opacity = '1';
        }
      });
    }

    container.appendChild(row);
  });
}

// ---- Escape HTML ----
function escapeHtml(str) {
  var div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ---- Init ----
loadHelpRequests();
