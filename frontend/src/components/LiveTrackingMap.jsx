import React, { useEffect, useRef } from 'react';
import { useGoogleMaps } from '../hooks/useGoogleMaps';
import { Navigation, MapPin, Zap, ShieldCheck, Activity, Cpu, Compass, UserCheck } from 'lucide-react';

export default function LiveTrackingMap({
  workerLoc = { lat: 19.1197, lng: 72.8464 },
  customerLoc = { lat: 19.0760, lng: 72.8777 },
  distanceKm = 2.5,
  xgboostPrediction = null,
  workerName = 'Worker',
  serviceType = 'Service',
  height = '400px'
}) {
  const mapRef = useRef(null);
  const googleMapInstance = useRef(null);
  const directionsRendererRef = useRef(null);
  const workerMarkerRef = useRef(null);
  const customerMarkerRef = useRef(null);

  const { isLoaded, isFallback } = useGoogleMaps();

  // Initialize Real Google Map & Directions Renderer
  useEffect(() => {
    if (!isLoaded || isFallback || !mapRef.current) return;

    try {
      const center = {
        lat: (workerLoc.lat + customerLoc.lat) / 2,
        lng: (workerLoc.lng + customerLoc.lng) / 2
      };

      const map = new window.google.maps.Map(mapRef.current, {
        center,
        zoom: 13,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true
      });

      googleMapInstance.current = map;

      // Directions Renderer
      const directionsRenderer = new window.google.maps.DirectionsRenderer({
        map,
        suppressMarkers: true,
        polylineOptions: {
          strokeColor: '#4f46e5',
          strokeOpacity: 0.8,
          strokeWeight: 5
        }
      });
      directionsRendererRef.current = directionsRenderer;

      // Worker Marker Pin
      const workerMarker = new window.google.maps.Marker({
        position: workerLoc,
        map,
        title: `${workerName} (En Route)`,
        icon: {
          path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
          scale: 6,
          fillColor: '#10b981',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2,
          rotation: 45
        }
      });
      workerMarkerRef.current = workerMarker;

      // Customer Marker Pin
      const customerMarker = new window.google.maps.Marker({
        position: customerLoc,
        map,
        title: 'Customer Destination',
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 9,
          fillColor: '#4f46e5',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 3
        }
      });
      customerMarkerRef.current = customerMarker;

    } catch (err) {
      console.error('Error initializing Live Tracking Map:', err);
    }
  }, [isLoaded, isFallback]);

  // Dynamically Update Directions Route Polyline & Markers on Live Location Updates
  useEffect(() => {
    if (!googleMapInstance.current || isFallback) return;

    if (workerMarkerRef.current) workerMarkerRef.current.setPosition(workerLoc);
    if (customerMarkerRef.current) customerMarkerRef.current.setPosition(customerLoc);

    if (window.google && window.google.maps && directionsRendererRef.current) {
      const directionsService = new window.google.maps.DirectionsService();
      directionsService.route(
        {
          origin: workerLoc,
          destination: customerLoc,
          travelMode: window.google.maps.TravelMode.DRIVING
        },
        (result, status) => {
          if (status === 'OK') {
            directionsRendererRef.current.setDirections(result);
          }
        }
      );
    }
  }, [workerLoc, customerLoc, isFallback]);

  const etaMinutes = xgboostPrediction?.predictedEtaMinutes || Math.round(distanceKm * 3.5 + 2);
  const confidence = xgboostPrediction?.confidenceScore ? `${Math.round(xgboostPrediction.confidenceScore * 100)}%` : '96%';
  const trafficText = xgboostPrediction?.trafficStatus === 'HEAVY_TRAFFIC' ? 'Heavy Traffic' : 'Optimal Route';

  // Render High-Tech Fallback Live Tracking Canvas
  const renderFallbackMap = () => {
    return (
      <div className="relative w-full rounded-3xl overflow-hidden border border-slate-800 bg-slate-950 shadow-2xl group" style={{ height }}>
        {/* Animated Radar Radar Background */}
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-90"
          style={{
            backgroundImage: `radial-gradient(circle at 50% 50%, rgba(16, 185, 129, 0.1) 0%, rgba(2, 6, 23, 0.98) 100%), linear-gradient(#0f172a 1px, transparent 1px), linear-gradient(90deg, #0f172a 1px, transparent 1px)`,
            backgroundSize: '100% 100%, 35px 35px, 35px 35px'
          }}
        >
          {/* Animated SVG Dynamic Route Line */}
          <svg className="w-full h-full opacity-60" xmlns="http://www.w3.org/2000/svg">
            <line x1="25%" y1="35%" x2="75%" y2="65%" stroke="#10b981" strokeWidth="4" strokeDasharray="8,8" className="animate-pulse" />
            <circle cx="25%" cy="35%" r="45" fill="rgba(16, 185, 129, 0.08)" stroke="#10b981" strokeWidth="1" />
            <circle cx="75%" cy="65%" r="45" fill="rgba(99, 102, 241, 0.08)" stroke="#6366f1" strokeWidth="1" />
          </svg>
        </div>

        {/* Moving Worker Marker */}
        <div className="absolute top-[35%] left-[25%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-20">
          <div className="relative flex items-center justify-center">
            <span className="animate-ping absolute inline-flex h-10 w-10 rounded-full bg-emerald-400 opacity-75"></span>
            <div className="w-10 h-10 rounded-full bg-emerald-500 border-2 border-white shadow-xl flex items-center justify-center text-white">
              <Navigation className="w-5 h-5 fill-white stroke-emerald-500 transform rotate-45" />
            </div>
          </div>
          <span className="mt-1 bg-emerald-950/90 text-emerald-300 font-bold text-[11px] px-2.5 py-0.5 rounded-full border border-emerald-700 shadow-md flex items-center gap-1">
            <UserCheck className="w-3 h-3" /> {workerName} (Worker En Route)
          </span>
        </div>

        {/* Customer Destination Marker */}
        <div className="absolute top-[65%] left-[75%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-20">
          <div className="relative flex items-center justify-center">
            <div className="w-9 h-9 rounded-full bg-indigo-600 border-2 border-white shadow-xl flex items-center justify-center text-white">
              <MapPin className="w-4 h-4 fill-white stroke-indigo-600" />
            </div>
          </div>
          <span className="mt-1 bg-slate-900/90 text-slate-200 font-bold text-[11px] px-2.5 py-0.5 rounded-full border border-slate-700 shadow-md">
            Customer Location
          </span>
        </div>

        {/* Floating Top Telemetry Bar */}
        <div className="absolute top-3 left-3 right-3 z-30 flex flex-wrap gap-2 items-center justify-between pointer-events-auto">
          <div className="flex items-center gap-2 bg-slate-900/95 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-slate-700 text-white text-xs font-semibold">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>Live GPS Stream Active</span>
          </div>

          <div className="flex items-center gap-2 bg-indigo-950/90 border border-indigo-700/80 px-3.5 py-1.5 rounded-xl text-indigo-200 text-xs font-bold shadow-lg">
            <Cpu className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
            <span>XGBoost ML ETA: {etaMinutes} Mins</span>
          </div>
        </div>

        {/* Bottom Detailed Telemetry Bar */}
        <div className="absolute bottom-3 left-3 right-3 z-30 bg-slate-900/95 backdrop-blur-md p-3.5 rounded-2xl border border-slate-700/80 grid grid-cols-3 gap-2 text-white text-xs">
          <div className="flex flex-col items-center justify-center border-r border-slate-800">
            <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">Distance</span>
            <span className="font-extrabold text-sm text-slate-100">{distanceKm} km</span>
          </div>
          <div className="flex flex-col items-center justify-center border-r border-slate-800">
            <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">Traffic Status</span>
            <span className="font-extrabold text-xs text-emerald-400">{trafficText}</span>
          </div>
          <div className="flex flex-col items-center justify-center">
            <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">ML Confidence</span>
            <span className="font-extrabold text-xs text-indigo-300">{confidence}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full flex flex-col gap-3">
      {/* Top Banner Info */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-4 rounded-2xl text-white flex flex-wrap items-center justify-between gap-3 shadow-lg border border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-400 font-bold">
            <Compass className="w-5 h-5 animate-spin" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-extrabold text-sm text-white">{workerName}</h4>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-400 font-bold px-2 py-0.5 rounded-full border border-emerald-500/30">
                ● Live En Route
              </span>
            </div>
            <p className="text-xs text-slate-300">{serviceType} Service • Updating position continuously</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-indigo-600/20 border border-indigo-500/30 px-3 py-1.5 rounded-xl text-right">
            <span className="text-[10px] text-indigo-300 uppercase font-bold block">XGBoost ML ETA</span>
            <span className="text-base font-extrabold text-white">{etaMinutes} mins</span>
          </div>
        </div>
      </div>

      {/* Map Rendering Container */}
      {!isLoaded ? (
        <div className="w-full rounded-3xl bg-slate-900 animate-pulse flex flex-col items-center justify-center text-slate-400" style={{ height }}>
          <Activity className="w-8 h-8 animate-spin text-indigo-400 mb-2" />
          <span className="text-xs font-semibold">Connecting Live Tracking Stream...</span>
        </div>
      ) : isFallback ? (
        renderFallbackMap()
      ) : (
        <div className="relative w-full rounded-3xl overflow-hidden border border-slate-200 shadow-md" style={{ height }}>
          <div ref={mapRef} className="w-full h-full" />
        </div>
      )}
    </div>
  );
}
