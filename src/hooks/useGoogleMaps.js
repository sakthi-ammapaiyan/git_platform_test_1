import { useState, useEffect } from 'react';

let isScriptLoading = false;
let scriptLoadedCallbacks = [];

export function useGoogleMaps(apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isFallback, setIsFallback] = useState(false);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    // If window.google.maps is already available
    if (window.google && window.google.maps) {
      setIsLoaded(true);
      setIsFallback(false);
      return;
    }

    // If no API Key is set, trigger fallback mode gracefully
    if (!apiKey || apiKey.trim() === '' || apiKey.includes('YOUR_GOOGLE_MAPS_API_KEY')) {
      setIsFallback(true);
      setIsLoaded(true);
      return;
    }

    // Callback when script loads
    const handleScriptLoad = () => {
      setIsLoaded(true);
      setIsFallback(false);
    };

    const handleScriptError = (err) => {
      console.warn('Google Maps API failed to load, switching to fallback interactive map mode.');
      setLoadError(err);
      setIsFallback(true);
      setIsLoaded(true);
    };

    if (isScriptLoading) {
      scriptLoadedCallbacks.push(handleScriptLoad);
      return;
    }

    // Check if script element already exists in DOM
    const existingScript = document.getElementById('google-maps-js-sdk');
    if (existingScript) {
      existingScript.addEventListener('load', handleScriptLoad);
      existingScript.addEventListener('error', handleScriptError);
      return;
    }

    isScriptLoading = true;
    const script = document.createElement('script');
    script.id = 'google-maps-js-sdk';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places,geometry`;
    script.async = true;
    script.defer = true;

    script.onload = () => {
      isScriptLoading = false;
      handleScriptLoad();
      scriptLoadedCallbacks.forEach((cb) => cb());
      scriptLoadedCallbacks = [];
    };

    script.onerror = (e) => {
      isScriptLoading = false;
      handleScriptError(e);
      scriptLoadedCallbacks = [];
    };

    document.head.appendChild(script);

    return () => {
      // Cleanup listener if unmounted before load completes
      script.removeEventListener('load', handleScriptLoad);
      script.removeEventListener('error', handleScriptError);
    };
  }, [apiKey]);

  return { isLoaded, isFallback, loadError };
}
