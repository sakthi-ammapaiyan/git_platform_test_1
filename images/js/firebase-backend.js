/* =========================================================
   TaskStream — Firebase Backend Helper & Real-Time Adapter
   Provides real-time Firestore listeners, auth helpers,
   database seeders, and interactive backend UI modal.
   ========================================================= */

(function (window) {
  'use strict';

  var FirebaseBackend = {
    // Firestore Collections
    COLLECTIONS: {
      USERS: 'users',
      BOOKINGS: 'bookings',
      PAYMENTS: 'payments',
      RATINGS: 'ratings',
      TICKETS: 'customer_care_tickets',
      WORKERS: 'workers'
    },

    /**
     * Check active status of Firebase connection
     */
    getStatus: function () {
      var isConfigured = typeof window.isFirebaseConfigured === 'function' && window.isFirebaseConfigured();
      return {
        configured: isConfigured,
        projectId: window.firebaseConfig ? window.firebaseConfig.projectId : 'Not Configured',
        mode: isConfigured ? 'LIVE_FIREBASE' : 'LOCAL_PERSISTENT'
      };
    },

    /**
     * Seed initial demo data to Firestore if collection is empty
     */
    seedFirestore: async function () {
      if (!window.isFirebaseConfigured() || !window.db) {
        console.warn('Firebase is not configured. Seeding cancelled.');
        return false;
      }

      try {
        var db = window.db;

        // Seed Workers
        var workersSnap = await db.collection(this.COLLECTIONS.WORKERS).limit(1).get();
        if (workersSnap.empty) {
          console.log('Seeding initial workers to Firestore...');
          var defaultWorkers = [
            { id: 'w1', name: 'Robert Miller', profession: 'Plumber', rating: 4.9, completedJobs: 142, phone: '9876543210', location: 'Andheri West', pricePerHr: 400 },
            { id: 'w2', name: 'Sarah Jenkins', profession: 'Electrician', rating: 4.8, completedJobs: 98, phone: '9876543212', location: 'Bandra East', pricePerHr: 550 },
            { id: 'w3', name: 'Daniel Cruz', profession: 'Painter', rating: 4.7, completedJobs: 84, phone: '9876543215', location: 'Juhu', pricePerHr: 700 },
            { id: 'w4', name: 'Meera Nair', profession: 'Cleaner', rating: 4.9, completedJobs: 110, phone: '9876543217', location: 'Powai', pricePerHr: 500 }
          ];

          for (var i = 0; i < defaultWorkers.length; i++) {
            await db.collection(this.COLLECTIONS.WORKERS).doc(defaultWorkers[i].id).set(defaultWorkers[i]);
          }
        }

        return true;
      } catch (e) {
        console.error('Firestore seeding error:', e);
        return false;
      }
    },

    /**
     * Subscribe to real-time updates for a Firestore collection
     */
    subscribeCollection: function (collectionName, onUpdate, onError) {
      if (!window.isFirebaseConfigured() || !window.db) {
        return function () {};
      }

      try {
        return window.db.collection(collectionName).onSnapshot(function (snapshot) {
          var docs = [];
          snapshot.forEach(function (doc) {
            var data = doc.data();
            data._firestoreId = doc.id;
            docs.push(data);
          });
          onUpdate(docs);
        }, function (err) {
          console.error('Snapshot error on ' + collectionName + ':', err);
          if (onError) onError(err);
        });
      } catch (e) {
        console.error('Failed to subscribe to ' + collectionName, e);
        return function () {};
      }
    },

    /**
     * Inject Firebase Status Badge & Credentials Drawer into any web page
     */
    injectUIBadgeAndModal: function () {
      if (document.getElementById('fb-status-badge')) return;

      var status = this.getStatus();
      var isLive = status.configured;

      // Container
      var badge = document.createElement('div');
      badge.id = 'fb-status-badge';
      badge.style.cssText = 'position:fixed; bottom:20px; right:20px; z-index:9999; display:flex; align-items:center; gap:8px; padding:8px 14px; background:' + (isLive ? '#065f46' : '#1e293b') + '; color:#ffffff; font-family:system-ui, -apple-system, sans-serif; font-size:12px; font-weight:600; border-radius:9999px; box-shadow:0 4px 14px rgba(0,0,0,0.25); cursor:pointer; transition:transform 0.2s;';
      badge.innerHTML = '<span style="width:8px; height:8px; border-radius:50%; background:' + (isLive ? '#10b981' : '#f59e0b') + '; display:inline-block; animation: pulse 2s infinite;"></span>' +
                        '<span>' + (isLive ? '🔥 Firebase: Connected (' + status.projectId + ')' : '⚡ Local Persistence (Click to configure Firebase)') + '</span>';

      badge.addEventListener('mouseenter', function () { badge.style.transform = 'scale(1.04)'; });
      badge.addEventListener('mouseleave', function () { badge.style.transform = 'scale(1)'; });
      badge.addEventListener('click', function () { window.toggleFirebaseModal(true); });

      document.body.appendChild(badge);

      // Modal HTML
      var modalOverlay = document.createElement('div');
      modalOverlay.id = 'fb-config-modal';
      modalOverlay.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.75); backdrop-filter:blur(4px); z-index:10000; display:none; align-items:center; justify-content:center; padding:16px; font-family:system-ui, -apple-system, sans-serif;';
      
      var cfg = window.firebaseConfig || {};

      modalOverlay.innerHTML = '' +
        '<div style="background:#ffffff; border-radius:16px; width:100%; max-width:520px; padding:28px; box-shadow:0 20px 25px -5px rgba(0,0,0,0.3); color:#0f172a; position:relative;">' +
        '  <button id="fb-modal-close" style="position:absolute; top:20px; right:20px; border:none; background:none; font-size:20px; cursor:pointer; color:#64748b;">✕</button>' +
        '  <div style="display:flex; align-items:center; gap:10px; margin-bottom:16px;">' +
        '    <div style="width:40px; height:40px; border-radius:10px; background:#fef3c7; display:flex; align-items:center; justify-content:center; font-size:20px;">🔥</div>' +
        '    <div>' +
        '      <h3 style="margin:0; font-size:18px; font-weight:700;">Firebase Backend Settings</h3>' +
        '      <p style="margin:2px 0 0 0; font-size:13px; color:#64748b;">Connect TaskStream to your live Firebase Authentication & Firestore Database</p>' +
        '    </div>' +
        '  </div>' +
        '  <div id="fb-test-result" style="display:none; padding:10px 14px; border-radius:8px; font-size:13px; margin-bottom:16px;"></div>' +
        '  <form id="fb-config-form" style="display:flex; flex-direction:column; gap:12px;">' +
        '    <div>' +
        '      <label style="font-size:12px; font-weight:600; color:#334155; display:block; margin-bottom:4px;">API Key *</label>' +
        '      <input type="text" id="fb-input-apikey" value="' + (cfg.apiKey === 'YOUR_API_KEY' ? '' : (cfg.apiKey || '')) + '" placeholder="AIzaSy..." style="width:100%; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; box-sizing:border-box;">' +
        '    </div>' +
        '    <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">' +
        '      <div>' +
        '        <label style="font-size:12px; font-weight:600; color:#334155; display:block; margin-bottom:4px;">Project ID *</label>' +
        '        <input type="text" id="fb-input-projectid" value="' + (cfg.projectId === 'YOUR_PROJECT_ID' ? '' : (cfg.projectId || '')) + '" placeholder="taskstream-app" style="width:100%; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; box-sizing:border-box;">' +
        '      </div>' +
        '      <div>' +
        '        <label style="font-size:12px; font-weight:600; color:#334155; display:block; margin-bottom:4px;">Auth Domain</label>' +
        '        <input type="text" id="fb-input-authdomain" value="' + (cfg.authDomain === 'YOUR_PROJECT.firebaseapp.com' ? '' : (cfg.authDomain || '')) + '" placeholder="taskstream-app.firebaseapp.com" style="width:100%; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; box-sizing:border-box;">' +
        '      </div>' +
        '    </div>' +
        '    <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">' +
        '      <div>' +
        '        <label style="font-size:12px; font-weight:600; color:#334155; display:block; margin-bottom:4px;">Storage Bucket</label>' +
        '        <input type="text" id="fb-input-storagebucket" value="' + (cfg.storageBucket === 'YOUR_PROJECT.appspot.com' ? '' : (cfg.storageBucket || '')) + '" placeholder="taskstream-app.appspot.com" style="width:100%; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; box-sizing:border-box;">' +
        '      </div>' +
        '      <div>' +
        '        <label style="font-size:12px; font-weight:600; color:#334155; display:block; margin-bottom:4px;">App ID</label>' +
        '        <input type="text" id="fb-input-appid" value="' + (cfg.appId === 'YOUR_APP_ID' ? '' : (cfg.appId || '')) + '" placeholder="1:123456789:web:..." style="width:100%; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; box-sizing:border-box;">' +
        '      </div>' +
        '    </div>' +
        '    <div style="display:flex; justify-content:space-between; align-items:center; margin-top:16px;">' +
        '      <button type="button" id="fb-btn-test" style="padding:10px 16px; border:1px solid #cbd5e1; background:#f8fafc; color:#334155; font-size:13px; font-weight:600; border-radius:8px; cursor:pointer;">⚡ Test Connection</button>' +
        '      <div style="display:flex; gap:8px;">' +
        (isLive ? '        <button type="button" id="fb-btn-reset" style="padding:10px 14px; border:none; background:#fee2e2; color:#991b1b; font-size:13px; font-weight:600; border-radius:8px; cursor:pointer;">Disconnect</button>' : '') +
        '        <button type="submit" style="padding:10px 20px; border:none; background:#2563eb; color:#ffffff; font-size:13px; font-weight:600; border-radius:8px; cursor:pointer;">Save & Connect</button>' +
        '      </div>' +
        '    </div>' +
        '  </form>' +
        '</div>';

      document.body.appendChild(modalOverlay);

      // Event handlers
      document.getElementById('fb-modal-close').addEventListener('click', function () {
        window.toggleFirebaseModal(false);
      });

      if (document.getElementById('fb-btn-reset')) {
        document.getElementById('fb-btn-reset').addEventListener('click', function () {
          if (confirm('Disconnect Firebase backend and revert to local persistent storage mode?')) {
            window.resetFirebaseConfig();
          }
        });
      }

      document.getElementById('fb-btn-test').addEventListener('click', async function () {
        var resDiv = document.getElementById('fb-test-result');
        resDiv.style.display = 'block';
        resDiv.style.background = '#eff6ff';
        resDiv.style.color = '#1e40af';
        resDiv.textContent = 'Testing Firebase Firestore connectivity...';
        
        var result = await window.testFirebaseConnection();
        if (result.success) {
          resDiv.style.background = '#d1fae5';
          resDiv.style.color = '#065f46';
        } else {
          resDiv.style.background = '#fee2e2';
          resDiv.style.color = '#991b1b';
        }
        resDiv.textContent = result.message;
      });

      document.getElementById('fb-config-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var apiKey = document.getElementById('fb-input-apikey').value.trim();
        var projectId = document.getElementById('fb-input-projectid').value.trim();
        var authDomain = document.getElementById('fb-input-authdomain').value.trim();
        var storageBucket = document.getElementById('fb-input-storagebucket').value.trim();
        var appId = document.getElementById('fb-input-appid').value.trim();

        if (!apiKey || !projectId) {
          alert('Please enter both API Key and Project ID.');
          return;
        }

        window.saveFirebaseConfig({
          apiKey: apiKey,
          projectId: projectId,
          authDomain: authDomain,
          storageBucket: storageBucket,
          appId: appId
        });
      });
    }
  };

  window.toggleFirebaseModal = function (show) {
    var modal = document.getElementById('fb-config-modal');
    if (modal) modal.style.display = show ? 'flex' : 'none';
  };

  window.FirebaseBackend = FirebaseBackend;

  // Auto-inject UI on DOM content loaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      FirebaseBackend.injectUIBadgeAndModal();
    });
  } else {
    FirebaseBackend.injectUIBadgeAndModal();
  }

})(window);
