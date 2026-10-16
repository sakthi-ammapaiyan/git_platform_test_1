/* =========================================================
   Customer Dashboard — Full Functional Logic
   Handles: tab switching, service cards, worker discovery,
   booking with date/time, My Bookings (localStorage + Firestore)
   Requires: firebase-config.js, session.js loaded first
   ========================================================= */

// ---- Auth & Role Guard with Browser History Protection ----
if (typeof guardDashboard === 'function') {
  guardDashboard('customer');
} else {
  if (!isLoggedIn()) {
    window.location.replace('login.html?role=customer');
  }
  var session = getSession();
  if (session && session.role && session.role !== 'customer') {
    if (session.role === 'worker') window.location.replace('worker.html');
    else if (session.role === 'admin') window.location.replace('admin.html');
  }
}

// ---- Services Data ----
var SERVICES = [
  { key: 'Caregiver',                 emoji: '👵', bg: 'elderlycare', name: 'Caregiver',                    desc: 'Compassionate elderly care, daily assistance & nursing support.', price: 380 },
  { key: 'Carpenter',                 emoji: '🪚', bg: 'carpenter',   name: 'Carpenter',                    desc: 'Furniture repair, woodwork, door fitting & custom shelving.', price: 350 },
  { key: 'Driver',                    emoji: '🚗', bg: 'driver',      name: 'Driver',                       desc: 'City driving, outstation trips, monthly driver & airport pickup.', price: 500 },
  { key: 'Cleaner',                   emoji: '🧹', bg: 'cleaning',    name: 'Cleaner',                      desc: 'Deep home cleaning, kitchen, bathroom & full sanitization.', price: 200 },
  { key: 'Technician',                emoji: '💻', bg: 'techrepair',  name: 'Technician',                   desc: 'Laptop, mobile, AC, refrigerator & home appliance repairs.', price: 450 },
  { key: 'Electrician',               emoji: '⚡',  bg: 'electrician', name: 'Electrician',                  desc: 'Wiring, outlets, switches, fan installation & electrical repairs.', price: 300 },
  { key: 'Plumber',                   emoji: '🔧', bg: 'plumber',     name: 'Plumber',                      desc: 'Leak fixes, pipe work, tap installation & drain cleaning.', price: 250 },
  { key: 'Painter',                   emoji: '🎨', bg: 'painter',     name: 'Painter',                      desc: 'Interior painting, wall textures, waterproofing & touch-ups.', price: 400 },
  { key: 'Gardener',                  emoji: '🪴', bg: 'gardening',   name: 'Gardener',                     desc: 'Lawn mowing, plant pruning, soil fertilization & garden care.', price: 280 }
];

// ---- Worker Data (per service category) ----
var workersBySkill = {
  Caregiver: [
    { name: 'Dr. Anjali Mehta', area: 'Andheri West',  km: 0.8,  rating: 5.0, available: true },
    { name: 'Kavita Sharma',   area: 'Bandra West',   km: 2.3,  rating: 4.9, available: true },
    { name: 'Joseph D\'Souza', area: 'Santacruz',     km: 4.7,  rating: 4.8, available: true },
    { name: 'Sharda Devi',     area: 'Goregaon',      km: 8.0,  rating: 4.7, available: true }
  ],
  Carpenter: [
    { name: 'Arun Kumar',     area: 'Chembur',         km: 0.9,  rating: 4.8, available: true },
    { name: 'Mohan Das',      area: 'Vikhroli',        km: 2.8,  rating: 4.7, available: true },
    { name: 'Rajesh Yadav',   area: 'Goregaon',        km: 6.3,  rating: 4.6, available: true },
    { name: 'Santosh Nair',   area: 'Malad',           km: 11.4, rating: 4.4, available: true }
  ],
  Driver: [
    { name: 'Rajesh Solanki', area: 'Andheri West',    km: 0.7,  rating: 4.9, available: true },
    { name: 'Sunil Deshmukh', area: 'Santacruz',       km: 2.1,  rating: 4.8, available: true },
    { name: 'Imran Shaikh',   area: 'Bandra East',     km: 4.8,  rating: 4.7, available: true },
    { name: 'Sanjay More',    area: 'Dadar',           km: 8.9,  rating: 4.5, available: true }
  ],
  Cleaner: [
    { name: 'Meera Nair',     area: 'Powai',           km: 0.5,  rating: 4.9, available: true },
    { name: 'Priya Gupta',    area: 'Andheri West',    km: 1.8,  rating: 4.8, available: true },
    { name: 'Suman Devi',     area: 'Kandivali',       km: 5.0,  rating: 4.5, available: true }
  ],
  Technician: [
    { name: 'Amit Chintale',  area: 'Lokhandwala',     km: 1.1,  rating: 4.9, available: true },
    { name: 'Vikas Malhotra', area: 'Versova',         km: 2.9,  rating: 4.8, available: true },
    { name: 'Sameer Sheikh',  area: 'Juhu',            km: 4.5,  rating: 4.7, available: true }
  ],
  Electrician: [
    { name: 'Ravi Sharma',    area: 'Andheri West',   km: 1.8,  rating: 4.9, available: true },
    { name: 'Suresh Patel',   area: 'Bandra East',    km: 3.2,  rating: 4.7, available: true },
    { name: 'Anil Kumar',     area: 'Powai',           km: 5.1,  rating: 4.8, available: true }
  ],
  Plumber: [
    { name: 'Robert Miller',  area: 'Andheri West',    km: 1.8,  rating: 4.9, available: true },
    { name: 'Sarah Jenkins',  area: 'Bandra East',     km: 3.4,  rating: 4.7, available: true },
    { name: 'Ahmed Khan',     area: 'Santacruz',       km: 4.5,  rating: 4.8, available: true }
  ],
  Painter: [
    { name: 'Daniel Cruz',    area: 'Versova',         km: 0.8,  rating: 4.9, available: true },
    { name: 'Vijay Reddy',    area: 'Bandra West',     km: 1.5,  rating: 4.8, available: true },
    { name: 'Manoj Tiwari',   area: 'Juhu',            km: 3.8,  rating: 4.6, available: true }
  ],
  Gardener: [
    { name: 'Ramesh Shinde',  area: 'Vile Parle',      km: 0.9,  rating: 4.9, available: true },
    { name: 'Gopal Yadav',    area: 'Andheri East',    km: 2.4,  rating: 4.8, available: true }
  ],
  'Personal Driver': [
    { name: 'Rajesh Solanki', area: 'Andheri West',    km: 0.7,  rating: 4.9, available: true }
  ],
  'Appliance & Tech Repair': [
    { name: 'Amit Chintale',  area: 'Lokhandwala',     km: 1.1,  rating: 4.9, available: true }
  ],
  'Elderly Care & Assistance': [
    { name: 'Dr. Anjali Mehta', area: 'Andheri West',  km: 0.8,  rating: 5.0, available: true }
  ]
};

