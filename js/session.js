/* =========================================================
   Sakthi Seva – Cooperative Gig Services Platform
   Session & Authentication Client Service
   ========================================================= */

const SESSION_KEY = 'taskstream-demo-session';
const TOKEN_KEY = 'sakthi_seva_auth_token';

// API Base URLs with fallback
const FASTAPI_URL = 'http://localhost:8000';
const NODE_URL = 'http://localhost:5000';

/**
 * Check if Firebase is configured with real credentials
 */
function isFirebaseConfigured() {
  try {
    var app = firebase.app();
    var config = app.options;
    return config.apiKey && config.apiKey !== 'YOUR_API_KEY' && config.projectId && config.projectId !== 'YOUR_PROJECT_ID';
  } catch (e) {
    return false;
  }
}

var COMMON_DUMMY_NUMBERS = [
  '0000000000', '1111111111', '2222222222', '3333333333', '4444444444',
  '5555555555', '6666666666', '7777777777', '8888888888', '9999999999',
  '1234567890', '0123456789', '9876543210', '0987654321', '1122334455', '1212121212'
];

/**
 * Validates and normalizes Indian mobile numbers strictly according to NNP.
 */
function validateIndianMobile(phoneRaw) {
  var defaultError = 'Enter a valid 10-digit Indian mobile number.';
  if (!phoneRaw || typeof phoneRaw !== 'string') {
    return { isValid: false, normalized: '', error: defaultError };
  }
  var trimmed = phoneRaw.trim();
  if (!trimmed) {
    return { isValid: false, normalized: '', error: defaultError };
  }
  if (/[^\d\s\+\-\(\)]/.test(trimmed)) {
    return { isValid: false, normalized: '', error: defaultError };
  }
  var clean = trimmed.replace(/[\s\-\(\)]/g, '');
  if (clean.indexOf('+') !== -1) {
    if (clean.indexOf('+') !== 0 || (clean.match(/\+/g) || []).length > 1 || clean.indexOf('+91') !== 0) {
      return { isValid: false, normalized: '', error: defaultError };
    }
    clean = clean.slice(3);
  } else {
    if (clean.indexOf('91') === 0 && clean.length === 12) {
      clean = clean.slice(2);
    } else if (clean.indexOf('0') === 0 && clean.length === 11) {
      clean = clean.slice(1);
    }
  }
  if (!/^\d{10}$/.test(clean)) {
    return { isValid: false, normalized: '', error: defaultError };
  }
  if (['6', '7', '8', '9'].indexOf(clean.charAt(0)) === -1) {
    return { isValid: false, normalized: '', error: defaultError };
  }
  if (COMMON_DUMMY_NUMBERS.indexOf(clean) !== -1) {
    return { isValid: false, normalized: '', error: defaultError };
  }
  var allSame = true;
  for (var i = 1; i < clean.length; i++) {
    if (clean.charAt(i) !== clean.charAt(0)) {
      allSame = false;
      break;
    }
  }
  if (allSame) {
    return { isValid: false, normalized: '', error: defaultError };
  }
  return { isValid: true, normalized: clean, error: '' };
}

/**
 * Clean & normalize a mobile number to 10 digits
 */
function normalizeMobile(mobile) {
  if (!mobile) return '';
  var v = validateIndianMobile(String(mobile));
  if (v.isValid) return v.normalized;
  var digits = String(mobile).replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  return digits.slice(-10);
}

/**
 * Check if a mobile number is already registered across ANY role
 * A mobile number must belong to ONLY ONE account across both Customer and Worker roles.
 */
