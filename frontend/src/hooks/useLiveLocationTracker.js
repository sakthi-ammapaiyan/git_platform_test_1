import { useState, useEffect, useRef } from 'react';
import api from '../services/api';

export function useLiveLocationTracker(bookingId, role = 'customer', active = false) {
  const [workerLoc, setWorkerLoc] = useState({ lat: 19.1197, lng: 72.8464 });
  const [customerLoc, setCustomerLoc] = useState({ lat: 19.0760, lng: 72.8777 });
  const [distanceKm, setDistanceKm] = useState(2.5);
  const [xgboostPrediction, setXgboostPrediction] = useState(null);
  const [isTracking, setIsTracking] = useState(false);
  const [error, setError] = useState(null);

  const watchIdRef = useRef(null);

  // 1. Continuous WatchPosition GPS Publisher
  useEffect(() => {
    if (!bookingId || !active) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setIsTracking(false);
      return;
    }

    if (!navigator.geolocation) {
      setError('Geolocation not supported by browser.');
      return;
    }

    setIsTracking(true);

    const handlePositionUpdate = async (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const heading = pos.coords.heading || 0;
      const speed = pos.coords.speed || 0;

      try {
        await api.post(`/bookings/${bookingId}/live-location`, {
          lat,
          lng,
          heading,
          speed,
          role
        });
      } catch (err) {
        // Fallback or ignore network blips
      }
    };

    const handlePositionError = (err) => {
      console.warn('Live location watch position error:', err.message);
      setError(err.message);
    };

    watchIdRef.current = navigator.geolocation.watchPosition(
      handlePositionUpdate,
      handlePositionError,
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 2000
      }
    );

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [bookingId, role, active]);

  // 2. Poll Live Location & XGBoost ETA Updates from Backend
  useEffect(() => {
    if (!bookingId || !active) return;

    const fetchLiveLocations = async () => {
      try {
        const res = await api.get(`/bookings/${bookingId}/live-location`);
        if (res.data.success && res.data.data) {
          const d = res.data.data;
          if (d.worker) setWorkerLoc(d.worker);
          if (d.customer) setCustomerLoc(d.customer);
          if (d.distanceKm !== undefined) setDistanceKm(d.distanceKm);
          if (d.xgboostPrediction) setXgboostPrediction(d.xgboostPrediction);
        }
      } catch (err) {
        // Fallback simulated updates if offline
      }
    };

    fetchLiveLocations();
    const interval = setInterval(fetchLiveLocations, 3000); // 3 sec live poll

    return () => clearInterval(interval);
  }, [bookingId, active]);

  return { workerLoc, customerLoc, distanceKm, xgboostPrediction, isTracking, error };
}