var timeSlots = ['09:00 AM', '11:00 AM', '01:00 PM', '03:00 PM', '05:00 PM', '07:00 PM'];

// ---- State ----
var currentTab = 'find';
var currentSkill = 'Plumber';
var selectedWorker = null;
var selectedTimeSlot = timeSlots[0];
var selectedDistance = 5;
var calendarYear = 2026;
var calendarMonth = 8; // September (0-indexed)
var selectedDateDay = 12; // Default 12th matching screenshot
var bookingInProgress = false;
var bookingsCache = [];
var rescheduleTarget = null;
var rescheduleTimeSlot = timeSlots[0];

// ---- Local Bookings Storage ----
var BOOKINGS_STORAGE_KEY = 'taskstream-bookings-list';

function getLocalBookings() {
  try {
    var raw = localStorage.getItem(BOOKINGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveLocalBooking(booking) {
  var all = getLocalBookings();
  all.unshift(booking);
  localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(all));
  return all;
}

function getMyBookings() {
  var session = getSession();
  if (!session) return [];
  var all = getLocalBookings();
  return all.filter(function (b) { return b.uid === session.uid; });
}

// ---- Sidebar Setup ----
function setupSidebar() {
  var session = getSession();
  var name = (session && session.name) ? session.name : 'User';

  document.getElementById('user-name').textContent = name;
  document.getElementById('avatar').textContent = name.slice(0, 2).toUpperCase();

  // Load bookings
  loadBookings();
}

// ---- Tab Switching ----
function switchTab(tab) {
  currentTab = tab;
  document.getElementById('tab-find').style.display = tab === 'find' ? 'block' : 'none';
  document.getElementById('tab-bookings').style.display = tab === 'bookings' ? 'block' : 'none';

  document.getElementById('nav-find').className = 'nav-pill' + (tab === 'find' ? ' active' : '');
  document.getElementById('nav-bookings').className = 'nav-pill' + (tab === 'bookings' ? ' active' : '');

  if (tab === 'bookings') {
    loadBookings();
  }
}

// ---- Sign Out ----
async function handleUserSignOut() {
  if (typeof signOutUser === 'function') {
    await signOutUser();
  } else {
    signOut();
  }
  window.location.replace('login.html?role=customer');
}

var btn1 = document.getElementById('signout-btn');
if (btn1) btn1.addEventListener('click', handleUserSignOut);

var btn2 = document.getElementById('top-signout-btn');
if (btn2) btn2.addEventListener('click', handleUserSignOut);

// ---- Render Services Grid ----
function renderServices() {
  var grid = document.getElementById('services-grid');
  if (!grid) return;
  grid.innerHTML = '';

  SERVICES.forEach(function (svc) {
    var card = document.createElement('div');
    card.className = 'svc-card-v2';
    card.innerHTML =
      '<div class="svc-v2-icon ' + svc.bg + '">' + svc.emoji + '</div>' +
      '<div class="svc-v2-body">' +
        '<p class="svc-v2-name">' + svc.name + '</p>' +
        '<p class="svc-v2-desc">' + svc.desc + '</p>' +
        '<p class="svc-v2-price">Starting at ₹' + svc.price + '</p>' +
      '</div>';
    card.addEventListener('click', function () {
      openBookingModal(svc.key);
    });
    grid.appendChild(card);
  });
}

// ---- Skill Selector Pop-up Window Logic ----
var tempSelectedSkill = 'Plumber';

function openServiceSelector() {
  tempSelectedSkill = currentSkill || 'Plumber';
  renderSkillSelectorGrid();
  var modal = document.getElementById('skill-selector-modal');
  if (modal) modal.style.display = 'flex';
}

function closeSkillSelector() {
  var modal = document.getElementById('skill-selector-modal');
  if (modal) modal.style.display = 'none';
}

var skillModalEl = document.getElementById('skill-selector-modal');
if (skillModalEl) {
  skillModalEl.addEventListener('click', function (e) {
    if (e.target === this) closeSkillSelector();
  });
}

function renderSkillSelectorGrid() {
  var grid = document.getElementById('skill-selector-grid');
  if (!grid) return;
  grid.innerHTML = '';

  SERVICES.forEach(function (svc) {
    var isSelected = (svc.key === tempSelectedSkill);
    var card = document.createElement('div');
    card.style.cssText =
      'background:' + (isSelected ? 'color-mix(in oklch, var(--brand) 6%, #fff)' : '#fff') + ';' +
      'border:' + (isSelected ? '2px solid var(--brand)' : '1px solid var(--slate-200)') + ';' +
      'border-radius:1rem; padding:0.875rem; display:flex; flex-direction:column; align-items:center; text-align:center; cursor:pointer; transition:all 150ms; position:relative;';

    card.innerHTML =
      '<div style="font-size:1.75rem; margin-bottom:0.375rem;">' + svc.emoji + '</div>' +
      '<p style="font-weight:700; font-size:0.875rem; color:var(--slate-900);">' + svc.name + '</p>' +
      '<p style="font-size:0.6875rem; color:var(--slate-500); margin-top:0.125rem;">Starting ₹' + svc.price + '</p>' +
      (isSelected ? '<div style="position:absolute; top:0.5rem; right:0.5rem; width:1.125rem; height:1.125rem; border-radius:50%; background:var(--brand); color:#fff; font-size:0.625rem; font-weight:700; display:flex; align-items:center; justify-content:center;">✓</div>' : '');

    card.addEventListener('click', function () {
      tempSelectedSkill = svc.key;
      renderSkillSelectorGrid();
    });

    grid.appendChild(card);
  });
}

function confirmSelectedSkill() {
  closeSkillSelector();
  openBookingModal(tempSelectedSkill);
}


// ---- Interactive Calendar logic ----
var MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
var isYearPickerOpen = false;

window.toggleYearPicker = function (e) {
  if (e && e.stopPropagation) e.stopPropagation();
  isYearPickerOpen = !isYearPickerOpen;
  renderCalendar();
};

window.selectCalendarYear = function (year) {
  calendarYear = Number(year);
  isYearPickerOpen = false;
  renderCalendar();
};

function renderCalendar() {
  var monthYearEl = document.getElementById('calendar-month-year');
  var daysGridEl = document.getElementById('calendar-days-grid');
  var daysViewEl = document.getElementById('calendar-days-view');
  var yearsViewEl = document.getElementById('calendar-years-view');
  var prevBtn = document.getElementById('calendar-prev-btn');
  var nextBtn = document.getElementById('calendar-next-btn');
  if (!monthYearEl) return;

  // Header Title with Clickable Year Button
  monthYearEl.innerHTML =
    '<span id="calendar-month-label" class="calendar-month-label">' + MONTH_NAMES[calendarMonth] + '</span> ' +
    '<button type="button" id="calendar-year-btn" class="calendar-year-btn' + (isYearPickerOpen ? ' active' : '') + '" onclick="toggleYearPicker(event)" title="Touch to view all years">' +
      '<span id="calendar-year-text">' + calendarYear + '</span>' +
      '<span class="year-caret">' + (isYearPickerOpen ? '▴' : '▾') + '</span>' +
    '</button>';

  if (isYearPickerOpen) {
    if (daysViewEl) daysViewEl.style.display = 'none';
    if (yearsViewEl) yearsViewEl.style.display = 'block';
    renderCalendarYearGrid();
    return;
  }

  // Days View
  if (daysViewEl) daysViewEl.style.display = 'block';
  if (yearsViewEl) yearsViewEl.style.display = 'none';

  if (!daysGridEl) return;
  daysGridEl.innerHTML = '';

  var firstDay = new Date(calendarYear, calendarMonth, 1).getDay();
  var totalDays = new Date(calendarYear, calendarMonth + 1, 0).getDate();

  // Empty leading cells
  for (var i = 0; i < firstDay; i++) {
    var emptyCell = document.createElement('div');
    daysGridEl.appendChild(emptyCell);
  }

  var formattedMonth = String(calendarMonth + 1).padStart(2, '0');

  // Clamp selected date if month has fewer days (e.g. Feb)
  if (selectedDateDay > totalDays) {
    selectedDateDay = totalDays;
  }

  for (var day = 1; day <= totalDays; day++) {
    var cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'calendar-day-cell';
    cell.textContent = day;

    var formattedDay = String(day).padStart(2, '0');
    var cellDateStr = calendarYear + '-' + formattedMonth + '-' + formattedDay;

    if (day === selectedDateDay) {
      cell.classList.add('active');
    }

    (function (dNum, dStr) {
      cell.addEventListener('click', function () {
        selectedDateDay = dNum;
        var dateInp = document.getElementById('book-date');
        if (dateInp) dateInp.value = dStr;
        renderCalendar();
      });
    })(day, cellDateStr);

    daysGridEl.appendChild(cell);
  }

  // Set default date value in book-date input
  var defaultFormattedDay = String(selectedDateDay).padStart(2, '0');
  var dateInp = document.getElementById('book-date');
  if (dateInp) {
    dateInp.value = calendarYear + '-' + formattedMonth + '-' + defaultFormattedDay;
  }
}

function renderCalendarYearGrid() {
  var grid = document.getElementById('calendar-years-grid');
  if (!grid) return;
  grid.innerHTML = '';

  // Render comprehensive list of all years: 1950 to 2050 (101 years!)
  var startYear = 1950;
  var endYear = 2050;
  var currentAnchorYear = 2026;
  var targetSelectedChip = null;

  for (var y = startYear; y <= endYear; y++) {
    var chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'year-chip' + (y === calendarYear ? ' selected' : '') + (y === currentAnchorYear ? ' current-year' : '');
    chip.textContent = y;
    chip.setAttribute('data-year', y);
    chip.title = (y === 2026) ? 'Platform Year (2026)' : 'Select ' + y;

    if (y === calendarYear) {
      targetSelectedChip = chip;
    }

    (function (yr) {
      chip.addEventListener('click', function (e) {
        e.stopPropagation();
        selectCalendarYear(yr);
      });
    })(y);

    grid.appendChild(chip);
  }

  // Auto-scroll to center on the selected year chip
  if (targetSelectedChip) {
    setTimeout(function () {
      if (targetSelectedChip && targetSelectedChip.scrollIntoView) {
        targetSelectedChip.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    }, 40);
  }
}

function prevMonth() {
  if (isYearPickerOpen) {
    calendarYear--;
    renderCalendar();
    return;
  }
  calendarMonth--;
  if (calendarMonth < 0) {
    calendarMonth = 11;
    calendarYear--;
  }
  renderCalendar();
}

function nextMonth() {
  if (isYearPickerOpen) {
    calendarYear++;
    renderCalendar();
    return;
  }
  calendarMonth++;
  if (calendarMonth > 11) {
    calendarMonth = 0;
    calendarYear++;
  }
  renderCalendar();
}

// ---- Time Slots Render ----
function renderTimeSlots() {
  var container = document.getElementById('time-slots');
  if (!container) return;
  container.innerHTML = '';

  timeSlots.forEach(function (t) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = t;
    btn.className = 'time-slot-btn' + (selectedTimeSlot === t ? ' active' : '');
    btn.addEventListener('click', function () {
      selectedTimeSlot = t;
      renderTimeSlots();
    });
    container.appendChild(btn);
  });
}

// ---- Service Switcher inside Modal ----
function populateServiceSelect(activeKey) {
  var select = document.getElementById('booking-service-select');
  if (!select) return;
  select.innerHTML = '';

  SERVICES.forEach(function (s) {
    var opt = document.createElement('option');
    opt.value = s.key;
    opt.textContent = s.name;
    if (s.key === activeKey) opt.selected = true;
    select.appendChild(opt);
  });
}

function onServiceChange(newSkill) {
  currentSkill = newSkill;
  selectedWorker = null; // reset selected worker on service change
  renderMatchingWorkers();
}

// ---- Distance Slider Change ----
function onDistanceSliderChange(val) {
  selectedDistance = Number(val);
  var disp = document.getElementById('distance-display-val');
  if (disp) disp.textContent = selectedDistance;

  // Custom slider background track fill
  var input = document.getElementById('distance-slider');
  if (input) {
    var pct = ((selectedDistance - 1) / (15 - 1)) * 100;
    input.style.background = 'linear-gradient(to right, var(--brand) 0%, var(--brand) ' + pct + '%, #e2e8f0 ' + pct + '%, #e2e8f0 100%)';
  }

  renderMatchingWorkers();
}

// ---- Filter & Render Matching Workers ----
function renderMatchingWorkers() {
  var container = document.getElementById('matching-workers-list');
  if (!container) return;
  container.innerHTML = '';

  var allWorkers = workersBySkill[currentSkill] || [];
  // Filter by selected distance
  var matching = allWorkers.filter(function (w) {
    return w.km <= selectedDistance;
  });

  if (matching.length === 0) {
    container.innerHTML =
      '<div style="text-align:center; padding:1.5rem 1rem; background:var(--slate-50); border:1px dashed var(--slate-200); border-radius:1rem; color:var(--slate-500); font-size:0.8125rem;">' +
        '<p style="font-weight:600; margin-bottom:0.25rem;">No workers found within ' + selectedDistance + ' km</p>' +
        '<p style="font-size:0.75rem; color:var(--slate-400);">Try expanding your distance slider up to 15 km.</p>' +
      '</div>';
    return;
  }

  // Default select first matching worker if none selected or selected worker out of bounds
  if (!selectedWorker || !matching.some(function (m) { return m.name === selectedWorker.name; })) {
    selectedWorker = matching[0];
  }

  matching.forEach(function (w) {
    var isSelected = (selectedWorker && selectedWorker.name === w.name);

    var card = document.createElement('div');
    card.className = 'worker-location-card' + (isSelected ? ' selected' : '');

    card.innerHTML =
      '<div>' +
        '<p class="worker-card-name">' + w.name + '</p>' +
        '<p class="worker-card-sub">' + (w.area || 'Mumbai') + ' · ' + w.km + ' km away</p>' +
      '</div>' +
      '<div class="worker-card-rating">' +
        '<span>★</span>' +
        '<span>' + w.rating.toFixed(1) + '</span>' +
      '</div>';

    card.addEventListener('click', function () {
      selectedWorker = w;
      renderMatchingWorkers();
    });

    container.appendChild(card);
  });
}

// ---- Open Booking Modal ----
function openBookingModal(skillKey) {
  currentSkill = skillKey || 'Plumber';
  selectedWorker = null;
  selectedDistance = 5; // Default 5 km matching screenshot
  selectedTimeSlot = timeSlots[0];

  // Set distance slider UI
  var slider = document.getElementById('distance-slider');
  if (slider) {
    slider.value = 5;
    onDistanceSliderChange(5);
  }

  populateServiceSelect(currentSkill);
  renderCalendar();
  renderTimeSlots();
  renderMatchingWorkers();

  document.getElementById('booking-error').style.display = 'none';
  document.getElementById('booking-modal').style.display = 'flex';

  if (window.GoogleMapService) {
    window.GoogleMapService.init('google-map-modal-container', {
      radiusKm: selectedDistance,
      onSelect: function (loc) {
        var addrEl = document.getElementById('book-address');
        if (addrEl) addrEl.value = 'Lat: ' + loc.lat.toFixed(4) + ', Lng: ' + loc.lng.toFixed(4);
      }
    });
  }
}

function closeBookingModal() {
  var bModal = document.getElementById('booking-modal');
  if (bModal) bModal.style.display = 'none';
  selectedWorker = null;
  isYearPickerOpen = false;
}

var bModalEl = document.getElementById('booking-modal');
if (bModalEl) {
  bModalEl.addEventListener('click', function (e) {
    if (e.target === this) closeBookingModal();
  });
}

// ---- Toast Notification ----
function showToast(message) {
  var existing = document.querySelector('.toast-notification');
  if (existing) existing.remove();

  var toast = document.createElement('div');
  toast.className = 'toast-notification';
  toast.innerHTML =
    '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--emerald-500)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' +
    '<span>' + message + '</span>';
  document.body.appendChild(toast);

  setTimeout(function () {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 300ms';
    setTimeout(function () { toast.remove(); }, 300);
  }, 3000);
}

// ---- Confirm Booking ----
async function confirmBooking() {
  if (bookingInProgress) return;

  if (!selectedWorker) {
    showBookingError('Please select a worker from the list below.');
    return;
  }

  var dateVal = document.getElementById('book-date').value;
  if (!dateVal) {
    showBookingError('Please select a date.');
    return;
  }

  var session = getSession();
  if (!session || !session.uid) {
    showBookingError('Session expired. Please login again.');
    return;
  }

  bookingInProgress = true;
  var btn = document.getElementById('confirm-book-btn');
  btn.textContent = 'Booking…';
  btn.disabled = true;

  var bookingPayload = {
    customerId: session.uid,
    customerName: session.name || 'Customer',
    customerMobile: session.mobile || '',
    workerName: selectedWorker.name,
    workerArea: selectedWorker.area,
    distance_km: selectedWorker.km,
    serviceType: currentSkill,
    task: currentSkill + ' work',
    description: document.getElementById('book-desc').value.trim(),
    date: dateVal,
    time: selectedTimeSlot,
    location: document.getElementById('book-address').value.trim() || selectedWorker.area,
    amount: Math.floor(Math.random() * 400 + 200)
  };

  // Save via DBService
  await DBService.createBooking(bookingPayload);

  // Success
  closeBookingModal();
  switchTab('bookings');
  showToast('Request sent successfully');

  bookingInProgress = false;
  btn.textContent = 'Book Now';
  btn.disabled = false;
}

function showBookingError(msg) {
  var el = document.getElementById('booking-error');
  el.textContent = msg;
  el.style.display = 'block';
}

// ---- Real-time Load Bookings ----
var customerUnsubscribe = null;

function loadBookings() {
  var session = getSession();
  if (!session || !session.uid) return;

  if (customerUnsubscribe) {
    customerUnsubscribe();
  }

  customerUnsubscribe = DBService.subscribeCustomerBookings(session.uid, function (bookings) {
    bookingsCache = bookings;
    renderBookings();
    updateBadge();
  });
}

function updateBadge() {
  var badge = document.getElementById('booking-badge');
  var pending = bookingsCache.filter(function (b) {
    var s = (b.status || '').toUpperCase();
    return s === 'PENDING' || s === 'NEW';
  });
  if (pending.length > 0) {
    badge.textContent = pending.length;
    badge.style.display = 'inline-flex';
  } else {
    badge.style.display = 'none';
  }
}

// ---- Payment Modal & Transaction Simulation ----
var currentPaymentTargetId = null;

function openPaymentModal(bookingId) {
  currentPaymentTargetId = bookingId;
  var b = bookingsCache.find(function (item) { return item.bookingId === bookingId || item.id === bookingId; });
  if (!b) return;

  var amount = b.amount || b.pay || 400;
  var refNumber = '369639448';
  var upiId = '369639448@upi';
  var upiNumber = '369639448';
  var qrUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=upi://pay?pa=' + upiId + '%26pn=TaskStream%20Services%26am=' + amount + '%26tr=' + refNumber;

  var container = document.getElementById('payment-modal-body');
  container.innerHTML =
    '<div style="background:var(--slate-50); border:1px solid var(--slate-200); border-radius:1rem; padding:1.25rem; text-align:center;">' +
      '<div style="margin-bottom:1rem;">' +
        '<p style="font-size:0.75rem; font-weight:700; color:var(--slate-500); uppercase">Scan UPI QR Code to Pay</p>' +
        '<div style="background:#fff; padding:0.75rem; border-radius:1rem; border:1px solid var(--slate-200); display:inline-block; margin:0.5rem 0;">' +
          '<img src="' + qrUrl + '" alt="Payment QR Code 369639448" style="width:180px; height:180px; display:block; margin:0 auto;">' +
        '</div>' +
        '<p style="font-size:0.875rem; font-weight:800; color:var(--slate-900);">Reference No: <span style="color:var(--brand); font-family:monospace;">' + refNumber + '</span></p>' +
        '<p style="font-size:0.75rem; font-weight:600; color:var(--slate-500); mt-1">UPI ID: ' + upiId + ' | Mobile: ' + upiNumber + '</p>' +
      '</div>' +
      '<div style="border-t:1px solid var(--slate-200); pt-3; font-size:0.8125rem; text-align:left; background:#fff; padding:0.75rem; border-radius:0.75rem;">' +
        '<div style="display:flex; justify-content:space-between; margin-bottom:0.25rem;"><span style="color:var(--slate-500);">Service:</span> <strong style="color:var(--slate-900);">' + (b.task || b.serviceType || b.skill) + '</strong></div>' +
        '<div style="display:flex; justify-content:space-between; margin-bottom:0.25rem;"><span style="color:var(--slate-500);">Ref Number:</span> <strong style="color:var(--brand); font-family:monospace;">' + refNumber + '</strong></div>' +
        '<div style="display:flex; justify-content:space-between;"><span style="color:var(--slate-500);">Total Payable:</span> <strong style="font-size:1.125rem; color:var(--brand);">₹' + amount + '</strong></div>' +
      '</div>' +
      '<div style="margin-top:0.75rem;">' +
        '<button type="button" id="razorpay-btn" style="width:100%; padding:0.625rem; background:#0284c7; color:#fff; border:none; border-radius:0.75rem; font-weight:700; font-size:0.875rem; cursor:pointer; display:flex; items-center; justify-content:center; gap:0.5rem;">⚡ Pay with Razorpay / Cards</button>' +
      '</div>' +
    '</div>';

  var razorpayBtn = document.getElementById('razorpay-btn');
  if (razorpayBtn) {
    razorpayBtn.addEventListener('click', function () {
      triggerRazorpayPayment(amount, b);
    });
  }

  var confirmBtn = document.getElementById('confirm-pay-btn');
  confirmBtn.textContent = 'Confirm Payment Done (₹' + amount + ')';
  confirmBtn.disabled = false;
  confirmBtn.onclick = function () { confirmPaymentTransaction(); };

  document.getElementById('payment-modal').style.display = 'flex';
}

function triggerRazorpayPayment(amount, booking) {
  if (typeof Razorpay !== 'undefined') {
    var options = {
      key: 'rzp_test_taskstream',
      amount: amount * 100,
      currency: 'INR',
      name: 'TaskStream Marketplace',
      description: booking.task || booking.skill || 'Service Payment',
      handler: function (response) {
        confirmPaymentTransaction();
      },
      prefill: {
        name: booking.customerName || 'Customer',
        contact: booking.customerMobile || '6369639448'
      },
      theme: { color: '#2563eb' }
    };
    var rzp = new Razorpay(options);
    rzp.open();
  } else {
    // Fallback confirmation
    confirmPaymentTransaction();
  }
}

function closePaymentModal() {
  document.getElementById('payment-modal').style.display = 'none';
  currentPaymentTargetId = null;
}

var paymentModalEl = document.getElementById('payment-modal');
if (paymentModalEl) {
  paymentModalEl.addEventListener('click', function (e) {
    if (e.target === this) closePaymentModal();
  });
}

async function confirmPaymentTransaction() {
  if (!currentPaymentTargetId) return;

  var confirmBtn = document.getElementById('confirm-pay-btn');
  if (confirmBtn.disabled) return;
  confirmBtn.textContent = 'Processing payment...';
  confirmBtn.disabled = true;

  var b = bookingsCache.find(function (item) { return item.bookingId === currentPaymentTargetId || item.id === currentPaymentTargetId; });
  if (!b) {
    confirmBtn.disabled = false;
    return;
  }

  // Set transient status
  b.paymentStatus = 'PROCESSING';
  b.payment_status = 'PROCESSING';
  renderBookings();

  // Simulate payment processing delay (PENDING -> PROCESSING -> PAID)
  await new Promise(function (resolve) { setTimeout(resolve, 800); });

  try {
    var res = await DBService.processPayment(currentPaymentTargetId, b.amount || b.pay || 400);

    closePaymentModal();
    showToast('✓ Payment Successful (Txn ID: ' + res.transactionId + ')');

    // Immediately open Rating & Feedback Top Modal Window!
    if (b) {
      openRatingModal(b);
    }
  } catch (err) {
    console.error('Payment transaction error:', err);
    b.paymentStatus = 'FAILED';
    b.payment_status = 'FAILED';
    renderBookings();
    confirmBtn.disabled = false;
    confirmBtn.textContent = 'Try Again';
    showToast('Payment failed. Please try again.');
  }
}

// ---- Rating & Feedback Top Modal Window Handlers ----
var currentRatingTargetBooking = null;
var selectedModalRating = 0;

function openRatingModal(booking) {
  currentRatingTargetBooking = booking;
  selectedModalRating = 0;

  var subEl = document.getElementById('rating-modal-sub');
  if (subEl) {
    subEl.textContent = (booking.task || booking.serviceType || booking.skill) + ' · ₹' + (booking.amount || booking.pay || 400) + ' Paid';
  }

  var textEl = document.getElementById('modal-feedback-text');
  if (textEl) textEl.value = '';

  var starBtns = document.querySelectorAll('#modal-star-picker .star-btn');
  starBtns.forEach(function (s) {
    s.textContent = '☆';
    s.classList.remove('active');
  });

  var modal = document.getElementById('rating-modal');
  if (modal) modal.style.display = 'flex';
}

function closeRatingModal() {
  var modal = document.getElementById('rating-modal');
  if (modal) modal.style.display = 'none';
  currentRatingTargetBooking = null;
}

// Star picker inside modal
(function setupModalStarPicker() {
  function initPicker() {
    var picker = document.getElementById('modal-star-picker');
    if (!picker) return;
    var btns = picker.querySelectorAll('.star-btn');
    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectedModalRating = Number(this.getAttribute('data-val'));
        btns.forEach(function (s) {
          var val = Number(s.getAttribute('data-val'));
          if (val <= selectedModalRating) {
            s.textContent = '★';
            s.classList.add('active');
          } else {
            s.textContent = '☆';
            s.classList.remove('active');
          }
        });
      });
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPicker);
  } else {
    initPicker();
  }
})();