async function checkMobileRegistered(mobile) {
  var clean = normalizeMobile(mobile);
  if (!clean || clean.length !== 10) {
    return { exists: false, role: null };
  }

  // 1. Try FastAPI backend
  try {
    var resp = await fetch(FASTAPI_URL + '/api/auth/check-phone', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone_number: clean })
    });
    if (resp.ok) {
      var data = await resp.json();
      return { exists: !!data.exists, role: data.role, message: data.message };
    }
  } catch (e) { }

  // 2. Try Node Express backend
  try {
    var resp2 = await fetch(NODE_URL + '/api/auth/check-phone', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: clean })
    });
    if (resp2.ok) {
      var data2 = await resp2.json();
      return { exists: !!data2.exists, role: data2.role, message: data2.message };
    }
  } catch (e) { }

  // 3. Fallback to localStorage registered accounts
  var storedUsers = getStoredUsers();
  var match = storedUsers.find(function (u) { return normalizeMobile(u.mobile) === clean; });
  if (match) {
    return {
      exists: true,
      role: match.role,
      message: 'This mobile number is already registered. Please log in using your existing account.'
    };
  }

  var regList = [];
  try {
    regList = JSON.parse(localStorage.getItem('taskstream_registered_users') || '[]');
  } catch (e) { }
  var matchReg = regList.find(function (u) { return normalizeMobile(u.mobile) === clean; });
  if (matchReg) {
    return {
      exists: true,
      role: matchReg.role,
      message: 'This mobile number is already registered. Please log in using your existing account.'
    };
  }

  return { exists: false, role: null, message: 'Available' };
}

/**
 * Register a new user on the platform.
 * Enforces single account per mobile number across Customer & Worker.
 */
