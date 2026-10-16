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

// ---- Role Switch Confirmation State ----
var pendingRoleSwitch = null;

// ---- Switch Role function (Tabs) ----
window.switchRole = function(newRole, force) {
  if (['customer', 'worker', 'admin'].indexOf(newRole) === -1) return;

  // Strict Role Restriction: Check if another role session is currently active
  var session = (typeof getSession === 'function') ? getSession() : null;
  if (!force && session && session.loggedIn && session.role && session.role !== newRole) {
    if ((session.role === 'customer' && newRole === 'worker') || (session.role === 'worker' && newRole === 'customer')) {
      pendingRoleSwitch = newRole;
      var msgEl = document.getElementById('role-switch-message');
      var modalEl = document.getElementById('role-switch-modal');
      var fromRoleCapital = session.role.charAt(0).toUpperCase() + session.role.slice(1);
      var toRoleCapital = newRole.charAt(0).toUpperCase() + newRole.slice(1);
      if (msgEl) {
        msgEl.textContent = 'You are currently logged in as ' + fromRoleCapital + '. Please log out before logging in as ' + toRoleCapital + '.';
      }
      if (modalEl) modalEl.style.display = 'flex';
      return;
    }
  }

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

window.confirmRoleSwitchLogout = async function() {
  var targetRole = pendingRoleSwitch || 'worker';
  var modalEl = document.getElementById('role-switch-modal');
  if (modalEl) modalEl.style.display = 'none';

  if (typeof signOutUser === 'function') {
    await signOutUser();
  } else if (typeof signOut === 'function') {
    await signOut();
  }

  pendingRoleSwitch = null;
  switchRole(targetRole, true);
};

window.cancelRoleSwitch = function() {
  var modalEl = document.getElementById('role-switch-modal');
  if (modalEl) modalEl.style.display = 'none';
  pendingRoleSwitch = null;

  // Re-sync active tab with actual current role
  var session = (typeof getSession === 'function') ? getSession() : null;
  if (session && session.role) {
    switchRole(session.role, true);
  }
};

window.closeRoleMismatchModal = function() {
  var modal = document.getElementById('role-mismatch-modal');
  if (modal) modal.style.display = 'none';
};

// ---- Auto-redirect check ----
(function checkAutoRedirect() {
  if (typeof isLoggedIn === 'function' && isLoggedIn()) {
    var cached = getSession();
    if (cached && cached.role) {
      if (cached.role === role) {
        if (role === 'customer') window.location.href = 'customer.html';
        else if (role === 'worker') window.location.href = 'worker.html';
        else if (role === 'admin') window.location.href = 'admin.html';
      } else {
        // Cross-role session active: trigger confirmation popup
        switchRole(role, false);
      }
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
    var isRoleMismatch = (err.code === 'auth/role-mismatch' || err.code === 'auth/role-mismatch-customer' || err.code === 'auth/role-mismatch-worker' || (err.message && err.message.indexOf('registered as a') !== -1));

    if (isRoleMismatch) {
      var modal = document.getElementById('role-mismatch-modal');
      var msgEl = document.getElementById('role-mismatch-message');
      var mismatchText = err.message || (loginRole === 'worker' ? 'This account is registered as a Customer. Please log out and use the correct login option.' : 'This account is registered as a Worker. Please log out and use the correct login option.');
      if (msgEl) msgEl.textContent = mismatchText;
      if (modal) modal.style.display = 'flex';
      showError(mismatchText);
    } else if (err.code === 'auth/wrong-password') {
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

// ---- Login Method Management (Password vs OTP) ----
var currentLoginMethod = 'password';
var loginOtpTimer = null;
var currentLoginSimulatedOtp = '123456';

window.switchLoginMethod = function(method) {
  currentLoginMethod = method;
  var pwTab = document.getElementById('method-tab-pw');
  var otpTab = document.getElementById('method-tab-otp');
  var pwContainer = document.getElementById('password-field-container');
  var otpContainer = document.getElementById('otp-field-container');
  var submitBtn = document.getElementById('submit-btn');

  clearError();

  if (method === 'password') {
    if (pwTab) {
      pwTab.style.borderBottomColor = 'var(--brand, #2563eb)';
      pwTab.style.color = 'var(--brand, #2563eb)';
    }
    if (otpTab) {
      otpTab.style.borderBottomColor = 'transparent';
      otpTab.style.color = 'var(--slate-500)';
    }
    if (pwContainer) pwContainer.style.display = 'block';
    if (otpContainer) otpContainer.style.display = 'none';
    if (submitBtn) submitBtn.textContent = roleConfigs[role].btnText;
  } else {
    if (otpTab) {
      otpTab.style.borderBottomColor = 'var(--brand, #2563eb)';
      otpTab.style.color = 'var(--brand, #2563eb)';
    }
    if (pwTab) {
      pwTab.style.borderBottomColor = 'transparent';
      pwTab.style.color = 'var(--slate-500)';
    }
    if (pwContainer) pwContainer.style.display = 'none';
    if (otpContainer) otpContainer.style.display = 'block';
    if (submitBtn) submitBtn.textContent = 'Verify OTP & Log In →';
  }
};

window.sendLoginOtp = async function() {
  clearError();
  hideError('mobile-error');

  var mobileVal = mobileInput ? mobileInput.value.trim() : '';
  if (!mobileVal || mobileVal.length !== 10) {
    showFieldError('mobile-error', 'Please enter your 10-digit registered mobile number first.');
    return;
  }

  // Strict check: User must be registered!
  var isRegistered = (typeof isMobileRegistered === 'function') ? isMobileRegistered(mobileVal) : true;
  if (!isRegistered) {
    showError('❌ Account with mobile +91 ' + mobileVal + ' is NOT registered. First register, then only login!', true);
    return;
  }

  var sendBtn = document.getElementById('login-send-otp-btn');
  if (sendBtn) {
    sendBtn.disabled = true;
    sendBtn.textContent = 'Verifying & Sending OTP...';
  }

  try {
    var res = await sendOtp(mobileVal, 'login');
    currentLoginSimulatedOtp = res.otp || '123456';

    var simEl = document.getElementById('login-simulated-otp-code');
    if (simEl) simEl.textContent = currentLoginSimulatedOtp;

    var sendBox = document.getElementById('login-otp-send-box');
    var verifyBox = document.getElementById('login-otp-verify-box');
    if (sendBox) sendBox.style.display = 'none';
    if (verifyBox) verifyBox.style.display = 'block';

    var otpInput = document.getElementById('login-otp-input');
    if (otpInput) {
      otpInput.value = '';
      setTimeout(function() { otpInput.focus(); }, 100);
    }

    startLoginOtpCountdown(30);

  } catch (err) {
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = '📲 Send Login OTP →';
    }
    showError(err.message || 'Failed to send login OTP.');
  }
};

window.autofillLoginOtp = function() {
  var input = document.getElementById('login-otp-input');
  if (input) {
    input.value = currentLoginSimulatedOtp;
    input.focus();
  }
};

window.resetLoginOtp = function() {
  var sendBox = document.getElementById('login-otp-send-box');
  var verifyBox = document.getElementById('login-otp-verify-box');
  if (sendBox) sendBox.style.display = 'block';
  if (verifyBox) verifyBox.style.display = 'none';
  var sendBtn = document.getElementById('login-send-otp-btn');
  if (sendBtn) {
    sendBtn.disabled = false;
    sendBtn.textContent = '📲 Send Login OTP →';
  }
  if (loginOtpTimer) clearInterval(loginOtpTimer);
};

function startLoginOtpCountdown(seconds) {
  if (loginOtpTimer) clearInterval(loginOtpTimer);
  var resendBtn = document.getElementById('login-resend-otp-btn');
  if (!resendBtn) return;

  var count = seconds;
  resendBtn.disabled = true;
  resendBtn.style.color = 'var(--slate-400)';
  resendBtn.style.cursor = 'not-allowed';
  resendBtn.textContent = 'Resend in ' + count + 's';

  loginOtpTimer = setInterval(function () {
    count--;
    if (count > 0) {
      resendBtn.textContent = 'Resend in ' + count + 's';
    } else {
      clearInterval(loginOtpTimer);
      resendBtn.disabled = false;
      resendBtn.style.color = 'var(--brand, #2563eb)';
      resendBtn.style.cursor = 'pointer';
      resendBtn.textContent = '🔄 Resend OTP';
    }
  }, 1000);
}

// ---- Form Submission Event ----
document.getElementById('login-form').addEventListener('submit', async function (e) {
  e.preventDefault();
  if (isSubmitting) return;

  var mobileVal = mobileInput ? mobileInput.value.trim() : '';

  clearError();
  hideError('mobile-error');
  hideError('pw-error');

  if (!mobileVal || mobileVal.length !== 10) {
    showFieldError('mobile-error', 'Please enter your 10-digit registered mobile number.');
    return;
  }

  var submitBtn = document.getElementById('submit-btn');

  if (currentLoginMethod === 'otp') {
    var otpInput = document.getElementById('login-otp-input');
    var otpVal = otpInput ? otpInput.value.trim() : '';

    if (!otpVal || otpVal.length !== 6) {
      showError('Please enter the 6-digit OTP code sent to your phone.');
      return;
    }

    isSubmitting = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Verifying OTP & Logging in...';
    }

    try {
      var session = await loginUserWithOtp(role, mobileVal, otpVal);
      var targetRole = session.role || role;
      if (targetRole === 'customer') window.location.href = 'customer.html';
      else if (targetRole === 'worker') window.location.href = 'worker.html';
      else if (targetRole === 'admin') window.location.href = 'admin.html';
      else window.location.href = 'customer.html';
    } catch (err) {
      isSubmitting = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Verify OTP & Log In →';
      }
      showError(err.message || 'OTP verification failed.');
    }
    return;
  }

  // Password Method
  var passwordVal = pwInput ? pwInput.value.trim() : '';
  if (!passwordVal || passwordVal.length < 6) {
    showFieldError('pw-error', 'Please enter your password (minimum 6 characters).');
    return;
  }

  isSubmitting = true;
  await performLogin(role, mobileVal, passwordVal);
  isSubmitting = false;
});

// ---- Forgot Password Modal Handlers ----
var forgotOtpTimer = null;
var forgotTargetMobile = '';
var currentForgotSimulatedOtp = '123456';

window.openForgotPasswordModal = function() {
  var modal = document.getElementById('forgot-password-modal');
  if (modal) modal.style.display = 'flex';
  
  var err = document.getElementById('forgot-modal-error');
  if (err) err.style.display = 'none';
  
  var step1 = document.getElementById('forgot-step-1');
  var step2 = document.getElementById('forgot-step-2');
  if (step1) step1.style.display = 'block';
  if (step2) step2.style.display = 'none';
  
  var mobileIn = document.getElementById('forgot-mobile-input');
  var curVal = (mobileInput ? mobileInput.value.trim() : '');
  if (mobileIn) {
    mobileIn.value = curVal;
    setTimeout(function() { mobileIn.focus(); }, 100);
  }
};

window.closeForgotPasswordModal = function() {
  var modal = document.getElementById('forgot-password-modal');
  if (modal) modal.style.display = 'none';
  if (forgotOtpTimer) clearInterval(forgotOtpTimer);
};

window.backToForgotStep1 = function() {
  var step1 = document.getElementById('forgot-step-1');
  var step2 = document.getElementById('forgot-step-2');
  if (step1) step1.style.display = 'block';
  if (step2) step2.style.display = 'none';
  var err = document.getElementById('forgot-modal-error');
  if (err) err.style.display = 'none';
};

window.handleSendForgotOtp = async function() {
  var err = document.getElementById('forgot-modal-error');
  if (err) err.style.display = 'none';

  var mobileIn = document.getElementById('forgot-mobile-input');
  var mobile = mobileIn ? mobileIn.value.trim().replace(/\D/g, '') : '';

  if (!mobile || mobile.length !== 10) {
    if (err) {
      err.textContent = 'Please enter a valid 10-digit registered mobile number.';
      err.style.display = 'block';
    }
    return;
  }

  forgotTargetMobile = mobile;
  var sendBtn = document.getElementById('forgot-send-otp-btn');
  if (sendBtn) {
    sendBtn.disabled = true;
    sendBtn.textContent = 'Sending OTP...';
  }

  try {
    var res = await sendForgotPasswordOtp(mobile);
    currentForgotSimulatedOtp = res.sandboxOtp || '123456';

    var simEl = document.getElementById('forgot-simulated-otp-code');
    if (simEl) simEl.textContent = currentForgotSimulatedOtp;

    var span = document.getElementById('forgot-target-mobile-span');
    if (span) span.textContent = mobile;

    var step1 = document.getElementById('forgot-step-1');
    var step2 = document.getElementById('forgot-step-2');
    if (step1) step1.style.display = 'none';
    if (step2) step2.style.display = 'block';

    var otpInput = document.getElementById('forgot-otp-input');
    if (otpInput) {
      otpInput.value = '';
      setTimeout(function() { otpInput.focus(); }, 100);
    }

    startForgotOtpTimer(60);

    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send Verification OTP →';
    }
  } catch (e) {
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send Verification OTP →';
    }
    if (err) {
      err.textContent = e.message || 'Failed to send OTP.';
      err.style.display = 'block';
    }
  }
};

window.autofillForgotOtp = function() {
  var otpInput = document.getElementById('forgot-otp-input');
  if (otpInput) {
    otpInput.value = currentForgotSimulatedOtp;
    otpInput.focus();
  }
};

function startForgotOtpTimer(seconds) {
  if (forgotOtpTimer) clearInterval(forgotOtpTimer);
  var resendBtn = document.getElementById('forgot-resend-btn');
  if (!resendBtn) return;

  var count = seconds;
  resendBtn.disabled = true;
  resendBtn.style.color = 'var(--slate-400)';
  resendBtn.style.cursor = 'not-allowed';
  resendBtn.textContent = 'Resend in ' + count + 's';

  forgotOtpTimer = setInterval(function() {
    count--;
    if (count > 0) {
      resendBtn.textContent = 'Resend in ' + count + 's';
    } else {
      clearInterval(forgotOtpTimer);
      resendBtn.disabled = false;
      resendBtn.style.color = 'var(--brand, #2563eb)';
      resendBtn.style.cursor = 'pointer';
      resendBtn.textContent = '🔄 Resend OTP';
    }
  }, 1000);
}

window.handleResetPasswordSubmit = async function() {
  var err = document.getElementById('forgot-modal-error');
  var matchErr = document.getElementById('forgot-match-error');
  if (err) err.style.display = 'none';
  if (matchErr) matchErr.style.display = 'none';

  var otpVal = document.getElementById('forgot-otp-input').value.trim();
  var newPw = document.getElementById('forgot-new-password').value;
  var confirmPw = document.getElementById('forgot-confirm-password').value;

  if (!otpVal || otpVal.length !== 6) {
    if (err) {
      err.textContent = 'Please enter the 6-digit OTP sent to your phone.';
      err.style.display = 'block';
    }
    return;
  }

  if (!newPw || newPw.length < 6) {
    if (err) {
      err.textContent = 'Password must be at least 6 characters long.';
      err.style.display = 'block';
    }
    return;
  }

  if (newPw !== confirmPw) {
    if (matchErr) matchErr.style.display = 'block';
    return;
  }

  var submitBtn = document.getElementById('forgot-submit-btn');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Verifying OTP & Updating Password...';
  }

  try {
    var res = await resetPassword(forgotTargetMobile, otpVal, newPw, confirmPw);
    closeForgotPasswordModal();

    // Show success modal
    var successModal = document.getElementById('forgot-success-modal');
    if (successModal) successModal.style.display = 'flex';

    // Clear password inputs and set prefill
    if (pwInput) pwInput.value = '';
    if (mobileInput) mobileInput.value = forgotTargetMobile;

  } catch (e) {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Set New Password & Continue →';
    }
    if (err) {
      err.textContent = e.message || 'Password reset failed.';
      err.style.display = 'block';
    }
  }
};

window.closeForgotSuccessModal = function() {
  var successModal = document.getElementById('forgot-success-modal');
  if (successModal) successModal.style.display = 'none';
  switchLoginMethod('password');
  if (pwInput) {
    pwInput.focus();
  }
};