var modalSkipBtnEl = document.getElementById('modal-skip-btn');
if (modalSkipBtnEl) {
  modalSkipBtnEl.addEventListener('click', function () {
    if (!currentRatingTargetBooking) return;
    DBService.submitRating(currentRatingTargetBooking.bookingId || currentRatingTargetBooking.id, null, null, true);
    showToast('Booking completed successfully.');
    closeRatingModal();
  });
}

var modalSubmitBtnEl = document.getElementById('modal-submit-btn');
if (modalSubmitBtnEl) {
  modalSubmitBtnEl.addEventListener('click', function () {
    if (!currentRatingTargetBooking) return;
    var textEl = document.getElementById('modal-feedback-text');
    var feedbackText = textEl ? textEl.value.trim() : '';

    DBService.submitRating(currentRatingTargetBooking.bookingId || currentRatingTargetBooking.id, selectedModalRating, feedbackText, false);
    showToast('✓ Thank you for your feedback!');
    closeRatingModal();
  });
}

// ---- Inline Skip & Submit Rating (for card views) ----
function skipRating(bookingId) {
  DBService.submitRating(bookingId, null, null, true);
  showToast('Booking completed successfully.');
}

function submitRating(bookingId, ratingVal, feedbackText) {
  DBService.submitRating(bookingId, ratingVal, feedbackText, false);
  showToast('✓ Thank you for your feedback!');
}


