/* =========================================================
   Login Page Logic — Mobile + Password
   Requires users to register on the platform first.
   Strictly validates required fields before allowing login.
   Supports: Customer, Worker & Admin Roles
   Requires: firebase-config.js, session.js loaded first
   ========================================================= */

// Parse role & registration redirect from URL (?role=customer|worker|admin&registered=true&mobile=...)
var params = new URLSearchParams(window.location.search);
var role = params.get('role') || 'customer';
if (['customer', 'worker', 'admin'].indexOf(role) === -1) role = 'customer';

var isRegisteredRedirect = params.get('registered') === 'true';
var prefillMobile = params.get('mobile') || localStorage.getItem('taskstream_last_registered_mobile') || '';
var isSubmitting = false;

// ---- Role Config ----
var roleConfigs = {
  customer: {
    title: 'Customer Login',
    sub: 'Sign in to book trusted electricians, plumbers & home services.',
    btnText: 'Login as Customer →',
    btnColor: 'var(--brand, #2563eb)',
    demo: { mobile: '9876543210', pw: '123456' }
  },
  worker: {
    title: 'Worker Login',
    sub: 'Sign in to access assigned jobs, manage requests & track earnings.',
    btnText: 'Login as Worker →',
    btnColor: 'var(--emerald-600, #059669)',
    demo: { mobile: '9876543211', pw: '123456' }
  },
  admin: {
    title: 'Admin Access',
    sub: 'Marketplace management, accounts oversight & platform controls.',
    btnText: 'Login as Admin →',
    btnColor: 'var(--slate-900, #0f172a)',
    demo: { mobile: '9999999999', pw: 'admin123' }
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
        tab.className = 'role-tab-btn active' + (r === 'worker' ? ' worker-active' : r === 'admin' ? ' admin-active' : '');
      } else {
        tab.className = 'role-tab-btn';
      }
    }
  });

  // Update headers & button
  var cfg = roleConfigs[role];
  var titleEl = document.getElementById('login-title');
  var subEl = document.getElementById('login-sub');
  var submitBtn = document.getElementById('submit-btn');
  var topRegLink = document.getElementById('top-register-link');
  var bottomRegLink = document.getElementById('bottom-register-link');

  if (titleEl) titleEl.textContent = cfg.title;
  if (subEl) subEl.textContent = cfg.sub;

  if (submitBtn) {
    submitBtn.textContent = cfg.btnText;
    submitBtn.style.background = cfg.btnColor;
  }

  var regTargetUrl = 'register.html?role=' + (role === 'admin' ? 'customer' : role);
  if (topRegLink) topRegLink.href = regTargetUrl;
  if (bottomRegLink) bottomRegLink.href = regTargetUrl;

  clearError();
};

// ---- Auto-redirect check ----
(function checkAutoRedirect() {
  if (isLoggedIn()) {
    var cached = getSession();
    if (cached && cached.role && cached.role === role) {
      if (role === 'customer') window.location.href = 'customer.html';
      else if (role === 'worker') window.location.href = 'worker.html';
      else if (role === 'admin') window.location.href = 'admin.html';
    }
  }
})();

// ---- Initialize role UI ----
switchRole(role);

// ---- Inputs setup ----
var mobileInput = document.getElementById('mobile');
var pwInput = document.getElementById('pw');

if (mobileInput) {
  if (prefillMobile) {
    mobileInput.value = prefillMobile.replace(/\D/g, '').slice(0, 10);
  }

  mobileInput.addEventListener('input', function () {
    this.value = this.value.replace(/\D/g, '').slice(0, 10);
    hideError('mobile-error');
  });
}

if (pwInput) {
  pwInput.addEventListener('input', function () {
    hideError('pw-error');
  });
}

// Show success banner if redirected from registration
if (isRegisteredRedirect) {
  var banner = document.getElementById('registration-success-banner');
  if (banner) {
    banner.style.display = 'block';
  }
}

// ---- Validation helpers ----
function showFieldError(id, msg) {
  var el = document.getElementById(id);
  if (msg && el) el.textContent = msg;
  if (el) el.style.display = 'block';
}

function hideError(id) {
  var el = document.getElementById(id);
  if (el) el.style.display = 'none';
}

