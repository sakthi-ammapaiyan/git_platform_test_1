// Node.js simulation test for DBService, customer.js, and worker.js logic

global.window = global;
global.document = {
  getElementById: function (id) {
    return {
      value: id === 'book-date' ? '2026-09-12' : (id === 'book-address' ? 'Coimbatore Central' : 'Details'),
      style: {},
      textContent: ''
    };
  },
  createElement: function () {
    return {
      style: {},
      innerHTML: '',
      addEventListener: function () {},
      appendChild: function () {}
    };
  },
  body: { appendChild: function () {} }
};
global.window.addEventListener = function () {};

// Mock localStorage
var store = {};
global.localStorage = {
  getItem: function (k) { return store[k] || null; },
  setItem: function (k, v) { store[k] = String(v); },
  removeItem: function (k) { delete store[k]; },
  clear: function () { store = {}; }
};

// Seed corrupted booking in localStorage matching Screenshot 2:
// Customer "SAKTHI SAKTHI" booked "Carpenter work" with Arun Kumar
store['taskstream-bookings-list'] = JSON.stringify([
  {
    id: 'bk_corrupted_1',
    task: 'Carpenter work',
    customerName: 'SAKTHI SAKTHI',
    workerName: 'Arun Kumar',
    workerId: 'w5',
    worker_profession: 'Plumber',
    status: 'PENDING',
    job_date: '2026-09-12',
    time_slot: '09:00 AM',
    location: 'Chembur',
    distance_km: 0.9,
    pay: 378
  },
  {
    id: 'bk_painter_1',
    task: 'Painter work',
    customerName: 'Anita Roy',
    workerName: 'Technician',
    worker_profession: 'Technician',
    status: 'COMPLETED',
    payment_status: 'PENDING',
    job_date: '2026-09-12',
    time_slot: '09:00 AM',
    location: 'Coimbatore',
    distance_km: 3.8,
    pay: 343
  }
]);

// Load db-service
require('../js/db-service.js');

console.log("=" * 50);
console.log("TESTING CLIENT DATA HEALING & FILTERING");

// Test 1: Data healing
var healedList = JSON.parse(store['taskstream-bookings-list']);
console.log("\nHealed bookings count:", healedList.length);

var carpenterBooking = healedList.find(b => b.task === 'Carpenter work');
console.log("Carpenter booking assigned worker:", carpenterBooking.workerName, "(Profession:", carpenterBooking.workerProfession, ")");
if (carpenterBooking.workerName === 'Arun Kumar') {
  console.error("FAIL: Carpenter work is still assigned to Arun Kumar!");
  process.exit(1);
}
if (carpenterBooking.workerName !== 'Sarathi') {
  console.error("FAIL: Carpenter work was not healed to Sarathi!");
  process.exit(1);
}
console.log("✓ Carpenter work successfully reassigned from Arun Kumar to Sarathi!");

var painterBooking = healedList.find(b => b.task === 'Painter work');
console.log("Painter booking assigned worker:", painterBooking.workerName, "(Profession:", painterBooking.workerProfession, ")");
if (painterBooking.workerName === 'Technician') {
  console.error("FAIL: Painter work is still assigned to Technician!");
  process.exit(1);
}
if (painterBooking.workerName !== 'Sarathi') {
  console.error("FAIL: Painter work was not healed to Sarathi!");
  process.exit(1);
}
console.log("✓ Painter work successfully reassigned from Technician to Sarathi!");

// Test 2: subscribeWorkerRequests for Arun Kumar
global.DBService.subscribeWorkerRequests('w5', 'Arun Kumar', function (data) {
  console.log("\nArun Kumar new requests:", data.newRequests.length);
  var anyCarpenter = data.newRequests.some(r => (r.task || '').indexOf('Carpenter') >= 0);
  if (anyCarpenter) {
    console.error("FAIL: Arun Kumar received Carpenter work requests!");
    process.exit(1);
  }
  console.log("✓ Arun Kumar sees 0 Carpenter requests!");
});

// Test 3: checkWorkerSkillQualification unit test
var checkQual = global.DBService.checkWorkerSkillQualification;
if (checkQual('Arun Kumar', ['Plumber'], { task: 'Carpenter work' })) {
  console.error("FAIL: checkWorkerSkillQualification allowed Carpenter work for Arun Kumar!");
  process.exit(1);
}
if (checkQual('Arun Kumar', ['Plumber'], { task: 'Painter work' })) {
  console.error("FAIL: checkWorkerSkillQualification allowed Painter work for Arun Kumar!");
  process.exit(1);
}
if (!checkQual('Arun Kumar', ['Plumber'], { task: 'Plumber work' })) {
  console.error("FAIL: checkWorkerSkillQualification rejected Plumber work for Arun Kumar!");
  process.exit(1);
}
if (!checkQual('Sarathi', ['Carpenter', 'Painter'], { task: 'Carpenter work' })) {
  console.error("FAIL: checkWorkerSkillQualification rejected Carpenter work for Sarathi!");
  process.exit(1);
}
if (!checkQual('Sarathi', ['Carpenter', 'Painter'], { task: 'Painter work' })) {
  console.error("FAIL: checkWorkerSkillQualification rejected Painter work for Sarathi!");
  process.exit(1);
}
console.log("✓ All checkWorkerSkillQualification unit assertions passed!");

console.log("\nALL NODE.JS CLIENT TESTS PASSED!");
