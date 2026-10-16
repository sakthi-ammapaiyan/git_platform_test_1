/* =========================================================
   Registration Page Logic — TaskStream
   Ensures customers and workers register on the platform first,
   then directs them to the Login page.
   Requires: firebase-config.js, session.js loaded first
   ========================================================= */

var workerSkills = [
  'Plumber', 'Electrician', 'Carpenter', 'Painter', 'Cleaner',
  'Caregiver', 'Driver', 'Technician', 'Gardener'
];

var params = new URLSearchParams(window.location.search);
var regRole = params.get('role') || 'customer';
if (['customer', 'worker'].indexOf(regRole) === -1) regRole = 'customer';

var selectedSkill = 'Plumber';
var isSubmitting = false;
var uploadedDocName = '';

// Check if redirected because user attempted to open login without registering
if (params.get('must_register') === 'true') {
  var alertEl = document.getElementById('must-register-alert');
  if (alertEl) alertEl.style.display = 'block';
}

if (params.get('mobile')) {
  var mobilePrefill = params.get('mobile').replace(/\D/g, '').slice(0, 10);
  var regMobInput = document.getElementById('reg-mobile');
  if (regMobInput) regMobInput.value = mobilePrefill;
}

// Verification Modal handlers for "Already Registered" check
window.handleAlreadyRegisteredClick = function (e) {
  if (e) e.preventDefault();
  var hasRegistered = (typeof hasUserRegistered === 'function') ? hasUserRegistered() : (localStorage.getItem('taskstream_has_registered') === 'true');
  if (hasRegistered) {
    window.location.href = 'login.html?role=' + regRole;
  } else {
    var modal = document.getElementById('verify-account-modal');
    if (modal) {
      modal.style.display = 'flex';
      var err = document.getElementById('verify-modal-error');
      if (err) err.style.display = 'none';
      var input = document.getElementById('verify-mobile-input');
      if (input) {
        input.value = '';
        input.focus();
      }
    }
  }
};

window.closeVerifyModal = function () {
  var modal = document.getElementById('verify-account-modal');
  if (modal) modal.style.display = 'none';
};

window.submitVerifyMobile = function () {
  var input = document.getElementById('verify-mobile-input');
  var mobile = input ? input.value.trim().replace(/\D/g, '') : '';
  var errEl = document.getElementById('verify-modal-error');

  if (!mobile || mobile.length !== 10) {
    if (errEl) {
      errEl.textContent = 'Please enter your 10-digit registered mobile number.';
      errEl.style.display = 'block';
    }
    return;
  }

  var registered = (typeof isMobileRegistered === 'function') ? isMobileRegistered(mobile) : false;
  if (registered) {
    if (typeof markUserRegistered === 'function') {
      markUserRegistered(mobile);
    } else {
      localStorage.setItem('taskstream_has_registered', 'true');
      localStorage.setItem('taskstream_last_registered_mobile', mobile);
    }
    window.location.href = 'login.html?role=' + regRole + '&registered=true&mobile=' + encodeURIComponent(mobile);
  } else {
    if (errEl) {
      errEl.textContent = '❌ Account with +91 ' + mobile + ' is NOT registered. You must register first!';
      errEl.style.display = 'block';
    }
  }
};

