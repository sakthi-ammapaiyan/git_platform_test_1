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
 * Login — tries sign-in first, auto-registers if needed.
 * This is the single entry point used by the login form.
 */
async function loginUser(role, name, mobile, password, skills) {
  // Check if user already exists locally
  var existingUsers = getStoredUsers();
  var existing = existingUsers.find(function (u) { return u.mobile === mobile; });

  if (existing) {
    // User exists — check password
    if (existing.password !== password) {
      throw { code: 'auth/wrong-password', message: 'Incorrect password.' };
    }
    // Update name if changed
    existing.name = name;
    saveStoredUsers(existingUsers);

    var session = {
      role: existing.role || role,
      name: name,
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
  } else {
    // New user — register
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
}

/**
 * Get stored user accounts from localStorage.
 */
function getStoredUsers() {
  try {
    var raw = localStorage.getItem('taskstream-users');
    return raw ? JSON.parse(raw) : [];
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