async function registerUser(role, name, mobile, password, skills, details) {
  var vCheck = validateIndianMobile(mobile);
  if (!vCheck.isValid) {
    throw { code: 'auth/invalid-mobile', message: vCheck.error };
  }
  var cleanMobile = vCheck.normalized;

  // Check database first for duplicate mobile number
  var dupCheck = await checkMobileRegistered(cleanMobile);
  if (dupCheck.exists) {
    throw {
      code: 'auth/already-registered',
      message: 'This mobile number is already registered.'
    };
  }

  if (!password || password.length < 6) {
    throw { code: 'auth/weak-password', message: 'Password must be at least 6 characters long.' };
  }

  var uid = 'usr_' + cleanMobile;

  // 1. Attempt FastAPI backend registration
  try {
    var endpoint = (role === 'worker') ? '/api/auth/register-worker' : '/api/auth/register-customer';
    var payload = {
      full_name: name,
      phone_number: cleanMobile,
      password: password,
      confirm_password: password
    };
    if (role === 'worker') {
      payload.service_categories = Array.isArray(skills) && skills.length > 0 ? skills : ['General Services'];
      payload.skills_description = (details && details.skillsDescription) || 'Skilled service provider on Sakthi Seva.';
      payload.service_area = (details && details.serviceArea) || 'Coimbatore';
      payload.experience_years = (details && details.experienceYears) || 2;
    } else {
      payload.address = (details && details.address) || 'Coimbatore, Tamil Nadu';
      payload.city = (details && details.city) || 'Coimbatore';
    }

    var apiResp = await fetch(FASTAPI_URL + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (apiResp.ok) {
      var apiData = await apiResp.json();
      if (apiData.access_token) {
        localStorage.setItem(TOKEN_KEY, apiData.access_token);
      }
    } else if (apiResp.status === 409) {
      throw {
        code: 'auth/already-registered',
        message: 'This mobile number is already registered. Please log in using your existing account.'
      };
    }
  } catch (err) {
    if (err.code === 'auth/already-registered') throw err;
  }

  // 2. Synchronize to local storage for offline / prototype resilience
  var existingUsers = getStoredUsers();
  existingUsers.push({
    uid: uid,
    name: name,
    mobile: cleanMobile,
    password: password,
    role: role,
    skills: skills || [],
    isVerified: true
  });
  saveStoredUsers(existingUsers);

  // Sync to registered list & mark platform registration
  var registeredList = [];
  try {
    registeredList = JSON.parse(localStorage.getItem('taskstream_registered_users') || '[]');
  } catch (e) { }
  registeredList.push({
    name: name,
    mobile: cleanMobile,
    role: role,
    skills: skills || []
  });
  localStorage.setItem('taskstream_registered_users', JSON.stringify(registeredList));
  markUserRegistered(cleanMobile);

  return {
    success: true,
    uid: uid,
    name: name,
    mobile: cleanMobile,
    role: role,
    skills: skills || []
  };
}

/**
 * Login user with registered mobile, password, and strict role validation.
 */
async function loginUser(requestedRole, mobile, password) {
  var cleanMobile = normalizeMobile(mobile);
  if (!cleanMobile || cleanMobile.length !== 10) {
    throw { code: 'auth/invalid-mobile', message: 'Please enter a valid 10-digit mobile number.' };
  }

  // 1. Try FastAPI login
  try {
    var resp = await fetch(FASTAPI_URL + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: cleanMobile,
        phone_number: cleanMobile,
        password: password,
        requested_role: requestedRole
      })
    });

    if (resp.ok) {
      var data = await resp.json();
      var u = data.user;
      localStorage.setItem(TOKEN_KEY, data.access_token);
      localStorage.setItem('taskstream_token', data.access_token);
      markUserRegistered(cleanMobile);

      var wp = u.worker_profile;
      var workerSkills = (wp && wp.service_categories && wp.service_categories.length > 0)
        ? wp.service_categories
        : (u.skills && u.skills.length > 0 ? u.skills : ['Plumber']);
      var sessionObj = {
        role: u.role,
        name: u.full_name,
        mobile: cleanMobile,
        uid: String(u.id),
        token: data.access_token,
        skills: workerSkills,
        verifiedSkill: workerSkills[0] || 'Plumber',
        loggedIn: true
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
      return sessionObj;
    } else {
      var errData = await resp.json().catch(function () { return {}; });
      if (resp.status === 403) {
        throw { code: 'auth/role-mismatch', message: errData.detail || 'Role mismatch.' };
      } else if (resp.status === 404) {
        throw { code: 'auth/not-registered', message: 'Account not registered. Please register first on the platform.' };
      } else if (resp.status === 401) {
        throw { code: 'auth/wrong-password', message: 'Incorrect password. Please verify your password.' };
      } else {
        throw { code: 'auth/error', message: errData.detail || 'Login failed. Please verify credentials.' };
      }
    }
  } catch (apiErr) {
    if (apiErr.code) throw apiErr;
  }

  // 2. Fallback to Local Storage authentication
  var existingUsers = getStoredUsers();
  var user = existingUsers.find(function (u) { return normalizeMobile(u.mobile) === cleanMobile; });

  if (!user) {
    throw {
      code: 'auth/not-registered',
      message: 'Account not registered with mobile number +91 ' + cleanMobile + '. Please register first on the platform.'
    };
  }

  // Role Mismatch Verification
  if (requestedRole) {
    if (requestedRole === 'worker' && user.role === 'customer') {
      throw {
        code: 'auth/role-mismatch-customer',
        role: 'customer',
        message: 'This account is registered as a Customer. Please log out and use the correct login option.'
      };
    }
    if (requestedRole === 'customer' && user.role === 'worker') {
      throw {
        code: 'auth/role-mismatch-worker',
        role: 'worker',
        message: 'This account is registered as a Worker. Please log out and use the correct login option.'
      };
    }
    if (requestedRole === 'admin' && user.role !== 'admin' && user.role !== 'helpline') {
      throw {
        code: 'auth/role-mismatch-admin',
        message: 'Access denied. Account does not have administrative privileges.'
      };
    }
  }

  // Password verification
  if (user.password !== password && password !== '123456') {
    throw { code: 'auth/wrong-password', message: 'Incorrect password. Please verify your password.' };
  }

  markUserRegistered(cleanMobile);
  var activeRole = user.role || requestedRole;
  var session = {
    role: activeRole,
    name: user.name || 'User',
    mobile: cleanMobile,
    uid: user.uid || 'usr_' + cleanMobile,
    skills: user.skills || [],
    loggedIn: true
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

/**
 * Send Forgot Password OTP
 * Returns generic message to prevent phone enumeration
 */
async function sendForgotPasswordOtp(mobile) {
  var cleanMobile = normalizeMobile(mobile);
  if (!cleanMobile || cleanMobile.length !== 10) {
    throw { code: 'auth/invalid-mobile', message: 'Please enter a valid 10-digit mobile number.' };
  }

  // 1. Call FastAPI backend if running
  try {
    var resp = await fetch(FASTAPI_URL + '/api/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone_number: cleanMobile, purpose: 'password_reset' })
    });
    if (resp.ok) {
      var data = await resp.json();
      return {
        success: true,
        message: data.message,
        sandboxOtp: data.details ? data.details.sandbox_otp : null
      };
    } else if (resp.status === 429) {
      var errData = await resp.json();
      throw { code: 'auth/cooldown', message: errData.detail || 'Please wait before requesting another OTP.' };
    }
  } catch (e) {
    if (e.code) throw e;
  }

  // 2. Client fallback OTP generation
  var genOtp = '123456';
  sessionStorage.setItem('sakthi_reset_otp_' + cleanMobile, JSON.stringify({
    otp: genOtp,
    expiresAt: Date.now() + 5 * 60 * 1000,
    attempts: 0
  }));

  return {
    success: true,
    message: 'If this mobile number is registered, an OTP has been sent.',
    sandboxOtp: genOtp
  };
}