// Switch role (Customer vs Worker)
window.switchRegRole = function (targetRole) {
  if (['customer', 'worker'].indexOf(targetRole) === -1) return;
  regRole = targetRole;

  var custTab = document.getElementById('tab-reg-customer');
  var workerTab = document.getElementById('tab-reg-worker');
  var workerSec = document.getElementById('worker-section');
  var titleEl = document.getElementById('register-title');
  var subEl = document.getElementById('register-sub');
  var submitBtn = document.getElementById('reg-submit-btn');
  var loginLinkBottom = document.getElementById('login-link-bottom');
  var gotoLoginTop = document.getElementById('goto-login-top');

  if (targetRole === 'customer') {
    if (custTab) {
      custTab.className = 'role-tab-btn active';
    }
    if (workerTab) {
      workerTab.className = 'role-tab-btn';
    }
    if (workerSec) workerSec.style.display = 'none';
    if (titleEl) titleEl.textContent = 'Create Customer Account';
    if (subEl) subEl.textContent = 'Register to book trusted local repair & home services.';
    if (submitBtn) {
      submitBtn.textContent = 'Register as Customer →';
      submitBtn.style.background = 'var(--brand, #2563eb)';
    }
  } else {
    if (workerTab) {
      workerTab.className = 'role-tab-btn active worker-active';
    }
    if (custTab) {
      custTab.className = 'role-tab-btn';
    }
    if (workerSec) workerSec.style.display = 'block';
    if (titleEl) titleEl.textContent = 'Register as Service Worker';
    if (subEl) subEl.textContent = 'Join TaskStream to receive customer job requests.';
    if (submitBtn) {
      submitBtn.textContent = 'Register as Service Worker →';
      submitBtn.style.background = 'var(--emerald-600, #059669)';
    }
  }

  if (loginLinkBottom) loginLinkBottom.href = 'login.html?role=' + targetRole;
  if (gotoLoginTop) gotoLoginTop.href = 'login.html?role=' + targetRole;

  clearError();
};

// Initialize role UI
switchRegRole(regRole);

// Worker skills chips setup
var container = document.getElementById('skills-container');
if (container) {
  workerSkills.forEach(function (skill) {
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

      selectedSkill = skill;
      btn.style.background = 'var(--emerald-600, #059669)';
      btn.style.color = '#fff';
      btn.textContent = '✓ ' + skill;
      hideError('skills-error');
    });

    container.appendChild(btn);
  });
}

// Mobile Number numeric restriction
var mobileInput = document.getElementById('reg-mobile');
if (mobileInput) {
  mobileInput.addEventListener('input', function () {
    this.value = this.value.replace(/\D/g, '').slice(0, 10);
    hideError('mobile-error');
  });
}

// AI Document scan simulation for Worker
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
      if (verificationBadgeEl) {
        verificationBadgeEl.style.display = 'block';
        verificationBadgeEl.style.background = '#ecfdf5';
        verificationBadgeEl.style.color = '#047857';
        verificationBadgeEl.style.border = '1px solid #a7f3d0';
        verificationBadgeEl.innerHTML = '🟢 <strong>AI Verified: TRUE</strong><br><span style="font-weight: normal; font-size: 0.7rem;">Document "' + file.name + '" verified for ' + selectedSkill + '.</span>';
      }
    }, 800);
  });
}

// Error helpers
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

// ---- Duplicate Mobile Modal Handlers ----
var registeredDuplicateMobile = '';

function showDuplicatePhoneModal(mobile) {
  registeredDuplicateMobile = mobile;
  var modal = document.getElementById('duplicate-phone-modal');
  var msg = document.getElementById('duplicate-phone-message');
  if (msg) {
    msg.textContent = 'This mobile number is already registered. Please log in with your existing account.';
  }
  if (modal) modal.style.display = 'flex';
}

window.closeDuplicatePhoneModal = function () {
  var modal = document.getElementById('duplicate-phone-modal');
  if (modal) modal.style.display = 'none';
};

window.redirectToLoginWithRegisteredMobile = function () {
  var modal = document.getElementById('duplicate-phone-modal');
  if (modal) modal.style.display = 'none';
  var targetMobile = registeredDuplicateMobile || (document.getElementById('reg-mobile') ? document.getElementById('reg-mobile').value.trim() : '');
  window.location.href = 'login.html?role=' + encodeURIComponent(regRole || 'customer') + '&registered=true&mobile=' + encodeURIComponent(targetMobile);
};

// Inline Mobile OTP Verification State
var isInlineMobileVerified = false;
var inlineOtpTimer = null;
var currentInlineOtp = '123456';

