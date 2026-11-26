/* =========================================================
   Bookings Page Logic
   Handles: sidebar, localStorage bookings display,
   Supabase finished jobs (pay, rate, review)
   ========================================================= */

// ---- Sidebar Setup ----
(function setupSidebar() {
  var session = getSession();
  var name = (session && session.name) ? session.name : 'Alex Peterson';
  document.getElementById('user-name').textContent = name;
  document.getElementById('avatar').textContent = name.slice(0, 2).toUpperCase();

  var count = getTodaysBookingCount();
  if (count > 0) {
    var badge = document.getElementById('booking-badge');
    badge.textContent = count;
    badge.style.display = 'inline-flex';
  }

  document.getElementById('signout-btn').addEventListener('click', function () {
    signOut();
    window.location.href = '../index.html';
  });
})();

// ---- Responsive Layout ----
function updateLayout() {
  var layout = document.getElementById('customer-layout');
  if (window.innerWidth >= 768) {
    layout.style.gridTemplateColumns = '1fr 3fr';
  } else {
    layout.style.gridTemplateColumns = '1fr';
  }
}
updateLayout();
window.addEventListener('resize', updateLayout);

// ---- Render localStorage Bookings ----
function renderBookings() {
  var bookings = getBookings();
  var todayCount = getTodaysBookingCount();
  var container = document.getElementById('bookings-list');
  container.innerHTML = '';

  if (todayCount > 0) {
    var badge = document.getElementById('today-badge');
    badge.textContent = todayCount;
    badge.style.display = 'inline';
  }

  bookings.forEach(function (b) {
    var isCompleted = b.status === 'Completed';
    var row = document.createElement('div');
    row.className = 'booking-row';
    var prof = (typeof getEligibleProfessionForSkill === 'function')
      ? getEligibleProfessionForSkill(b.task || b.skill)
      : (b.worker_profession || b.profession || b.skill || 'Worker');
    if (prof === 'Technician' && b.task && !/tech|appliance|ac|laptop/.test(b.task.toLowerCase())) {
      prof = b.skill || 'Worker';
    }
    var workerName = b.worker_name || b.workerName || b.worker;
    if (prof === 'Painter' && (!workerName || workerName === 'Technician' || workerName === 'Assigning…')) {
      workerName = 'Sarathi (Painter)';
    } else if (prof === 'Carpenter' && (!workerName || workerName.indexOf('Arun') >= 0 || workerName === 'Assigning…')) {
      workerName = 'Sarathi (Carpenter)';
    } else if (!workerName) {
      workerName = 'Assigning ' + prof + '…';
    }
    row.innerHTML =
      '<div style="display:flex; gap:1rem;">' +
        '<div style="width:3rem; height:3rem; border-radius:0.75rem; display:flex; align-items:center; justify-content:center; font-weight:700;' +
          (isCompleted ? ' background:var(--emerald-50); color:var(--emerald-600);' : ' background:color-mix(in oklch,var(--brand) 10%,transparent); color:var(--brand);') +
        '">' + initials(b.skill) + '</div>' +
        '<div>' +
          '<h3 style="font-weight:700;">' + b.task + '</h3>' +
          '<p style="font-size:0.75rem; color:var(--slate-500);">' + prof + ': ' + workerName + ' • ' + (b.when || b.time_slot || '09:00 AM') + '</p>' +
        '</div>' +
      '</div>' +
      '<div class="booking-actions" style="display:flex; align-items:center; gap:1rem; margin-top:1rem;">' +
        '<span class="badge ' + (isCompleted ? 'badge-emerald' : 'badge-blue') + '">' + b.status + '</span>' +
        '<button style="color:var(--slate-400); background:none; border:none; cursor:pointer; font-size:0.875rem; transition:color 150ms;">' +
          (isCompleted ? 'Details' : 'Reschedule') +
        '</button>' +
      '</div>';
    container.appendChild(row);
  });
}
renderBookings();

// ---- Load Finished Jobs (Supabase) ----
async function loadFinishedJobs() {
  try {
    var session = getSession();
    var customerName = (session && session.name) ? session.name : 'Customer';
    var jobs = await getRequestsForCustomer(customerName);
    var finished = jobs.filter(function (j) { return j.status === 'completed'; });

    if (finished.length === 0) return;

    document.getElementById('finished-section').style.display = 'block';
    renderFinishedJobs(finished);
  } catch (err) {
    // silently fail — bookings still show from localStorage
  }
}