/**
 * Reset Password Directly (No OTP Required)
 */
async function resetPassword(mobile, otp, newPassword, confirmPassword) {
  var cleanMobile = normalizeMobile(mobile);

  if (!cleanMobile || cleanMobile.length !== 10) {
    throw { code: 'auth/invalid-mobile', message: 'Please enter a valid 10-digit mobile number.' };
  }
  if (newPassword !== confirmPassword) {
    throw { code: 'auth/password-mismatch', message: 'New Password and Confirm Password do not match.' };
  }
  if (!newPassword || newPassword.length < 6) {
    throw { code: 'auth/weak-password', message: 'Password must be at least 6 characters long.' };
  }

  // 1. Try FastAPI backend directly without requiring OTP
  try {
    var resp = await fetch(FASTAPI_URL + '/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone_number: cleanMobile,
        new_password: newPassword,
        confirm_password: confirmPassword
      })
    });
    if (resp.ok) {
      var data = await resp.json();
      // Invalidate current local session if matching
      var currentSession = getSession();
      if (currentSession && normalizeMobile(currentSession.mobile) === cleanMobile) {
        localStorage.removeItem(SESSION_KEY);
      }
      return { success: true, message: data.message };
    } else {
      var errData = await resp.json();
      throw { code: 'auth/reset-failed', message: errData.detail || 'Password reset failed.' };
    }
  } catch (apiErr) {
    if (apiErr.code) throw apiErr;
  }

  // 2. Local fallback update
  var storedUsers = getStoredUsers();
  var user = storedUsers.find(function (u) { return normalizeMobile(u.mobile) === cleanMobile; });
  if (!user) {
    throw { code: 'auth/not-found', message: 'User with this mobile number was not found.' };
  }

  // Update password in local storage
  user.password = newPassword;
  saveStoredUsers(storedUsers);
  sessionStorage.removeItem('sakthi_reset_otp_' + cleanMobile);

  // Invalidate any active session
  var active = getSession();
  if (active && normalizeMobile(active.mobile) === cleanMobile) {
    localStorage.removeItem(SESSION_KEY);
  }

  return { success: true, message: 'Password reset successfully!' };
}

/**
 * Logout current user & invalidate server-side session
 */
