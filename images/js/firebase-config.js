/* =========================================================
   TaskStream — Firebase Backend Configuration & Manager
   Supports hardcoded credentials OR runtime localStorage setup.
   ========================================================= */

(function (window) {
  'use strict';

  var CONFIG_KEY = 'taskstream_firebase_config';

  // Default initial configuration for Sakthi Seva Project
  var defaultConfig = {
    apiKey: "AIzaSy_demo_key",
    authDomain: "gig-service-51eaf.firebaseapp.com",
    projectId: "gig-service-51eaf",
    storageBucket: "gig-service-51eaf.appspot.com",
    messagingSenderId: "123456789012",
    appId: "1:123456789012:web:abc123def456"
  };

  /**
   * Retrieve active configuration (stored or default)
   */
  function getActiveConfig() {
    try {
      var stored = localStorage.getItem(CONFIG_KEY);
      if (stored) {
        var parsed = JSON.parse(stored);
        if (parsed && parsed.apiKey && parsed.projectId) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Error reading stored Firebase config:', e);
    }
    return defaultConfig;
  }

  var activeConfig = getActiveConfig();

  // Initialize Firebase App if Firebase SDK is loaded
  if (typeof firebase !== 'undefined') {
    try {
      if (!firebase.apps.length) {
        firebase.initializeApp(activeConfig);
      }
    } catch (err) {
      console.warn('Firebase init warning:', err.message);
    }
  }

  // Global Auth and Firestore references
  var auth = typeof firebase !== 'undefined' && firebase.auth ? firebase.auth() : null;
  var db = typeof firebase !== 'undefined' && firebase.firestore ? firebase.firestore() : null;

  /**
   * Check if valid non-placeholder Firebase credentials are in use.
   */
  function isFirebaseConfigured() {
    if (!activeConfig || !activeConfig.apiKey || !activeConfig.projectId) return false;
    if (activeConfig.apiKey === 'YOUR_API_KEY' || activeConfig.projectId === 'YOUR_PROJECT_ID') return false;
    return true;
  }

  /**
   * Save custom Firebase configuration to LocalStorage and reload
   */
  function saveFirebaseConfig(cfg) {
    if (!cfg || !cfg.apiKey || !cfg.projectId) {
      throw new Error('API Key and Project ID are required.');
    }
    var cleanCfg = {
      apiKey: (cfg.apiKey || '').trim(),
      authDomain: (cfg.authDomain || (cfg.projectId + '.firebaseapp.com')).trim(),
      projectId: (cfg.projectId || '').trim(),
      storageBucket: (cfg.storageBucket || (cfg.projectId + '.appspot.com')).trim(),
      messagingSenderId: (cfg.messagingSenderId || '1234567890').trim(),
      appId: (cfg.appId || '1:1234567890:web:abc123def456').trim()
    };
    localStorage.setItem(CONFIG_KEY, JSON.stringify(cleanCfg));
    window.location.reload();
  }

  /**
   * Reset Firebase configuration to defaults
   */
  function resetFirebaseConfig() {
    localStorage.removeItem(CONFIG_KEY);
    window.location.reload();
  }

  /**
   * Test current Firebase connectivity
   */
  async function testFirebaseConnection() {
    if (!isFirebaseConfigured() || !db) {
      return { success: false, message: 'Firebase is not configured yet with valid credentials.' };
    }
    try {
      var docRef = await db.collection('_healthcheck').doc('ping').get();
      return { success: true, message: 'Successfully connected to Firebase Firestore project: ' + activeConfig.projectId };
    } catch (e) {
      // Permission denied still confirms endpoint accessibility
      if (e.code === 'permission-denied' || e.message.indexOf('permission') !== -1) {
        return { success: true, message: 'Connected to Firebase project (' + activeConfig.projectId + '), Firestore permissions required.' };
      }
      return { success: false, message: 'Firebase Connection Error: ' + e.message };
    }
  }

  /**
   * Register FCM Device Token with FastAPI backend
   */
  async function registerFCMToken(deviceToken, deviceType) {
    try {
      var sess = typeof getSession === 'function' ? getSession() : null;
      var token = (sess && sess.token) ? sess.token : localStorage.getItem('token');
      if (!token || !deviceToken) return false;

      var res = await fetch('/api/notifications/device-token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token
        },
        body: JSON.stringify({
          device_token: deviceToken,
          device_type: deviceType || 'web'
        })
      });
      if (res.ok) {
        localStorage.setItem('fcm_device_token', deviceToken);
        return true;
      }
    } catch (e) {
      console.warn('FCM token registration failed:', e);
    }
    return false;
  }

  /**
   * Deactivate FCM Device Token on Logout
   */
  async function removeFCMToken() {
    try {
      var deviceToken = localStorage.getItem('fcm_device_token');
      var sess = typeof getSession === 'function' ? getSession() : null;
      var token = (sess && sess.token) ? sess.token : localStorage.getItem('token');
      if (!token || !deviceToken) return;

      await fetch('/api/notifications/device-token/remove', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token
        },
        body: JSON.stringify({ device_token: deviceToken })
      });
      localStorage.removeItem('fcm_device_token');
    } catch (e) {
      console.warn('FCM token removal failed:', e);
    }
  }

  /**
   * Upload file securely to Firebase Storage via backend API
   */
  async function uploadFileToBackendStorage(fileObj, fileType, category, isPrivate) {
    var sess = typeof getSession === 'function' ? getSession() : null;
    var token = (sess && sess.token) ? sess.token : localStorage.getItem('token');
    if (!token) throw new Error('Authentication required to upload documents.');

    var formData = new FormData();
    formData.append('file', fileObj);
    formData.append('file_type', fileType || 'profile_photo');
    formData.append('category', category || 'worker');
    formData.append('is_private', isPrivate !== false ? 'true' : 'false');

    var res = await fetch('/api/storage/upload', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + token
      },
      body: formData
    });
    if (!res.ok) {
      var errData = await res.json().catch(function() { return {}; });
      throw new Error(errData.detail || 'Upload failed');
    }
    return await res.json();
  }

  // Export globally
  window.firebaseConfig = activeConfig;
  window.auth = auth;
  window.db = db;
  window.isFirebaseConfigured = isFirebaseConfigured;
  window.saveFirebaseConfig = saveFirebaseConfig;
  window.resetFirebaseConfig = resetFirebaseConfig;
  window.testFirebaseConnection = testFirebaseConnection;
  window.registerFCMToken = registerFCMToken;
  window.removeFCMToken = removeFCMToken;
  window.uploadFileToBackendStorage = uploadFileToBackendStorage;

})(window);