window.handleSendInlineOtp = async function () {
  clearError();
  hideError('mobile-error');
  var errEl = document.getElementById('inline-otp-error');
  if (errEl) errEl.style.display = 'none';

  var mobileVal = document.getElementById('reg-mobile').value.trim();
  if (!mobileVal || mobileVal.length !== 10) {
    showFieldError('mobile-error', 'Please enter your 10-digit mobile number before sending OTP.');
    return;
  }

  var sendBtn = document.getElementById('reg-send-otp-btn');
  if (sendBtn) {
    sendBtn.disabled = true;
    sendBtn.textContent = 'Sending...';
  }

  // 1. Check for duplicate mobile number across ALL roles
  try {
    if (typeof checkMobileRegistered === 'function') {
      var check = await checkMobileRegistered(mobileVal);
      if (check.exists) {
        if (sendBtn) {
          sendBtn.disabled = false;
          sendBtn.textContent = 'Send OTP';
        }
        showDuplicatePhoneModal(mobileVal);
        return;
      }
    }
  } catch (chkErr) {
    console.warn('Duplicate check warning:', chkErr);
  }

  try {
    var res = await sendOtp(mobileVal, 'register');
    currentInlineOtp = res.otp || '123456';

    var simEl = document.getElementById('inline-simulated-otp');
    if (simEl) simEl.textContent = currentInlineOtp;

    var phoneEl = document.getElementById('inline-target-phone');
    if (phoneEl) phoneEl.textContent = mobileVal;

    var box = document.getElementById('inline-otp-box');
    if (box) box.style.display = 'block';

    var input = document.getElementById('inline-otp-input');
    if (input) {
      input.value = '';
      setTimeout(function () { input.focus(); }, 100);
    }

    startInlineOtpTimer(30);

    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = 'Resend';
    }
  } catch (err) {
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send OTP';
    }
    if (err.code === 'auth/already-registered' || (err.message && err.message.indexOf('already registered') !== -1)) {
      showDuplicatePhoneModal(mobileVal);
    } else {
      showError(err.message || 'Failed to send OTP.');
    }
  }
};

window.autofillInlineOtp = function () {
  var input = document.getElementById('inline-otp-input');
  if (input) {
    input.value = currentInlineOtp;
    input.focus();
  }
};

window.handleVerifyInlineOtp = async function () {
  var mobileVal = document.getElementById('reg-mobile').value.trim();
  var input = document.getElementById('inline-otp-input');
  var otpVal = input ? input.value.trim() : '';
  var errEl = document.getElementById('inline-otp-error');
  var verifyBtn = document.getElementById('inline-verify-btn');

  if (errEl) errEl.style.display = 'none';

  if (!otpVal || otpVal.length !== 6) {
    if (errEl) {
      errEl.textContent = 'Please enter the 6-digit OTP code.';
      errEl.style.display = 'block';
    }
    return;
  }

  if (verifyBtn) {
    verifyBtn.disabled = true;
    verifyBtn.textContent = 'Verifying...';
  }

  try {
    var ver = await verifyOtp(mobileVal, otpVal);
    if (!ver.success) {
      if (errEl) {
        errEl.textContent = ver.message || 'Invalid or expired OTP.';
        errEl.style.display = 'block';
      }
      if (verifyBtn) {
        verifyBtn.disabled = false;
        verifyBtn.textContent = 'Verify OTP';
      }
      return;
    }

    // Successfully verified!
    isInlineMobileVerified = true;
    var box = document.getElementById('inline-otp-box');
    if (box) box.style.display = 'none';

    var badge = document.getElementById('mobile-verified-badge');
    if (badge) badge.style.display = 'inline-block';

    var sendBtn = document.getElementById('reg-send-otp-btn');
    if (sendBtn) {
      sendBtn.textContent = '✓ Verified';
      sendBtn.disabled = true;
      sendBtn.style.background = '#059669';
    }

    var submitBtn = document.getElementById('reg-submit-btn');
    if (submitBtn) {
      submitBtn.textContent = 'Complete Registration & Go to Login →';
    }

  } catch (e) {
    if (verifyBtn) {
      verifyBtn.disabled = false;
      verifyBtn.textContent = 'Verify OTP';
    }
    if (errEl) {
      errEl.textContent = 'Verification error. Please try again.';
      errEl.style.display = 'block';
    }
  }
};