// ---- Helper: Update Worker Earnings ----
function updateWorkerEarnings(workerName, payAmount) {
  try {
    var raw = localStorage.getItem('taskstream-workers-earnings');
    var map = raw ? JSON.parse(raw) : {};
    map[workerName] = (map[workerName] || 0) + Number(payAmount || 0);
    localStorage.setItem('taskstream-workers-earnings', JSON.stringify(map));
  } catch (e) {}
}

// ---- Helper: Update Worker Rating Stats ----
function updateWorkerRatingStats(workerName, ratingVal) {
  try {
    var raw = localStorage.getItem('taskstream-worker-ratings');
    var map = raw ? JSON.parse(raw) : {};
    if (!map[workerName]) {
      map[workerName] = { totalStars: 0, count: 0, avg: 4.8 };
    }
    map[workerName].totalStars += Number(ratingVal);
    map[workerName].count += 1;
    map[workerName].avg = Number((map[workerName].totalStars / map[workerName].count).toFixed(1));
    localStorage.setItem('taskstream-worker-ratings', JSON.stringify(map));
  } catch (e) {}
}

// ---- Render Bookings List ----
function renderBookings() {
  var container = document.getElementById('bookings-list');

  if (bookingsCache.length === 0) {
    container.innerHTML =
      '<div style="text-align:center; padding:3rem 1rem; color:var(--slate-400);">' +
        '<p style="font-weight:600; margin-bottom:0.25rem;">No bookings yet</p>' +
        '<p style="font-size:0.8125rem;">Your bookings will appear here after you book a service.</p>' +
      '</div>';
    return;
  }

  container.innerHTML = '';
  bookingsCache.forEach(function (b, idx) {
    var rawStatus = (b.status || 'PENDING').toUpperCase();
    var rawPayment = (b.payment_status || 'PENDING').toUpperCase();
    var ratingState = b.rating_status || (b.rating ? 'PROVIDED' : null);

    var dateStr = b.job_date || '—';
    if (b.job_date) {
      try {
        var d = new Date(b.job_date + 'T00:00:00');
        var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        dateStr = days[d.getDay()] + ', ' + months[d.getMonth()] + ' ' + d.getDate();
      } catch (e) {}
    }

    var timeStr = b.time_slot ? ' at ' + b.time_slot : '';
    var canReschedule = (rawStatus === 'PENDING' || rawStatus === 'NEW');

    // Stepper & Workflow flags
    var isRejected = (rawStatus === 'REJECTED' || rawStatus === 'DECLINED' || rawStatus === 'CANCELLED');
    var isAccepted = (rawStatus === 'ACCEPTED' || rawStatus === 'IN_PROGRESS' || rawStatus === 'COMPLETED' || rawStatus === 'FINISHED');
    var isInProgress = (rawStatus === 'IN_PROGRESS' || rawStatus === 'COMPLETED' || rawStatus === 'FINISHED');
    var isCompleted = (rawStatus === 'COMPLETED' || rawStatus === 'FINISHED');
    var isPaid = (rawPayment === 'PAID');
    var isRatingDone = (ratingState === 'PROVIDED' || ratingState === 'SKIPPED');

    var card = document.createElement('div');
    card.className = 'bk-card-v2';

    // 1. Card Header
    var headerHTML =
      '<div class="bk-card-v2-header">' +
        '<div class="bk-card-v2-icon" style="background:' + skillIconBg(b.skill) + ';">' +
          '<span style="font-size:1.1rem;">' + skillEmoji(b.skill) + '</span>' +
        '</div>' +
        '<div>' +
          '<p class="bk-card-v2-title">' + (b.task || b.skill || 'Service') + '</p>' +
          '<p class="bk-card-v2-worker">Technician: <strong>' + (b.worker_name || 'Assigning…') + '</strong></p>' +
        '</div>' +
      '</div>' +
      '<div class="bk-card-v2-details">' +
        (b.location ? '<span class="bk-card-v2-detail">📍 ' + b.location + (b.distance_km != null ? ', ' + b.distance_km + ' km' : '') + '</span>' : '') +
        '<span class="bk-card-v2-detail">📅 ' + dateStr + timeStr + '</span>' +
      '</div>';

    // 2. Status Banner Alert
    var bannerHTML = '';
    if (isRejected) {
      bannerHTML =
        '<div style="background:#fef2f2; border:1px solid #fecaca; color:#dc2626; border-radius:0.75rem; padding:0.875rem 1rem; margin:0.875rem 0; font-size:0.875rem;">' +
          '<div style="display:flex; align-items:center; justify-content:space-between;">' +
            '<div>' +
              '<p style="font-weight:700; margin-bottom:0.125rem;">Worker rejected your request.</p>' +
              '<p style="font-size:0.75rem; color:#ef4444;">You can re-book another worker for this service.</p>' +
            '</div>' +
            '<button class="btn-brand-sm find-another-btn" data-skill="' + b.skill + '" style="font-size:0.75rem; padding:0.375rem 0.875rem;">Find Another Worker</button>' +
          '</div>' +
        '</div>';
    } else if (rawStatus === 'ACCEPTED') {
      bannerHTML =
        '<div style="background:#eff6ff; border:1px solid #bfdbfe; color:#1d4ed8; border-radius:0.75rem; padding:0.875rem 1rem; margin:0.875rem 0; font-size:0.875rem;">' +
          '<p style="font-weight:700; margin-bottom:0.25rem;">✓ Worker Accepted Your Request</p>' +
          '<p style="font-size:0.75rem; color:#3b82f6;">Technician <strong>' + (b.worker_name || 'Worker') + '</strong> has confirmed the appointment.</p>' +
        '</div>';
    } else if (rawStatus === 'IN_PROGRESS') {
      bannerHTML =
        '<div style="background:#fefce8; border:1px solid #fef08a; color:#a16207; border-radius:0.75rem; padding:0.875rem 1rem; margin:0.875rem 0; font-size:0.875rem;">' +
          '<p style="font-weight:700; margin-bottom:0.25rem;">⚡ Work in progress</p>' +
          '<p style="font-size:0.75rem; color:#ca8a04;">Worker has started the work at your location.</p>' +
        '</div>';
    } else if (isCompleted) {
      bannerHTML =
        '<div style="background:#f0fdf4; border:1px solid #bbf7d0; color:#15803d; border-radius:0.75rem; padding:0.875rem 1rem; margin:0.875rem 0; font-size:0.875rem;">' +
          '<p style="font-weight:700; margin-bottom:0.25rem;">✓ Work completed successfully.</p>' +
          '<p style="font-size:0.75rem; color:#16a34a;">Service finished.' + (!isPaid ? ' Please complete payment below.' : '') + '</p>' +
        '</div>';
    }

    // 3. Stepper Bar (if not rejected)
    var stepperHTML = '';
    if (!isRejected) {
      stepperHTML =
        '<div class="status-stepper">' +
          '<div class="step-item ' + (isAccepted ? 'done' : 'active') + '">' +
            '<div class="step-dot">' + (isAccepted ? '✓' : '1') + '</div>' +
            '<span class="step-label">Request</span>' +
          '</div>' +
          '<div class="step-item ' + (isInProgress ? 'done' : (rawStatus === 'ACCEPTED' ? 'active' : '')) + '">' +
            '<div class="step-dot">' + (isInProgress ? '✓' : '2') + '</div>' +
            '<span class="step-label">Accepted</span>' +
          '</div>' +
          '<div class="step-item ' + (isCompleted ? 'done' : (rawStatus === 'IN_PROGRESS' ? 'active' : '')) + '">' +
            '<div class="step-dot">' + (isCompleted ? '✓' : '3') + '</div>' +
            '<span class="step-label">Working</span>' +
          '</div>' +
          '<div class="step-item ' + (isPaid ? 'done' : (isCompleted ? 'active' : '')) + '">' +
            '<div class="step-dot">' + (isPaid ? '✓' : '4') + '</div>' +
            '<span class="step-label">Payment</span>' +
          '</div>' +
          '<div class="step-item ' + (isRatingDone ? 'done' : (isPaid ? 'active' : '')) + '">' +
            '<div class="step-dot">' + (isRatingDone ? '✓' : '5') + '</div>' +
            '<span class="step-label">Rating</span>' +
          '</div>' +
        '</div>';
    }

    // 4. Payment Section (Show only when COMPLETED)
    var paymentHTML = '';
    if (isCompleted && !isPaid) {
      paymentHTML =
        '<div class="payment-summary-card">' +
          '<p class="payment-summary-title">Payment Required</p>' +
          '<div class="payment-row"><span>Service:</span> <strong>' + (b.task || b.skill) + '</strong></div>' +
          '<div class="payment-row"><span>Worker:</span> <strong>' + (b.worker_name || 'Technician') + '</strong></div>' +
          '<div class="payment-row"><span>Payment status:</span> <span class="bk-status pending" style="padding:0.2rem 0.6rem; font-size:0.75rem;">Payment pending</span></div>' +
          '<div class="payment-row total"><span>Amount:</span> <span>₹' + b.pay + '</span></div>' +
          '<button class="pay-btn open-pay-modal-btn" data-id="' + b.id + '">Pay ₹' + b.pay + '</button>' +
        '</div>';
    } else if (isPaid) {
      paymentHTML =
        '<div class="payment-success-badge">' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>' +
          '<div>' +
            '<p style="font-weight:700;">✓ Payment successful</p>' +
            '<p style="font-size:0.75rem; opacity:0.9;">Transaction ID: ' + (b.transaction_id || 'TXN_9843217') + ' · Paid amount: ₹' + b.pay + '</p>' +
          '</div>' +
        '</div>';
    }

    // 5. Rating & Feedback Section (ONLY AFTER PAYMENT IS SUCCESSFUL)
    var ratingHTML = '';
    if (isCompleted && isPaid && !isRatingDone) {
      ratingHTML =
        '<div class="rating-card">' +
          '<p style="font-weight:700; font-size:0.9375rem; color:var(--slate-900);">Rate your experience (Optional)</p>' +
          '<p style="font-size:0.8125rem; color:var(--slate-500); margin-top:0.125rem;">How was your service with ' + (b.worker_name || 'the worker') + '?</p>' +
          '<div class="star-rating-picker" data-id="' + b.id + '">' +
            '<button type="button" class="star-btn" data-val="1">☆</button>' +
            '<button type="button" class="star-btn" data-val="2">☆</button>' +
            '<button type="button" class="star-btn" data-val="3">☆</button>' +
            '<button type="button" class="star-btn" data-val="4">☆</button>' +
            '<button type="button" class="star-btn" data-val="5">☆</button>' +
          '</div>' +
          '<p style="font-size:0.75rem; font-weight:600; color:var(--slate-500); margin-bottom:0.375rem;">Write your feedback (Optional)</p>' +
          '<textarea class="feedback-textarea" placeholder="Share your experience..."></textarea>' +
          '<div style="display:flex; gap:0.75rem; margin-top:0.875rem;">' +
            '<button type="button" class="btn-decline skip-rating-btn" data-id="' + b.id + '" style="width:auto; padding:0.5rem 1.25rem;">Skip</button>' +
            '<button type="button" class="btn-brand submit-rating-btn" data-id="' + b.id + '" style="flex:1;">Submit Feedback</button>' +
          '</div>' +
        '</div>';
    } else if (ratingState === 'SKIPPED') {
      ratingHTML =
        '<div style="background:var(--slate-50); border:1px solid var(--slate-200); border-radius:0.75rem; padding:0.875rem 1rem; margin-top:0.875rem; font-size:0.8125rem; color:var(--slate-600);">' +
          '<p style="font-weight:700; color:var(--slate-700);">✓ Booking completed successfully.</p>' +
          '<p style="font-size:0.75rem; color:var(--slate-400); margin-top:0.125rem;">Rating status: <em>Not provided</em></p>' +
        '</div>';
    } else if (ratingState === 'PROVIDED') {
      ratingHTML =
        '<div style="background:#faf5ff; border:1px solid #e9d5ff; border-radius:0.875rem; padding:1rem; margin-top:0.875rem;">' +
          '<p style="font-weight:700; font-size:0.875rem; color:#7e22ce;">✓ Thank you for your feedback!</p>' +
          (b.rating ? '<p style="font-size:0.8125rem; color:#a855f7; margin-top:0.25rem;">Rating given: ' + ('★'.repeat(b.rating)) + ' (' + b.rating + '/5 stars)</p>' : '') +
          (b.feedback ? '<p style="font-size:0.8125rem; color:var(--slate-600); margin-top:0.5rem; font-style:italic;">"' + b.feedback + '"</p>' : '') +
        '</div>';
    }

    // 6. Card Footer
    var statusDisplay = isRejected ? 'REJECTED' : (rawPayment === 'PAID' ? (isRatingDone ? 'FINISHED' : 'PAID') : rawStatus);
    var statusClassDisplay = isRejected ? 'cancelled' : (isCompleted ? 'completed' : (isAccepted ? 'confirmed' : 'pending'));

    var footerHTML =
      '<div class="bk-card-v2-footer" style="margin-top:1rem; border-top:1px solid var(--slate-100); padding-top:0.75rem;">' +
        '<span class="bk-status ' + statusClassDisplay + '">' + statusDisplay + '</span>' +
        '<div style="display:flex; align-items:center; gap:0.5rem;">' +
          (b.pay ? '<span style="font-weight:700; font-size:0.875rem;">₹' + b.pay + '</span>' : '') +
          (canReschedule ? '<button class="reschedule-btn" data-idx="' + idx + '">Reschedule</button>' : '') +
        '</div>' +
      '</div>';

    card.innerHTML = headerHTML + bannerHTML + stepperHTML + paymentHTML + ratingHTML + footerHTML;

    // Event listeners
    if (isRejected) {
      var findBtn = card.querySelector('.find-another-btn');
      if (findBtn) {
        findBtn.addEventListener('click', function () {
          var skill = this.getAttribute('data-skill') || 'Plumber';
          openBookingModal(skill);
        });
      }
    }

    if (canReschedule) {
      var rBtn = card.querySelector('.reschedule-btn');
      if (rBtn) {
        rBtn.addEventListener('click', function () { openReschedule(idx); });
      }
    }

    if (isCompleted && !isPaid) {
      var payModalBtn = card.querySelector('.open-pay-modal-btn');
      if (payModalBtn) {
        payModalBtn.addEventListener('click', function () {
          var bId = this.getAttribute('data-id');
          openPaymentModal(bId);
        });
      }
    }

    if (isCompleted && isPaid && !isRatingDone) {
      var selectedRating = 0;
      var starBtns = card.querySelectorAll('.star-btn');
      starBtns.forEach(function (star) {
        star.addEventListener('click', function () {
          selectedRating = Number(this.getAttribute('data-val'));
          starBtns.forEach(function (s) {
            var val = Number(s.getAttribute('data-val'));
            if (val <= selectedRating) {
              s.textContent = '★';
              s.classList.add('active');
            } else {
              s.textContent = '☆';
              s.classList.remove('active');
            }
          });
        });
      });

      var skipBtn = card.querySelector('.skip-rating-btn');
      if (skipBtn) {
        skipBtn.addEventListener('click', function () {
          var bId = this.getAttribute('data-id');
          skipRating(bId);
        });
      }

      var submitBtn = card.querySelector('.submit-rating-btn');
      if (submitBtn) {
        submitBtn.addEventListener('click', function () {
          var bId = this.getAttribute('data-id');
          var textarea = card.querySelector('.feedback-textarea');
          var text = textarea ? textarea.value.trim() : '';
          submitRating(bId, selectedRating, text);
        });
      }
    }

    container.appendChild(card);
  });
}



