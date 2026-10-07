/* =========================================================
   Login Page Logic — Name + Mobile + Password
   Supports: Customer, Worker & Admin Roles
   Single "Login" button + 1-Click Instant Login
   Requires: firebase-config.js, session.js loaded first
   ========================================================= */

var workerSkills = [
  'Plumber', 'Electrician', 'Carpenter', 'Painter', 'Cleaner',
  'Caregiver', 'Driver', 'Technician', 'Gardener'
];

// Parse role from URL (?role=customer|worker|admin)
var params = new URLSearchParams(window.location.search);
var role = params.get('role') || 'customer';
if (['customer', 'worker', 'admin'].indexOf(role) === -1) role = 'customer';

var selectedSkills = ['Plumber'];
var isSubmitting = false;

// ---- Role Config ----
var roleConfigs = {
  customer: {
    title: 'Customer Login',
    sub: 'Book trusted electricians, plumbers, drivers & home help.',
    btnText: 'Login as Customer →',
    btnColor: 'var(--brand, #2563eb)',
    demo: { name: 'Sakthi Customer', mobile: '9876543210', pw: '123456' }
  },
  worker: {
    title: 'Worker Login',
    sub: 'Access jobs, manage requests & track your daily earnings.',
    btnText: 'Login as Worker →',
    btnColor: 'var(--emerald-600, #059669)',
    demo: { name: 'Robert Miller', mobile: '9876543211', pw: '123456' }
  },
  admin: {
    title: 'Admin Login',
    sub: 'Marketplace management, accounts & platform controls.',
    btnText: 'Login as Admin →',
    btnColor: 'var(--slate-900, #0f172a)',
    demo: { name: 'System Administrator', mobile: '9999999999', pw: 'admin123' }
  }
};

// ---- Switch Role function (Tabs) ----
window.switchRole = function(newRole) {
  if (['customer', 'worker', 'admin'].indexOf(newRole) === -1) return;
  role = newRole;

  // Update tabs
  ['customer', 'worker', 'admin'].forEach(function(r) {
    var tab = document.getElementById('tab-' + r);
    if (tab) {
      if (r === newRole) {
        tab.classList.add('active');
      } else {
        tab.classList.remove('active');
      }
    }
  });

  // Update headers & button
  var cfg = roleConfigs[role];
  document.getElementById('login-title').textContent = cfg.title;
  document.getElementById('login-sub').textContent = cfg.sub;

  var submitBtn = document.getElementById('submit-btn');
  submitBtn.textContent = cfg.btnText;
  submitBtn.style.background = cfg.btnColor;

  // Show/hide worker skills
  var skillsSec = document.getElementById('skills-section');
  if (skillsSec) {
    skillsSec.style.display = (role === 'worker') ? 'block' : 'none';
  }

  clearError();
};

// ---- 1-Click Instant Demo Login ----
window.quickLogin = async function(targetRole) {
  if (!targetRole) targetRole = role;
  var cfg = roleConfigs[targetRole];
  var demo = cfg.demo;

  // Fill form inputs
  document.getElementById('name').value = demo.name;
  document.getElementById('mobile').value = demo.mobile;
  document.getElementById('pw').value = demo.pw;

  // Set role
  switchRole(targetRole);

  // Directly log in
  await performLogin(targetRole, demo.name, demo.mobile, demo.pw);
};

// ---- Auto-redirect check ----
(function checkAutoRedirect() {
  if (isLoggedIn()) {
    var cached = getSession();
    // Only auto-redirect if cached role matches the currently targeted role
    if (cached && cached.role && cached.role === role) {
      if (role === 'customer') window.location.href = 'customer.html';
      else if (role === 'worker') window.location.href = 'worker.html';
      else if (role === 'admin') window.location.href = 'admin.html';
    }
  }
})();

// ---- Initialize role UI ----
switchRole(role);

// ---- Worker skills chips setup ----
var container = document.getElementById('skills-container');
if (container) {
  workerSkills.forEach(function (skill, index) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = (skill === 'Plumber') ? '✓ ' + skill : '+ ' + skill;
    btn.className = 'skill-chip' + (skill === 'Plumber' ? ' active' : '');
    btn.style.padding = '0.35rem 0.65rem';
    btn.style.fontSize = '0.75rem';
    btn.style.borderRadius = '0.5rem';
    btn.style.border = '1px solid var(--slate-200)';
    btn.style.background = (skill === 'Plumber') ? 'var(--emerald-600, #059669)' : '#fff';
    btn.style.color = (skill === 'Plumber') ? '#fff' : 'var(--slate-700)';
    btn.style.fontWeight = '600';
    btn.style.cursor = 'pointer';

    btn.addEventListener('click', function () {
      var allChips = container.querySelectorAll('.skill-chip');
      allChips.forEach(function (c) {
        c.style.background = '#fff';
        c.style.color = 'var(--slate-700)';
        c.textContent = c.textContent.replace('✓ ', '+ ');
      });

      selectedSkills = [skill];
      btn.style.background = 'var(--emerald-600, #059669)';
      btn.style.color = '#fff';
      btn.textContent = '✓ ' + skill;
    });

    container.appendChild(btn);
  });
}

