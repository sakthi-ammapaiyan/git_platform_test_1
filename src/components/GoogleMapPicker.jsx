import React, { useEffect, useRef, useState } from 'react';
import { useGoogleMaps } from '../hooks/useGoogleMaps';
import { MapPin, Navigation, Search, Layers, ShieldCheck, UserCheck, Star } from 'lucide-react';

const DEFAULT_CENTER = { lat: 19.0760, lng: 72.8777 }; // Default center (Mumbai)

export default function GoogleMapPicker({
  selectedLocation,
  onLocationSelect,
  workers = [],
  radiusKm = 5,
  height = '380px',
  interactive = true,
  showWorkers = true
}) {
  const mapRef = useRef(null);
  const searchInputRef = useRef(null);
  const googleMapInstance = useRef(null);
  const userMarkerRef = useRef(null);
  const circleRef = useRef(null);
  const workerMarkersRef = useRef([]);

  const { isLoaded, isFallback } = useGoogleMaps();
  const [addressInput, setAddressInput] = useState(selectedLocation?.address || '');
  const [currentCoords, setCurrentCoords] = useState({
    lat: selectedLocation?.lat || DEFAULT_CENTER.lat,
    lng: selectedLocation?.lng || DEFAULT_CENTER.lng,
  });
  const [locating, setLocating] = useState(false);
  const [activeWorker, setActiveWorker] = useState(null);

  // Initialize Real Google Map
  useEffect(() => {
    if (!isLoaded || isFallback || !mapRef.current) return;

    try {
      const center = {
        lat: selectedLocation?.lat || currentCoords.lat,
        lng: selectedLocation?.lng || currentCoords.lng,
      };

      // Create Google Map
      const map = new window.google.maps.Map(mapRef.current, {
        center: center,
        zoom: 13,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        styles: [
          { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] }
        ]
      });

      googleMapInstance.current = map;

      // User Marker
      const userMarker = new window.google.maps.Marker({
        position: center,
        map: map,
        draggable: interactive,
        animation: window.google.maps.Animation.DROP,
        title: 'Your Service Location',
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 10,
          fillColor: '#4f46e5',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 3,
        }
      });
      userMarkerRef.current = userMarker;

      // Radius Circle
      const circle = new window.google.maps.Circle({
        map: map,
        radius: radiusKm * 1000,
        fillColor: '#6366f1',
        fillOpacity: 0.12,
        strokeColor: '#4f46e5',
        strokeOpacity: 0.5,
        strokeWeight: 2,
      });
      circle.bindTo('center', userMarker, 'position');
      circleRef.current = circle;

      // Handle Marker Drag
      if (interactive) {
        userMarker.addListener('dragend', () => {
          const newPos = userMarker.getPosition();
          const newLat = newPos.lat();
          const newLng = newPos.lng();
          setCurrentCoords({ lat: newLat, lng: newLng });

          // Reverse Geocode
          const geocoder = new window.google.maps.Geocoder();
          geocoder.geocode({ location: { lat: newLat, lng: newLng } }, (results, status) => {
            if (status === 'OK' && results[0]) {
              const formattedAddr = results[0].formatted_address;
              setAddressInput(formattedAddr);
              if (onLocationSelect) {
                onLocationSelect({ lat: newLat, lng: newLng, address: formattedAddr });
              }
            }
          });
        });
      }

      // Places Autocomplete
      if (searchInputRef.current && window.google.maps.places) {
        const autocomplete = new window.google.maps.places.Autocomplete(searchInputRef.current, {
          types: ['geocode', 'establishment'],
        });
        autocomplete.bindTo('bounds', map);

        autocomplete.addListener('place_changed', () => {
          const place = autocomplete.getPlace();
          if (!place.geometry || !place.geometry.location) return;

          const lat = place.geometry.location.lat();
          const lng = place.geometry.location.lng();
          const address = place.formatted_address || place.name;

          map.setCenter(place.geometry.location);
          map.setZoom(14);
          userMarker.setPosition(place.geometry.location);

          setCurrentCoords({ lat, lng });
          setAddressInput(address);

          if (onLocationSelect) {
            onLocationSelect({ lat, lng, address });
          }
        });
      }
    } catch (err) {
      console.error('Error initializing Google Maps:', err);
    }
  }, [isLoaded, isFallback]);

  // Update Circle Radius when radiusKm changes in real Google Maps
  useEffect(() => {
    if (circleRef.current && window.google && window.google.maps) {
      circleRef.current.setRadius(radiusKm * 1000);
    }
  }, [radiusKm]);

  // Render Worker Markers on Real Google Map
  useEffect(() => {
    if (!googleMapInstance.current || isFallback || !showWorkers) return;

    // Clear old worker markers
    workerMarkersRef.current.forEach((m) => m.setMap(null));
    workerMarkersRef.current = [];

    workers.forEach((worker) => {
      // Mock offsets from current center if worker coords are missing
      const wLat = worker.lat || (currentCoords.lat + (Math.sin(worker.id ? worker.id.length : 1) * 0.02));
      const wLng = worker.lng || (currentCoords.lng + (Math.cos(worker.id ? worker.id.length : 1) * 0.02));

      const marker = new window.google.maps.Marker({
        position: { lat: wLat, lng: wLng },
        map: googleMapInstance.current,
        title: `${worker.name} (${worker.profession})`,
        icon: {
          url: 'https://maps.google.com/mapfiles/ms/icons/green-dot.png',
        },
      });

      const infoWindow = new window.google.maps.InfoWindow({
        content: `
          <div style="padding:4px; font-family:sans-serif;">
            <strong style="color:#0f172a; font-size:14px;">${worker.name}</strong>
            <p style="margin:2px 0; color:#475569; font-size:12px;">${worker.profession} • ★ ${worker.rating || '4.9'}</p>
            <p style="margin:0; color:#16a34a; font-size:11px; font-weight:600;">Available within ${worker.distance_km || radiusKm} km</p>
          </div>
        `
      });

      marker.addListener('click', () => {
        infoWindow.open(googleMapInstance.current, marker);
        setActiveWorker(worker);
      });

      workerMarkersRef.current.push(marker);
    });
  }, [workers, currentCoords, isFallback, showWorkers]);

  // Geolocation Handler
  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setCurrentCoords({ lat, lng });

        if (googleMapInstance.current && userMarkerRef.current) {
          const latLng = new window.google.maps.LatLng(lat, lng);
          googleMapInstance.current.setCenter(latLng);
          googleMapInstance.current.setZoom(14);
          userMarkerRef.current.setPosition(latLng);

          // Reverse Geocode
          if (window.google && window.google.maps) {
            const geocoder = new window.google.maps.Geocoder();
            geocoder.geocode({ location: { lat, lng } }, (results, status) => {
              if (status === 'OK' && results[0]) {
                const formatted = results[0].formatted_address;
                setAddressInput(formatted);
                if (onLocationSelect) onLocationSelect({ lat, lng, address: formatted });
              }
            });
          }
        } else {
          // Fallback geocode string
          const fallbackAddr = `Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}`;
          setAddressInput(fallbackAddr);
          if (onLocationSelect) onLocationSelect({ lat, lng, address: fallbackAddr });
        }
        setLocating(false);
      },
      (error) => {
        console.error('Error fetching location:', error);
        alert('Could not fetch location. Please check your browser location permissions.');
        setLocating(false);
      }
    );
  };

  // Render Interactive Fallback Canvas Map if API Key is not loaded
  const renderFallbackMap = () => {
    return (
      <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 shadow-inner group" style={{ height }}>
        {/* Vector Simulated Map Background */}
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-85 transition-opacity"
          style={{
            backgroundImage: `radial-gradient(circle at 50% 50%, rgba(99, 102, 241, 0.15) 0%, rgba(15, 23, 42, 0.95) 100%), linear-gradient(#1e293b 1px, transparent 1px), linear-gradient(90deg, #1e293b 1px, transparent 1px)`,
            backgroundSize: '100% 100%, 40px 40px, 40px 40px'
          }}
        >
          {/* Simulated Roads & Grid Lines */}
          <svg className="w-full h-full opacity-30 stroke-indigo-500/40" xmlns="http://www.w3.org/2000/svg">
            <line x1="0" y1="30%" x2="100%" y2="40%" strokeWidth="4" />
            <line x1="20%" y1="0" x2="80%" y2="100%" strokeWidth="6" strokeDasharray="6,6" />
            <line x1="0" y1="75%" x2="100%" y2="60%" strokeWidth="3" />
            <circle cx="50%" cy="50%" r={Math.min(radiusKm * 18, 140)} fill="rgba(99, 102, 241, 0.1)" stroke="#818cf8" strokeWidth="2" strokeDasharray="4,4" />
          </svg>
        </div>

        {/* Center Target Marker */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-20 pointer-events-none">
          <div className="relative flex items-center justify-center">
            <span className="animate-ping absolute inline-flex h-8 w-8 rounded-full bg-indigo-400 opacity-75"></span>
            <div className="w-10 h-10 rounded-full bg-indigo-600 border-2 border-white shadow-xl flex items-center justify-center text-white">
              <MapPin className="w-5 h-5 fill-indigo-200 stroke-indigo-600" />
            </div>
          </div>
          <span className="mt-1 bg-slate-900/90 backdrop-blur-md text-white font-medium text-xs px-2.5 py-1 rounded-full border border-slate-700 shadow-md">
            Selected Location Pin
          </span>
        </div>

        {/* Simulated Worker Pins */}
        {showWorkers && workers.slice(0, 5).map((w, idx) => {
          const positions = [
            { top: '30%', left: '35%' },
            { top: '65%', left: '60%' },
            { top: '25%', left: '70%' },
            { top: '70%', left: '30%' },
            { top: '40%', left: '75%' }
          ];
          const pos = positions[idx % positions.length];
          return (
            <div 
              key={w.id || idx}
              onClick={() => setActiveWorker(w)}
              className="absolute z-20 cursor-pointer transform hover:scale-125 transition-transform"
              style={pos}
            >
              <div className="group relative flex items-center justify-center">
                <div className="w-7 h-7 rounded-full bg-emerald-500 border-2 border-white text-white flex items-center justify-center shadow-lg hover:bg-emerald-600">
                  <UserCheck className="w-3.5 h-3.5" />
                </div>
                {/* Tooltip */}
                <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 hidden group-hover:flex flex-col bg-slate-900 text-white text-xs p-2 rounded-lg whitespace-nowrap z-30 shadow-xl border border-slate-700">
                  <span className="font-semibold">{w.name}</span>
                  <span className="text-slate-400 text-[10px]">{w.profession} • ★ {w.rating}</span>
                </div>
              </div>
            </div>
          );
        })}

        {/* Floating Controls Overlay */}
        <div className="absolute top-3 left-3 right-3 z-30 flex flex-wrap gap-2 items-center justify-between pointer-events-auto">
          {/* Badge */}
          <div className="flex items-center gap-1.5 bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-700 text-slate-300 text-xs font-medium">
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            <span>GPS Coordinates &amp; Manual Address Entry</span>
          </div>

          <button
            type="button"
            onClick={handleGetCurrentLocation}
            disabled={locating}
            className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold text-xs px-3 py-1.5 rounded-xl shadow-lg transition-all"
          >
            <Navigation className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
            <span>{locating ? 'Locating...' : 'Use My Location'}</span>
          </button>
        </div>

        {/* Selected Address Preview at Bottom */}
        <div className="absolute bottom-3 left-3 right-3 z-30 bg-slate-900/90 backdrop-blur-md p-3 rounded-xl border border-slate-700/80 flex items-center justify-between text-white text-xs">
          <div className="flex items-center gap-2 overflow-hidden">
            <MapPin className="w-4 h-4 text-indigo-400 shrink-0" />
            <span className="truncate font-medium">{addressInput || 'Search or select location address...'}</span>
          </div>
          <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-md border border-indigo-500/30 shrink-0 ml-2">
            Radius: {radiusKm} km
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full flex flex-direction flex-col gap-2.5">
      {/* Search Bar Input */}
      {interactive && (
        <div className="relative w-full">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            ref={searchInputRef}
            type="text"
            value={addressInput}
            onChange={(e) => {
              setAddressInput(e.target.value);
              if (onLocationSelect) {
                onLocationSelect({ ...currentCoords, address: e.target.value });
              }
            }}
            placeholder="Search city, neighborhood, or street address..."
            className="w-full pl-10 pr-24 py-2.5 text-sm bg-white border border-slate-200 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
          />
          <button
            type="button"
            onClick={handleGetCurrentLocation}
            disabled={locating}
            title="Locate Me"
            className="absolute inset-y-1 right-1 px-3 flex items-center gap-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors"
          >
            <Navigation className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">GPS</span>
          </button>
        </div>
      )}

      {/* Map Rendering Container */}
      {!isLoaded ? (
        <div className="w-full rounded-2xl bg-slate-100 animate-pulse flex flex-col items-center justify-center text-slate-400" style={{ height }}>
          <MapPin className="w-8 h-8 animate-bounce text-indigo-400 mb-2" />
          <span className="text-xs font-medium">Loading Map Engine...</span>
        </div>
      ) : isFallback ? (
        renderFallbackMap()
      ) : (
        <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200 shadow-sm" style={{ height }}>
          <div ref={mapRef} className="w-full h-full" />
          {/* Map Badge overlay */}
          <div className="absolute top-3 left-3 z-10 bg-white/90 backdrop-blur-md px-3 py-1 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold shadow-sm flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Google Maps Enabled</span>
          </div>
        </div>
      )}

      {/* Active Worker Quick Info Popup if clicked */}
      {activeWorker && (
        <div className="bg-indigo-50/80 backdrop-blur-sm border border-indigo-100 p-3 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">
              {activeWorker.name ? activeWorker.name.charAt(0) : 'W'}
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800">{activeWorker.name}</p>
              <p className="text-[11px] text-slate-500">{activeWorker.profession} • {activeWorker.location || 'Nearby'}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full text-xs font-semibold">
            <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
            <span>{activeWorker.rating || '4.9'}</span>
          </div>
        </div>
      )}
    </div>
  );
}