// ---- Reschedule ----
function openReschedule(idx) {
  rescheduleTarget = idx;
  rescheduleTimeSlot = timeSlots[0];
  var b = bookingsCache[idx];

  var tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  var dateInput = document.getElementById('reschedule-date');
  dateInput.min = tomorrow.toISOString().split('T')[0];
  dateInput.value = b.job_date || tomorrow.toISOString().split('T')[0];

  document.getElementById('reschedule-summary').innerHTML =
    '<div style="background:var(--slate-50); border-radius:0.75rem; padding:1rem;">' +
      '<p style="font-weight:700;">' + (b.task || b.skill) + '</p>' +
      '<p style="font-size:0.8125rem; color:var(--slate-500);">' + (b.worker_name || 'Worker') + ' · ' + (b.location || '') + '</p>' +
    '</div>';

  renderRescheduleSlots();
  document.getElementById('reschedule-error').style.display = 'none';
  document.getElementById('reschedule-modal').style.display = 'flex';
}

function closeReschedule() {
  document.getElementById('reschedule-modal').style.display = 'none';
  rescheduleTarget = null;
}

var reschedModalEl = document.getElementById('reschedule-modal');
if (reschedModalEl) {
  reschedModalEl.addEventListener('click', function (e) {
    if (e.target === this) closeReschedule();
  });
}