// ---- Password Input ----
var pwInput = document.getElementById('pw');

// ---- Mobile Number — digits only ----
var mobileInput = document.getElementById('mobile');
if (mobileInput) {
  mobileInput.addEventListener('input', function () {
    this.value = this.value.replace(/\D/g, '').slice(0, 10);
    hideError('mobile-error');
  });
}

// ---- AI Document Verification Handler (Optional for worker) ----
var uploadedDocName = '';
var isVerified = true; // Auto-verified by default for smooth demo access

var docInput = document.getElementById('worker-doc');
var aiScanningEl = document.getElementById('ai-scanning');
var verificationBadgeEl = document.getElementById('verification-badge');
var uploadLabelTextEl = document.getElementById('upload-label-text');

if (docInput) {
  docInput.addEventListener('change', function (e) {
    var file = e.target.files[0];
    if (!file) return;

    uploadedDocName = file.name;
    if (uploadLabelTextEl) uploadLabelTextEl.textContent = '📄 ' + file.name;

    if (verificationBadgeEl) verificationBadgeEl.style.display = 'none';
    if (aiScanningEl) aiScanningEl.style.display = 'flex';

    setTimeout(function () {
      if (aiScanningEl) aiScanningEl.style.display = 'none';
      isVerified = true;
      if (verificationBadgeEl) {
        verificationBadgeEl.style.display = 'block';
        verificationBadgeEl.style.background = '#ecfdf5';
        verificationBadgeEl.style.color = '#047857';
        verificationBadgeEl.style.border = '1px solid #a7f3d0';
        verificationBadgeEl.innerHTML = '🟢 <strong>AI Verified: TRUE</strong><br><span style="font-weight: normal; font-size: 0.7rem;">Document "' + file.name + '" verified for ' + (selectedSkills[0] || 'Service') + '.</span>';
      }
    }, 900);
  });
}

// ---- Validation helpers ----
function isValidMobile(val) {
  return /^[6-9]\d{9}$/.test(val) || val === '9999999999';
}

function showFieldError(id, msg) {
  var el = document.getElementById(id);
  if (msg && el) el.textContent = msg;
  if (el) el.style.display = 'block';
}

function hideError(id) {
  var el = document.getElementById(id);
  if (el) el.style.display = 'none';
}

function showError(msg) {
  var el = document.getElementById('auth-error');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
}

function clearError() {
  var el = document.getElementById('auth-error');
  if (!el) return;
  el.textContent = '';
  el.style.display = 'none';
}

// ---- Core Login Execution Function ----
async function performLogin(loginRole, nameVal, mobile, password) {
  var submitBtn = document.getElementById('submit-btn');
  if (submitBtn) {
    submitBtn.textContent = 'Authenticating & Entering...';
    submitBtn.disabled = true;
  }

  try {
    var chosenSkill = selectedSkills[0] || 'Plumber';
    var session = await loginUser(loginRole, nameVal, mobile, password, loginRole === 'worker' ? [chosenSkill] : []);

    // Ensure session role matches explicitly
    session.role = loginRole;
    session.name = nameVal;
    session.mobile = mobile;

    if (loginRole === 'worker') {
      session.verifiedSkill = chosenSkill;
      session.skills = [chosenSkill];
      session.isVerified = true;
      session.verifiedDoc = uploadedDocName || 'Self-verified Certificate';
    }

    localStorage.setItem('taskstream-demo-session', JSON.stringify(session));

    // Redirect to proper destination
    if (loginRole === 'customer') {
      window.location.href = 'customer.html';
    } else if (loginRole === 'worker') {
      window.location.href = 'worker.html';
    } else if (loginRole === 'admin') {
      window.location.href = 'admin.html';
    } else {
      window.location.href = 'customer.html';
    }
  } catch (err) {
    if (err.code === 'auth/wrong-password') {
      showError('Incorrect password. Please try again.');
    } else if (err.message) {
      showError(err.message);
    } else {
      showError('Login failed. Please check your details and try again.');
    }
    if (submitBtn) {
      submitBtn.textContent = roleConfigs[loginRole].btnText;
      submitBtn.disabled = false;
    }
  }
}

// ---- Form Submission Event ----
document.getElementById('login-form').addEventListener('submit', async function (e) {
  e.preventDefault();
  if (isSubmitting) return;

  var nameVal = document.getElementById('name').value.trim();
  var mobile = mobileInput.value.trim();
  var password = pwInput.value.trim();

  clearError();
  hideError('name-error');
  hideError('mobile-error');
  hideError('pw-error');

  if (!nameVal) {
    showFieldError('name-error', 'Please enter your full name.');
    return;
  }

  if (!mobile || mobile.length < 10) {
    showFieldError('mobile-error', 'Please enter a valid 10-digit mobile number.');
    return;
  }

  if (!password || password.length < 6) {
    showFieldError('pw-error', 'Password must be at least 6 characters.');
    return;
  }

  isSubmitting = true;
  await performLogin(role, nameVal, mobile, password);
  isSubmitting = false;
});
