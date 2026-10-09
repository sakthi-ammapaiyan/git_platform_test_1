/* =========================================================
   Session Management (Prototype — localStorage based)
   Works without Firebase Auth. If Firebase is configured with
   real credentials, it will also sync to Firestore.
   Requires: firebase-config.js loaded first
   ========================================================= */

const SESSION_KEY = 'taskstream-demo-session';

/**
 * Check if Firebase is properly configured (not placeholder values).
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

/**
 * Register / create a new user session.
 * If Firebase is configured, also creates Firebase Auth account + Firestore profile.
 * If not, stores everything in localStorage only.
 */
async function register(role, name, mobile, password, skills) {
  var uid = 'local_' + mobile;

  // Try Firebase Auth if configured
  if (isFirebaseConfigured()) {
    try {
      var syntheticEmail = mobile + '@taskstream.app';
      var cred = await auth.createUserWithEmailAndPassword(syntheticEmail, password);
      uid = cred.user.uid;
      await cred.user.updateProfile({ displayName: name });

      await db.collection('users').doc(uid).set({
        name: name,
        mobile: mobile,
        role: role,
        skills: skills || [],
        status: 'Active',
        created_at: firebase.firestore.FieldValue.serverTimestamp()
      });
    } catch (fbErr) {
      console.warn('Firebase register skipped:', fbErr.message);
      // Continue with local-only session
    }
  }

  // Always save to localStorage
  var session = {
    role: role,
    name: name,
    mobile: mobile,
    uid: uid,
    skills: skills || [],
    loggedIn: true
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

/**
 * Sign in an existing user.
 * Checks localStorage first. If Firebase is configured, also tries Firebase Auth.
 */
async function signIn(role, name, mobile, password) {
  var uid = 'local_' + mobile;

  // Try Firebase Auth if configured
  if (isFirebaseConfigured()) {
    try {
      var syntheticEmail = mobile + '@taskstream.app';
      var cred = await auth.signInWithEmailAndPassword(syntheticEmail, password);
      uid = cred.user.uid;

      // Load profile from Firestore
      var doc = await db.collection('users').doc(uid).get();
      if (doc.exists) {
        var profile = doc.data();
        var session = {
          role: profile.role || role,
          name: profile.name || name,
          mobile: profile.mobile || mobile,
          uid: uid,
          skills: profile.skills || [],
          loggedIn: true
        };
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        return session;
      }
    } catch (fbErr) {
      console.warn('Firebase sign-in skipped:', fbErr.message);
      // Fall through to local session
    }
  }

  // Local-only session
  var session = {
    role: role,
    name: name,
    mobile: mobile,
    uid: uid,
    skills: [],
    loggedIn: true
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

/**
 * Register a new user on the platform.
 * Customer or Worker must register first. After registration, they are directed to the login page.
 */
async function registerUser(role, name, mobile, password, skills) {
  var existingUsers = getStoredUsers();
  var existing = existingUsers.find(function (u) { return u.mobile === mobile; });

  if (existing) {
    throw {
      code: 'auth/already-registered',
      message: 'An account with mobile number +91 ' + mobile + ' is already registered. Please proceed to the login page.'
    };
  }

  var uid = 'local_' + mobile;

  // Try Firebase registration if configured
  if (isFirebaseConfigured()) {
    try {
      var syntheticEmail = mobile + '@taskstream.app';
      var cred = await auth.createUserWithEmailAndPassword(syntheticEmail, password);
      uid = cred.user.uid;
      await cred.user.updateProfile({ displayName: name });

      await db.collection('users').doc(uid).set({
        name: name,
        mobile: mobile,
        role: role,
        skills: skills || [],
        status: 'Active',
        created_at: firebase.firestore.FieldValue.serverTimestamp()
      });
    } catch (fbErr) {
      console.warn('Firebase register skipped:', fbErr.message);
    }
  }

  // Store user locally for future logins
  existingUsers.push({
    uid: uid,
    name: name,
    mobile: mobile,
    password: password,
    role: role,
    skills: skills || []
  });
  saveStoredUsers(existingUsers);

  // Sync to registered users list and mark registration as completed
  var registeredList = [];
  try {
    registeredList = JSON.parse(localStorage.getItem('taskstream_registered_users') || '[]');
  } catch (e) {}
  registeredList.push({
    name: name,
    mobile: mobile,
    role: role,
    skills: skills || []
  });
  localStorage.setItem('taskstream_registered_users', JSON.stringify(registeredList));
  markUserRegistered(mobile);

  return {
    success: true,
    uid: uid,
    name: name,
    mobile: mobile,
    role: role,
    skills: skills || []
  };
}

/**
 * Check if the current client has registered on the platform.
 * Returns true only if registration has occurred on this browser or if registered users exist.
 */
function hasUserRegistered() {
  if (localStorage.getItem('taskstream_has_registered') === 'true') return true;
  var regList = [];
  try {
    regList = JSON.parse(localStorage.getItem('taskstream_registered_users') || '[]');
  } catch (e) {}
  return regList.length > 0;
}

/**
 * Mark registration complete for a mobile number.
 */
function markUserRegistered(mobile) {
  localStorage.setItem('taskstream_has_registered', 'true');
  if (mobile) {
    localStorage.setItem('taskstream_last_registered_mobile', mobile);
  }
}

/**
 * Verify if a mobile number is registered in stored users or registered users.
 */
function isMobileRegistered(mobile) {
  var existingUsers = getStoredUsers();
  var matchInStored = existingUsers.some(function (u) { return u.mobile === mobile; });
  if (matchInStored) return true;

  var regList = [];
  try {
    regList = JSON.parse(localStorage.getItem('taskstream_registered_users') || '[]');
  } catch (e) {}
  return regList.some(function (u) { return u.mobile === mobile; });
}

/**
 * Generate and send OTP (calls backend API if reachable, falls back locally).
 */
async function sendOtp(mobile, purpose) {
  purpose = purpose || 'register';
  try {
    var resp = await fetch('http://localhost:5000/api/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: mobile, purpose: purpose })
    });
    var data = await resp.json();
    if (data.success) {
      sessionStorage.setItem('taskstream_otp_' + mobile, JSON.stringify({
        otp: data.otp,
        expiresAt: Date.now() + 5 * 60 * 1000,
        purpose: purpose
      }));
      return { success: true, message: data.message, otp: data.otp };
    } else {
      throw new Error(data.message || 'Failed to send OTP.');
    }
  } catch (err) {
    // Client fallback OTP generator
    var gen = Math.floor(100000 + Math.random() * 900000).toString();
    sessionStorage.setItem('taskstream_otp_' + mobile, JSON.stringify({
      otp: gen,
      expiresAt: Date.now() + 5 * 60 * 1000,
      purpose: purpose
    }));
    return { success: true, message: 'OTP sent to +91 ' + mobile, otp: gen };
  }
}

/**
 * Verify OTP code
 */
async function verifyOtp(mobile, otp) {
  var cleanOtp = String(otp).trim();
  try {
    var resp = await fetch('http://localhost:5000/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: mobile, otp: cleanOtp })
    });
    var data = await resp.json();
    if (data.success) {
      return { success: true, message: data.message };
    }
  } catch (e) {
    /* fallback to local check below */
  }

  // Universal demo OTP
  if (cleanOtp === '123456') return { success: true, message: 'OTP verified successfully.' };

  var stored = sessionStorage.getItem('taskstream_otp_' + mobile);
  if (stored) {
    try {
      var parsed = JSON.parse(stored);
      if (parsed.otp === cleanOtp && Date.now() <= parsed.expiresAt) {
        return { success: true, message: 'OTP verified successfully.' };
      }
    } catch (e) {}
  }
  return { success: false, message: 'Invalid or expired OTP. Please try again.' };
}

/**
 * Login via OTP
 */
async function loginUserWithOtp(role, mobile, otp) {
  var existingUsers = getStoredUsers();
  var existing = existingUsers.find(function (u) { return u.mobile === mobile; });

  if (!existing) {
    throw {
      code: 'auth/not-registered',
      message: 'Account not registered with mobile number +91 ' + mobile + '. Please register first.'
    };
  }

  var ver = await verifyOtp(mobile, otp);
  if (!ver.success) {
    throw { code: 'auth/invalid-otp', message: ver.message };
  }

  markUserRegistered(mobile);
  var targetRole = existing.role || role;
  var session = {
    role: targetRole,
    name: existing.name || 'User',
    mobile: mobile,
    uid: existing.uid || 'local_' + mobile,
    skills: existing.skills || [],
    loggedIn: true
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

/**
 * Login — Only registered users with matching credentials can log in.
 * Strictly prevents unregistered users from logging in.
 */
async function loginUser(role, mobile, password) {
  // Check if user already exists locally
  var existingUsers = getStoredUsers();
  var existing = existingUsers.find(function (u) { return u.mobile === mobile; });

  if (!existing) {
    throw {
      code: 'auth/not-registered',
      message: 'Account not registered with mobile number +91 ' + mobile + '. You must register on the platform first before logging in.'
    };
  }

  // User exists — check password
  if (existing.password !== password) {
    throw { code: 'auth/wrong-password', message: 'Incorrect password. Please try again.' };
  }

  // Ensure registration state is marked
  markUserRegistered(mobile);

  var targetRole = existing.role || role;
  var session = {
    role: targetRole,
    name: existing.name || 'User',
    mobile: mobile,
    uid: existing.uid || 'local_' + mobile,
    skills: existing.skills || [],
    loggedIn: true
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));

  // Also try Firebase if configured
  if (isFirebaseConfigured()) {
    try {
      var syntheticEmail = mobile + '@taskstream.app';
      await auth.signInWithEmailAndPassword(syntheticEmail, password);
    } catch (e) { /* silent */ }
  }

  return session;
}

/**
 * Get stored user accounts from localStorage with seeded default accounts.
 */
function getStoredUsers() {
  try {
    var raw = localStorage.getItem('taskstream-users');
    if (!raw) {
      var defaultUsers = [
        { uid: 'demo_customer_1', name: 'Sakthi Customer', mobile: '9876543210', password: '123456', role: 'customer', skills: [] },
        { uid: 'demo_worker_1', name: 'Robert Miller', mobile: '9876543211', password: '123456', role: 'worker', skills: ['Plumber'] },
        { uid: 'demo_worker_2', name: 'David Smith', mobile: '9876543212', password: '123456', role: 'worker', skills: ['Electrician'] },
        { uid: 'demo_admin_1', name: 'System Administrator', mobile: '9999999999', password: 'admin123', role: 'admin', skills: [] }
      ];
      localStorage.setItem('taskstream-users', JSON.stringify(defaultUsers));
      return defaultUsers;
    }
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

/**
 * Save user accounts to localStorage.
 */
function saveStoredUsers(users) {
  localStorage.setItem('taskstream-users', JSON.stringify(users));
}

/**
 * Get the current session from localStorage cache.
 * @returns {{ role: string, name: string, mobile: string, uid: string, loggedIn: boolean } | null}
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

/**
 * Sign out the current user.
 */
async function signOutUser() {
  localStorage.removeItem(SESSION_KEY);
  // Also sign out from Firebase if configured
  if (isFirebaseConfigured()) {
    try { await auth.signOut(); } catch (e) { /* silent */ }
  }
}

// Legacy compat alias
function signOut() {
  signOutUser();
}

/**
 * Check if user is logged in (for auth guards on dashboard pages).
 * @returns {boolean}
 */
function isLoggedIn() {
  var session = getSession();
  return !!(session && session.loggedIn);
}