function showError(msg, showRegisterCta) {
  var el = document.getElementById('auth-error');
  if (!el) return;
  el.innerHTML = '';

  var textSpan = document.createElement('div');
  textSpan.textContent = msg;
  el.appendChild(textSpan);

  if (showRegisterCta) {
    var ctaWrap = document.createElement('div');
    ctaWrap.style.marginTop = '0.65rem';
    ctaWrap.style.display = 'flex';
    ctaWrap.style.gap = '0.5rem';

    var ctaBtn = document.createElement('a');
    var enteredMobile = mobileInput ? mobileInput.value : '';
    ctaBtn.href = 'register.html?role=' + (role === 'admin' ? 'customer' : role) + '&mobile=' + encodeURIComponent(enteredMobile);
    ctaBtn.textContent = 'Register on Platform First →';
    ctaBtn.style.display = 'inline-block';
    ctaBtn.style.padding = '0.45rem 0.85rem';
    ctaBtn.style.fontSize = '0.75rem';
    ctaBtn.style.fontWeight = '700';
    ctaBtn.style.borderRadius = '0.5rem';
    ctaBtn.style.background = 'var(--brand, #2563eb)';
    ctaBtn.style.color = '#fff';
    ctaBtn.style.textDecoration = 'none';

    ctaWrap.appendChild(ctaBtn);
    el.appendChild(ctaWrap);
  }

  el.style.display = 'block';
}

function clearError() {
  var el = document.getElementById('auth-error');
  if (!el) return;
  el.innerHTML = '';
  el.style.display = 'none';
}

// ---- Core Login Execution Function ----
async function performLogin(loginRole, mobile, password) {
  var submitBtn = document.getElementById('submit-btn');
  if (submitBtn) {
    submitBtn.textContent = 'Authenticating & Verifying...';
    submitBtn.disabled = true;
  }

  try {
    var session = await loginUser(loginRole, mobile, password);

    // Redirect to proper destination based on session role
    var targetRole = session.role || loginRole;
    if (targetRole === 'customer') {
      window.location.href = 'customer.html';
    } else if (targetRole === 'worker') {
      window.location.href = 'worker.html';
    } else if (targetRole === 'admin') {
      window.location.href = 'admin.html';
    } else {
      window.location.href = 'customer.html';
    }
  } catch (err) {
    var isNotRegistered = (err.code === 'auth/not-registered' || (err.message && err.message.toLowerCase().indexOf('register') !== -1));

    if (err.code === 'auth/wrong-password') {
      showError('Incorrect password. Please verify and try again.');
    } else if (isNotRegistered) {
      showError(err.message || 'Account not registered. Please register first on the platform.', true);
    } else if (err.message) {
      showError(err.message);
    } else {
      showError('Login failed. Please check your credentials and try again.');
    }

    if (submitBtn) {
      submitBtn.textContent = roleConfigs[loginRole].btnText;
      submitBtn.disabled = false;
    }
  }
}

// ---- 1-Click Instant Demo Login ----
window.quickLogin = async function(targetRole) {
  if (!targetRole) targetRole = role;
  var cfg = roleConfigs[targetRole];
  var demo = cfg.demo;

  // Fill form inputs
  if (mobileInput) mobileInput.value = demo.mobile;
  if (pwInput) pwInput.value = demo.pw;

  // Set role
  switchRole(targetRole);

  // Directly log in
  await performLogin(targetRole, demo.mobile, demo.pw);
};

// ---- Form Submission Event ----
document.getElementById('login-form').addEventListener('submit', async function (e) {
  e.preventDefault();
  if (isSubmitting) return;

  var mobileVal = mobileInput ? mobileInput.value.trim() : '';
  var passwordVal = pwInput ? pwInput.value.trim() : '';

  clearError();
  hideError('mobile-error');
  hideError('pw-error');

  // Enforce required fields
  var hasError = false;

  if (!mobileVal || mobileVal.length !== 10) {
    showFieldError('mobile-error', 'Please enter your 10-digit registered mobile number.');
    hasError = true;
  }

  if (!passwordVal || passwordVal.length < 6) {
    showFieldError('pw-error', 'Please enter your password (minimum 6 characters).');
    hasError = true;
  }

  if (hasError) return;

  isSubmitting = true;
  await performLogin(role, mobileVal, passwordVal);
  isSubmitting = false;
});