function startInlineOtpTimer(seconds) {
  if (inlineOtpTimer) clearInterval(inlineOtpTimer);
  var resendBtn = document.getElementById('inline-resend-btn');
  if (!resendBtn) return;

  var count = seconds;
  resendBtn.disabled = true;
  resendBtn.style.color = 'var(--slate-400)';
  resendBtn.style.cursor = 'not-allowed';
  resendBtn.textContent = 'Resend in ' + count + 's';

  inlineOtpTimer = setInterval(function () {
    count--;
    if (count > 0) {
      resendBtn.textContent = 'Resend in ' + count + 's';
    } else {
      clearInterval(inlineOtpTimer);
      resendBtn.disabled = false;
      resendBtn.style.color = 'var(--brand, #2563eb)';
      resendBtn.style.cursor = 'pointer';
      resendBtn.textContent = '🔄 Resend OTP';
    }
  }, 1000);
}

// Form Submission Event
document.getElementById('register-form').addEventListener('submit', async function (e) {
  e.preventDefault();
  if (isSubmitting) return;

  var nameVal = document.getElementById('reg-name').value.trim();
  var mobileVal = document.getElementById('reg-mobile').value.trim();
  var pwVal = document.getElementById('reg-pw').value;
  var confirmPwInput = document.getElementById('reg-confirm-pw');
  var confirmPwVal = confirmPwInput ? confirmPwInput.value : '';

  clearError();
  hideError('name-error');
  hideError('mobile-error');
  hideError('pw-error');
  hideError('confirm-pw-error');
  hideError('skills-error');

  var hasError = false;

  if (!mobileVal || mobileVal.length !== 10) {
    showFieldError('mobile-error', 'Please enter a valid 10-digit mobile number.');
    hasError = true;
  }

  // Enforce Mobile OTP Verification first!
  if (!isInlineMobileVerified) {
    showError('⚠️ Please verify your mobile number with OTP first. Tap "Send OTP" to continue.');
    handleSendInlineOtp();
    return;
  }

  if (!nameVal || nameVal.length < 2) {
    showFieldError('name-error', 'Please enter your full name (minimum 2 letters).');
    hasError = true;
  }

  if (!pwVal || pwVal.length < 6) {
    showFieldError('pw-error', 'Password must be at least 6 characters long.');
    hasError = true;
  }

  if (confirmPwInput && pwVal !== confirmPwVal) {
    showFieldError('confirm-pw-error', 'Passwords do not match.');
    hasError = true;
  }

  if (regRole === 'worker' && !selectedSkill) {
    showFieldError('skills-error', 'Please select your primary trade service.');
    hasError = true;
  }

  if (hasError) return;

  isSubmitting = true;
  var submitBtn = document.getElementById('reg-submit-btn');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Completing Registration & Opening Login...';

  try {
    var skillsToSave = (regRole === 'worker') ? [selectedSkill] : [];
    await registerUser(regRole, nameVal, mobileVal, pwVal, skillsToSave);

    // Hide form & show success banner
    document.getElementById('register-form').style.display = 'none';
    var successEl = document.getElementById('auth-success');
    var successLoginBtn = document.getElementById('success-login-btn');
    var targetLoginUrl = 'login.html?role=' + regRole + '&registered=true&mobile=' + encodeURIComponent(mobileVal);

    if (successLoginBtn) successLoginBtn.href = targetLoginUrl;
    if (successEl) successEl.style.display = 'block';

    // Direct redirection to Login Page
    setTimeout(function () {
      window.location.href = targetLoginUrl;
    }, 1200);

  } catch (err) {
    isSubmitting = false;
    submitBtn.disabled = false;
    submitBtn.textContent = 'Complete Registration & Go to Login →';
    if (err.code === 'auth/already-registered' || (err.message && err.message.indexOf('already registered') !== -1)) {
      showDuplicatePhoneModal(mobileVal);
    } else {
      showError(err.message || 'Registration failed. Please try again.');
    }
  }
});