function renderFinishedJobs(jobs) {
  var container = document.getElementById('finished-list');
  container.innerHTML = '';

  jobs.forEach(function (job) {
    var card = document.createElement('div');
    card.style.cssText = 'padding:1.25rem; border-radius:1rem; border:1px solid var(--slate-100);';

    var isPaid = job.payment_status === 'paid';

    // Top row: task info + pay button
    var topRow = document.createElement('div');
    topRow.style.cssText = 'display:flex; flex-wrap:wrap; justify-content:space-between; gap:1rem;';

    var infoDiv = document.createElement('div');
    infoDiv.innerHTML =
      '<h3 style="font-weight:700;">' + job.task + '</h3>' +
      '<p style="font-size:0.75rem; color:var(--slate-500);">' +
        job.worker_name +
        (job.job_date ? ' • ' + job.job_date : '') +
        (job.time_slot ? ' • ' + job.time_slot : '') +
      '</p>';

    var actionDiv = document.createElement('div');
    actionDiv.style.cssText = 'display:flex; align-items:center; gap:0.75rem;';
    actionDiv.innerHTML = '<span style="font-weight:700;">₹' + job.pay + '</span>';

    if (isPaid) {
      actionDiv.innerHTML += '<span class="badge badge-emerald">Paid</span>';
    } else {
      var payBtn = document.createElement('button');
      payBtn.className = 'btn-brand-md';
      payBtn.textContent = 'Pay ₹' + job.pay;
      payBtn.addEventListener('click', function () {
        payBtn.disabled = true;
        payBtn.textContent = 'Paying…';
        payForRequest(job.id).then(function () {
          loadFinishedJobs();
        }).catch(function () {
          payBtn.disabled = false;
          payBtn.textContent = 'Pay ₹' + job.pay;
        });
      });
      actionDiv.appendChild(payBtn);
    }

    topRow.appendChild(infoDiv);
    topRow.appendChild(actionDiv);
    card.appendChild(topRow);

    // Review section (shown after payment, before review is submitted)
    if (isPaid && job.rating == null) {
      var reviewDiv = document.createElement('div');
      reviewDiv.style.cssText = 'margin-top:1.25rem; padding-top:1.25rem; border-top:1px solid var(--slate-100);';

      var currentRating = 0;
      var feedbackText = '';

      reviewDiv.innerHTML =
        '<p style="font-size:0.875rem; font-weight:600;">How was the work?</p>' +
        '<div id="stars-' + job.id + '" style="display:flex; gap:0.25rem; margin-top:0.5rem;"></div>' +
        '<textarea id="feedback-' + job.id + '" rows="3" placeholder="Share feedback about the worker (optional)" style="margin-top:0.75rem; width:100%; padding:0.75rem 1rem; border-radius:0.75rem; border:1px solid var(--slate-200); background:var(--slate-50); font-size:0.875rem; outline:none; resize:none; font-family:inherit;"></textarea>' +
        '<button id="review-btn-' + job.id + '" class="btn-dark" style="margin-top:0.75rem;" disabled>Submit review</button>';

      card.appendChild(reviewDiv);

      // Render stars after DOM is ready
      setTimeout(function () {
        var starsContainer = document.getElementById('stars-' + job.id);
        for (var n = 1; n <= 5; n++) {
          (function (num) {
            var starBtn = document.createElement('button');
            starBtn.type = 'button';
            starBtn.setAttribute('aria-label', num + ' star');
            starBtn.style.cssText = 'padding:0.25rem; border:none; background:transparent; cursor:pointer;';
            starBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="' + 'var(--slate-300)' + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:1.5rem;height:1.5rem;"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
            starBtn.addEventListener('click', function () {
              currentRating = num;
              updateStars(job.id, num);
              document.getElementById('review-btn-' + job.id).disabled = false;
            });
            starsContainer.appendChild(starBtn);
          })(n);
        }

        document.getElementById('review-btn-' + job.id).addEventListener('click', function () {
          if (currentRating === 0) return;
          var btn = this;
          btn.disabled = true;
          var fb = document.getElementById('feedback-' + job.id).value.trim();
          submitReview(job.id, currentRating, fb).then(function () {
            loadFinishedJobs();
          }).catch(function () {
            btn.disabled = false;
          });
        });
      }, 0);
    }

    // Already reviewed
    if (job.rating != null) {
      var ratingDiv = document.createElement('div');
      ratingDiv.style.cssText = 'margin-top:1rem; padding-top:1rem; border-top:1px solid var(--slate-100);';
      ratingDiv.innerHTML =
        '<div style="display:flex; align-items:center; gap:0.25rem; color:var(--amber-500); font-size:0.875rem; font-weight:700;">' +
          '★'.repeat(job.rating) +
          '<span style="color:var(--slate-400); font-weight:500; margin-left:0.25rem;">Your rating</span>' +
        '</div>' +
        (job.feedback ? '<p style="font-size:0.875rem; color:var(--slate-600); margin-top:0.25rem;">\u201C' + job.feedback + '\u201D</p>' : '');
      card.appendChild(ratingDiv);
    }

    container.appendChild(card);
  });
}

function updateStars(jobId, rating) {
  var starsContainer = document.getElementById('stars-' + jobId);
  var buttons = starsContainer.querySelectorAll('button');
  buttons.forEach(function (btn, idx) {
    var n = idx + 1;
    if (n <= rating) {
      btn.querySelector('svg').setAttribute('fill', '#fbbf24');
      btn.querySelector('svg').setAttribute('stroke', '#fbbf24');
    } else {
      btn.querySelector('svg').setAttribute('fill', 'none');
      btn.querySelector('svg').setAttribute('stroke', 'var(--slate-300)');
    }
  });
}

loadFinishedJobs();