function renderRescheduleSlots() {
  var container = document.getElementById('reschedule-time-slots');
  container.innerHTML = '';
  timeSlots.forEach(function (t) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = t;
    btn.className = 'time-slot' + (rescheduleTimeSlot === t ? ' active' : '');
    btn.addEventListener('click', function () {
      rescheduleTimeSlot = t;
      renderRescheduleSlots();
    });
    container.appendChild(btn);
  });
}

function confirmReschedule() {
  if (rescheduleTarget === null) return;

  var newDate = document.getElementById('reschedule-date').value;
  if (!newDate) {
    var err = document.getElementById('reschedule-error');
    err.textContent = 'Please select a new date.';
    err.style.display = 'block';
    return;
  }

  var b = bookingsCache[rescheduleTarget];

  // Update in local storage
  var all = getLocalBookings();
  for (var i = 0; i < all.length; i++) {
    if (all[i].id === b.id) {
      all[i].job_date = newDate;
      all[i].time_slot = rescheduleTimeSlot;
      break;
    }
  }
  localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(all));

  // Also update Firestore if configured
  if (isFirebaseConfigured() && b.id && b.id.indexOf('bk_') !== 0) {
    try {
      db.collection('service_requests').doc(b.id).update({
        job_date: newDate,
        time_slot: rescheduleTimeSlot
      });
    } catch (e) { /* silent */ }
  }

  closeReschedule();
  loadBookings();
}

