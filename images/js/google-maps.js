/**
 * TaskStream Google Maps Vanilla JS Module
 * Handles loading Google Maps SDK or rendering interactive canvas fallback on static pages.
 */

(function (global) {
  var GoogleMapService = {
    apiKey: '',
    isLoaded: false,
    isFallback: false,

    init: function (containerId, options) {
      options = options || {};
      var container = document.getElementById(containerId);
      if (!container) return;

      var apiKey = options.apiKey || '';
      var lat = options.lat || 19.0760;
      var lng = options.lng || 72.8777;
      var radiusKm = options.radiusKm || 5;
      var workers = options.workers || [];
      var onSelect = options.onSelect;

      if (window.google && window.google.maps) {
        this.renderGoogleMap(container, { lat: lat, lng: lng, radiusKm: radiusKm, workers: workers, onSelect: onSelect });
      } else if (apiKey) {
        this.loadSDK(apiKey, function () {
          GoogleMapService.renderGoogleMap(container, { lat: lat, lng: lng, radiusKm: radiusKm, workers: workers, onSelect: onSelect });
        }, function () {
          GoogleMapService.renderFallbackMap(container, { lat: lat, lng: lng, radiusKm: radiusKm, workers: workers, onSelect: onSelect });
        });
      } else {
        this.renderFallbackMap(container, { lat: lat, lng: lng, radiusKm: radiusKm, workers: workers, onSelect: onSelect });
      }
    },

    loadSDK: function (key, onSuccess, onError) {
      if (document.getElementById('google-maps-js-sdk')) {
        if (window.google && window.google.maps) onSuccess();
        return;
      }
      var script = document.createElement('script');
      script.id = 'google-maps-js-sdk';
      script.src = 'https://maps.googleapis.com/maps/api/js?key=' + key + '&libraries=places';
      script.async = true;
      script.defer = true;
      script.onload = onSuccess;
      script.onerror = onError;
      document.head.appendChild(script);
    },

    renderGoogleMap: function (container, opts) {
      var center = { lat: opts.lat, lng: opts.lng };
      var map = new window.google.maps.Map(container, {
        center: center,
        zoom: 13,
        mapTypeControl: false,
        streetViewControl: false
      });

      var marker = new window.google.maps.Marker({
        position: center,
        map: map,
        draggable: true,
        title: 'Selected Service Address'
      });

      var circle = new window.google.maps.Circle({
        map: map,
        radius: (opts.radiusKm || 5) * 1000,
        fillColor: '#6366f1',
        fillOpacity: 0.15,
        strokeColor: '#4f46e5',
        strokeWeight: 2
      });
      circle.bindTo('center', marker, 'position');

      // Worker markers
      if (opts.workers) {
        opts.workers.forEach(function (w) {
          var wMarker = new window.google.maps.Marker({
            position: { lat: w.lat || (opts.lat + 0.015), lng: w.lng || (opts.lng + 0.015) },
            map: map,
            icon: 'https://maps.google.com/mapfiles/ms/icons/green-dot.png',
            title: w.name
          });
        });
      }

      if (opts.onSelect) {
        marker.addListener('dragend', function () {
          var pos = marker.getPosition();
          opts.onSelect({ lat: pos.lat(), lng: pos.lng() });
        });
      }
    },

    renderFallbackMap: function (container, opts) {
      container.style.position = 'relative';
      container.style.borderRadius = '1rem';
      container.style.overflow = 'hidden';
      container.style.background = '#0f172a';
      container.style.border = '1px solid #e2e8f0';

      container.innerHTML = 
        '<div style="position:absolute; inset:0; background:radial-gradient(circle at 50% 50%, rgba(99,102,241,0.2) 0%, rgba(15,23,42,0.95) 100%); display:flex; flex-direction:column; justify-content:space-between; padding:1rem; color:#fff;">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; z-index:10;">' +
            '<span style="background:rgba(15,23,42,0.85); padding:0.25rem 0.625rem; border-radius:0.5rem; font-size:0.75rem; border:1px solid #334155; color:#a5b4fc; font-weight:600;">' +
              '📍 Interactive Map Preview (Fallback)' +
            '</span>' +
            '<button type="button" onclick="GoogleMapService.getGeolocation(this)" style="background:#4f46e5; color:#fff; border:none; padding:0.25rem 0.625rem; border-radius:0.5rem; font-size:0.75rem; font-weight:600; cursor:pointer;">' +
              '⚡ GPS Location' +
            '</button>' +
          '</div>' +
          '<div style="text-align:center; z-index:10;">' +
            '<div style="width:2.5rem; height:2.5rem; background:#4f46e5; border-radius:50%; margin:0 auto; display:flex; align-items:center; justify-content:center; border:2px solid #fff; box-shadow:0 10px 15px -3px rgba(0,0,0,0.3);">' +
              '📍' +
            '</div>' +
            '<span style="font-size:0.75rem; font-weight:600; color:#e2e8f0; margin-top:0.25rem; display:block;">Selected Service Pin (' + opts.radiusKm + ' km radius)</span>' +
          '</div>' +
          '<div style="background:rgba(15,23,42,0.85); padding:0.5rem 0.75rem; border-radius:0.5rem; border:1px solid #334155; font-size:0.75rem; color:#94a3b8; z-index:10;">' +
            'Google Maps API integration ready. Drag marker or search address to update location.' +
          '</div>' +
        '</div>';
    },

    getGeolocation: function (btnEl) {
      if (!navigator.geolocation) {
        alert('Geolocation not supported by browser');
        return;
      }
      btnEl.innerText = 'Locating...';
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          btnEl.innerText = '✓ Located!';
          var addrInput = document.getElementById('book-address');
          if (addrInput) {
            addrInput.value = 'GPS: ' + pos.coords.latitude.toFixed(4) + ', ' + pos.coords.longitude.toFixed(4);
          }
        },
        function () {
          btnEl.innerText = '⚡ GPS Location';
          alert('Could not retrieve current location permissions.');
        }
      );
    }
  };

  global.GoogleMapService = GoogleMapService;
})(window);
