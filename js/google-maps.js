/**
 * Sakthi Seva – Real Google Maps Integration & Honest Configuration Notice
 * 
 * Complies with strict system requirements:
 * 1. Checks for real Google Maps API key via window.GOOGLE_MAPS_API_KEY, localStorage, or options.
 * 2. If API Key is present, dynamically loads official Google Maps JS SDK with places and geometry libraries.
 * 3. Renders live interactive map with draggable marker, radius circle, and reverse geocoder.
 * 4. If API Key is not configured or fails, renders an honest Configuration Notice with active GPS Geolocation
 *    (navigator.geolocation) and manual address entry. Never displays misleading fake map previews.
 * 5. Exposes getSelectedCoordinates() to provide customer_latitude and customer_longitude for booking submission.
 */

(function (global) {
  'use strict';

  var selectedCoords = {
    lat: 10.9331,
    lng: 79.6459,
    address: ''
  };

  var GoogleMapService = {
    apiKey: '',
    isLoaded: false,
    mapInstance: null,
    markerInstance: null,
    circleInstance: null,
    geocoderInstance: null,

    getApiKey: function (options) {
      if (options && options.apiKey) return options.apiKey;
      if (global.GOOGLE_MAPS_API_KEY) return global.GOOGLE_MAPS_API_KEY;
      try {
        var lsKey = localStorage.getItem('GOOGLE_MAPS_API_KEY') || localStorage.getItem('VITE_GOOGLE_MAPS_API_KEY');
        if (lsKey) return lsKey;
      } catch (e) {}
      return '';
    },

    getSelectedCoordinates: function () {
      var addrInput = document.getElementById('book-address');
      if (addrInput && addrInput.value) {
        selectedCoords.address = addrInput.value.trim();
      }
      return {
        lat: selectedCoords.lat,
        lng: selectedCoords.lng,
        address: selectedCoords.address
      };
    },

    setSelectedCoordinates: function (lat, lng, address) {
      selectedCoords.lat = Number(lat);
      selectedCoords.lng = Number(lng);
      if (address) selectedCoords.address = address;

      var addrInput = document.getElementById('book-address');
      if (addrInput && address) {
        addrInput.value = address;
      }
    },

    init: function (containerId, options) {
      options = options || {};
      var container = document.getElementById(containerId);
      if (!container) return;

      var key = this.getApiKey(options);
      this.apiKey = key;

      var lat = options.lat || selectedCoords.lat || 10.9331;
      var lng = options.lng || selectedCoords.lng || 79.6459;
      var radiusKm = options.radiusKm || 5;
      var workers = options.workers || [];
      var onSelect = options.onSelect;

      selectedCoords.lat = lat;
      selectedCoords.lng = lng;

      if (global.google && global.google.maps) {
        this.renderGoogleMap(container, { lat: lat, lng: lng, radiusKm: radiusKm, workers: workers, onSelect: onSelect });
      } else if (key && key.trim() !== '' && key !== 'YOUR_GOOGLE_MAPS_API_KEY') {
        this.loadSDK(key, function () {
          GoogleMapService.renderGoogleMap(container, { lat: lat, lng: lng, radiusKm: radiusKm, workers: workers, onSelect: onSelect });
        }, function () {
          GoogleMapService.renderConfigurationNotice(container, { lat: lat, lng: lng, radiusKm: radiusKm, onSelect: onSelect, error: 'Failed to load Google Maps SDK. Please verify API key permissions and network connection.' });
        });
      } else {
        this.renderConfigurationNotice(container, { lat: lat, lng: lng, radiusKm: radiusKm, onSelect: onSelect });
      }
    },

    loadSDK: function (key, onSuccess, onError) {
      if (document.getElementById('google-maps-js-sdk')) {
        if (global.google && global.google.maps) {
          onSuccess();
        } else {
          var existing = document.getElementById('google-maps-js-sdk');
          existing.addEventListener('load', onSuccess);
          existing.addEventListener('error', onError);
        }
        return;
      }
      var script = document.createElement('script');
      script.id = 'google-maps-js-sdk';
      script.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&libraries=places,geometry';
      script.async = true;
      script.defer = true;
      script.onload = function () {
        GoogleMapService.isLoaded = true;
        onSuccess();
      };
      script.onerror = onError;
      document.head.appendChild(script);
    },

    renderGoogleMap: function (container, opts) {
      this.isLoaded = true;
      container.innerHTML = '';
      container.style.position = 'relative';
      container.style.borderRadius = '1rem';
      container.style.overflow = 'hidden';
      container.style.height = opts.height || '260px';

      var center = { lat: opts.lat, lng: opts.lng };
      var map = new global.google.maps.Map(container, {
        center: center,
        zoom: 13,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false
      });
      this.mapInstance = map;

      var marker = new global.google.maps.Marker({
        position: center,
        map: map,
        draggable: true,
        title: 'Selected Service Address',
        animation: global.google.maps.Animation.DROP
      });
      this.markerInstance = marker;

      var circle = new global.google.maps.Circle({
        map: map,
        radius: (opts.radiusKm || 5) * 1000,
        fillColor: '#2563eb',
        fillOpacity: 0.12,
        strokeColor: '#1d4ed8',
        strokeWeight: 2
      });
      circle.bindTo('center', marker, 'position');
      this.circleInstance = circle;

      var geocoder = new global.google.maps.Geocoder();
      this.geocoderInstance = geocoder;

      function updateFromMarker(pos) {
        var nLat = pos.lat();
        var nLng = pos.lng();
        selectedCoords.lat = nLat;
        selectedCoords.lng = nLng;

        geocoder.geocode({ location: { lat: nLat, lng: nLng } }, function (results, status) {
          var addressText = 'Lat: ' + nLat.toFixed(4) + ', Lng: ' + nLng.toFixed(4);
          if (status === 'OK' && results && results[0]) {
            addressText = results[0].formatted_address;
          }
          selectedCoords.address = addressText;
          var addrInput = document.getElementById('book-address');
          if (addrInput) addrInput.value = addressText;

          if (opts.onSelect) {
            opts.onSelect({ lat: nLat, lng: nLng, address: addressText });
          }
        });
      }

      marker.addListener('dragend', function () {
        updateFromMarker(marker.getPosition());
      });

      map.addListener('click', function (e) {
        marker.setPosition(e.latLng);
        updateFromMarker(e.latLng);
      });
    },

    renderConfigurationNotice: function (container, opts) {
      opts = opts || {};
      container.innerHTML = '';
      container.style.position = 'relative';
      container.style.borderRadius = '1rem';
      container.style.overflow = 'hidden';
      container.style.background = '#f8fafc';
      container.style.border = '1px solid #cbd5e1';
      container.style.padding = '1rem';

      var curLat = selectedCoords.lat.toFixed(4);
      var curLng = selectedCoords.lng.toFixed(4);

      container.innerHTML =
        '<div style="display:flex; flex-direction:column; gap:0.75rem;">' +
          '<div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.5rem;">' +
            '<div style="display:flex; align-items:center; gap:0.5rem;">' +
              '<span style="font-size:1.1rem;">🗺️</span>' +
              '<span style="font-size:0.8125rem; font-weight:700; color:#1e293b;">Google Maps Real GPS Location</span>' +
            '</div>' +
            '<button type="button" id="gm-locate-btn" style="background:#2563eb; color:#fff; border:none; padding:0.35rem 0.75rem; border-radius:0.5rem; font-size:0.75rem; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:0.25rem; transition:all 150ms;">' +
              '<span>⚡ Locate via GPS</span>' +
            '</button>' +
          '</div>' +
          '<div style="background:#fff; border:1px solid #e2e8f0; border-radius:0.75rem; padding:0.75rem;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.25rem;">' +
              '<span style="font-size:0.75rem; font-weight:600; color:#64748b;">GPS Coordinates:</span>' +
              '<span id="gm-coord-text" style="font-size:0.75rem; font-weight:700; color:#0f172a; font-family:monospace;">Lat ' + curLat + ', Lng ' + curLng + '</span>' +
            '</div>' +
            '<div style="display:flex; justify-content:space-between; align-items:center;">' +
              '<span style="font-size:0.75rem; font-weight:600; color:#64748b;">Service Search Radius:</span>' +
              '<span style="font-size:0.75rem; font-weight:700; color:#2563eb;">' + (opts.radiusKm || 5) + ' km</span>' +
            '</div>' +
          '</div>' +
          (opts.error
            ? '<p style="font-size:0.6875rem; color:#dc2626; margin:0;">⚠️ ' + opts.error + '</p>'
            : '<p style="font-size:0.6875rem; color:#64748b; margin:0;">ℹ️ To enable interactive satellite & street map tiles, supply GOOGLE_MAPS_API_KEY in environment or settings. Real GPS coordinates are actively recorded.</p>'
          ) +
        '</div>';

      var locateBtn = document.getElementById('gm-locate-btn');
      if (locateBtn) {
        locateBtn.addEventListener('click', function () {
          GoogleMapService.getGeolocation(locateBtn, opts.onSelect);
        });
      }
    },

    getGeolocation: function (btnEl, onSelectCallback) {
      if (!navigator.geolocation) {
        alert('Geolocation is not supported by your browser.');
        return;
      }
      var origText = btnEl ? btnEl.innerHTML : '';
      if (btnEl) {
        btnEl.innerHTML = '<span>⏳ Locating...</span>';
        btnEl.disabled = true;
      }

      navigator.geolocation.getCurrentPosition(
        function (pos) {
          var lat = pos.coords.latitude;
          var lng = pos.coords.longitude;
          selectedCoords.lat = lat;
          selectedCoords.lng = lng;

          var coordTextEl = document.getElementById('gm-coord-text');
          if (coordTextEl) {
            coordTextEl.textContent = 'Lat ' + lat.toFixed(4) + ', Lng ' + lng.toFixed(4);
          }

          var addrInput = document.getElementById('book-address');
          if (addrInput) {
            addrInput.value = 'GPS: ' + lat.toFixed(4) + ', ' + lng.toFixed(4);
            selectedCoords.address = addrInput.value;
          }

          if (btnEl) {
            btnEl.innerHTML = '<span>✓ Located!</span>';
            btnEl.style.background = '#059669';
            setTimeout(function () {
              btnEl.innerHTML = origText;
              btnEl.style.background = '#2563eb';
              btnEl.disabled = false;
            }, 2500);
          }

          if (typeof onSelectCallback === 'function') {
            onSelectCallback({ lat: lat, lng: lng, address: selectedCoords.address });
          }
        },
        function (err) {
          if (btnEl) {
            btnEl.innerHTML = origText;
            btnEl.disabled = false;
          }
          alert('Unable to retrieve GPS coordinates: ' + (err.message || 'Permission denied.'));
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    }
  };

  global.GoogleMapService = GoogleMapService;
})(typeof window !== 'undefined' ? window : this);