// ---- Helpers ----
function mapStatus(status) {
  if (!status) return 'pending';
  var s = status.toLowerCase();
  if (s === 'new' || s === 'pending') return 'upcoming';
  if (s === 'upcoming') return 'upcoming';
  if (s === 'active' || s === 'confirmed' || s === 'in progress') return 'confirmed';
  if (s === 'completed') return 'completed';
  if (s === 'cancelled') return 'cancelled';
  return 'upcoming';
}

function capitalizeStatus(status) {
  if (!status) return 'Upcoming';
  var s = status.toLowerCase();
  if (s === 'new' || s === 'pending') return 'Upcoming';
  if (s === 'upcoming') return 'Upcoming';
  if (s === 'active' || s === 'confirmed') return 'In Progress';
  if (s === 'completed') return 'Completed';
  if (s === 'cancelled') return 'Cancelled';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function skillEmoji(skill) {
  if (!skill) return '🛠️';
  var s = skill.toLowerCase();
  if (s.indexOf('electric') >= 0) return '⚡';
  if (s.indexOf('carpenter') >= 0 || s.indexOf('carpentry') >= 0) return '🪚';
  if (s.indexOf('paint') >= 0) return '🎨';
  if (s.indexOf('plumb') >= 0) return '🔧';
  if (s.indexOf('clean') >= 0) return '🧹';
  return '🛠️';
}

function skillIconBg(skill) {
  if (!skill) return '#f1f5f9';
  var s = skill.toLowerCase();
  if (s.indexOf('electric') >= 0) return '#fef3c7';
  if (s.indexOf('carpenter') >= 0 || s.indexOf('carpentry') >= 0) return '#fee2e2';
  if (s.indexOf('paint') >= 0) return '#ede9fe';
  if (s.indexOf('plumb') >= 0) return '#dbeafe';
  if (s.indexOf('clean') >= 0) return '#e0f2fe';
  return '#f1f5f9';
}

// ---- Auto Sync (Storage Listener + Polling) ----
window.addEventListener('storage', function (e) {
  if (e.key === BOOKINGS_STORAGE_KEY) {
    loadBookings();
  }
});
setInterval(function () {
  if (currentTab === 'bookings') {
    loadBookings();
  }
}, 2000);

// ---- Init ----
setupSidebar();
renderServices();

// Hash-based deep link (e.g. customer.html#bookings)
if (window.location.hash === '#bookings') {
  switchTab('bookings');
}