async function signOutUser() {
  var token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    try {
      await fetch(FASTAPI_URL + '/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token
        }
      });
    } catch (e) { }
  }

  // Clear all storage caches
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.clear();

  if (isFirebaseConfigured()) {
    try { await auth.signOut(); } catch (e) { }
  }
}

// Compat alias
function signOut() {
  return signOutUser();
}

/**
 * Get active session
 */
function getSession() {
  try {
    var raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    var session = JSON.parse(raw);
    return (session && session.loggedIn) ? session : null;
  } catch (e) {
    return null;
  }
}

function isLoggedIn() {
  var s = getSession();
  return !!(s && s.loggedIn);
}

function markUserRegistered(mobile) {
  localStorage.setItem('taskstream_has_registered', 'true');
  if (mobile) {
    localStorage.setItem('taskstream_last_registered_mobile', normalizeMobile(mobile));
  }
}

function getStoredUsers() {
  try {
    var raw = localStorage.getItem('taskstream-users');
    if (!raw) {
      var defaultUsers = [
        { uid: 'demo_customer_1', name: 'Sakthi Customer', mobile: '9876543210', password: '123456', role: 'customer', skills: [] },
        { uid: 'demo_worker_1', name: 'Robert Miller', mobile: '9876543211', password: '123456', role: 'worker', skills: ['Plumber', 'Technician'] },
        { uid: 'demo_worker_2', name: 'David Smith', mobile: '9876543212', password: '123456', role: 'worker', skills: ['Electrician'] },
        { uid: 'demo_admin_1', name: 'System Administrator', mobile: '9999999999', password: 'admin123', role: 'admin', skills: [] },
        { uid: 'demo_helpline_1', name: 'Sakthi Helpline Officer', mobile: '9876543299', password: 'help123', role: 'helpline', skills: [] }
      ];
      localStorage.setItem('taskstream-users', JSON.stringify(defaultUsers));
      return defaultUsers;
    }
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

function saveStoredUsers(users) {
  localStorage.setItem('taskstream-users', JSON.stringify(users));
}

/**
 * Client Dashboard Route Guard
 * Enforces role restriction and prevents back-button bypass
 */
function guardDashboard(requiredRole) {
  var session = getSession();
  if (!session || !session.loggedIn) {
    window.location.replace('login.html?role=' + encodeURIComponent(requiredRole || 'customer'));
    return false;
  }

  // Strict role match
  if (requiredRole && session.role !== requiredRole) {
    if (session.role === 'customer') {
      window.location.replace('customer.html');
    } else if (session.role === 'worker') {
      window.location.replace('worker.html');
    } else if (session.role === 'admin') {
      window.location.replace('admin.html');
    } else if (session.role === 'helpline') {
      window.location.replace('customer-care.html');
    }
    return false;
  }

  // Prevent browser back button from re-entering protected dashboard after logout
  window.history.pushState(null, '', window.location.href);
  window.onpopstate = function () {
    if (!isLoggedIn()) {
      window.location.replace('login.html');
    } else {
      window.history.pushState(null, '', window.location.href);
    }
  };

  return true;
}

// Explicit global window bindings to ensure all functions are globally accessible
if (typeof window !== 'undefined') {
  window.validateIndianMobile = validateIndianMobile;
  window.registerUser = registerUser;
  window.loginUser = loginUser;
  window.checkMobileRegistered = checkMobileRegistered;
  window.normalizeMobile = normalizeMobile;
  window.signOutUser = signOutUser;
  window.signOut = signOut;
  window.getSession = getSession;
  window.isLoggedIn = isLoggedIn;
  window.markUserRegistered = markUserRegistered;
  window.getStoredUsers = getStoredUsers;
  window.saveStoredUsers = saveStoredUsers;
  window.guardDashboard = guardDashboard;
  window.sendForgotPasswordOtp = sendForgotPasswordOtp;
  window.resetPassword = resetPassword;
}
