import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import axios from 'axios';

// Client Firebase Configuration from environment variables
// Configured for Project ID: gig-service-51eaf
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSy_demo_key",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "gig-service-51eaf.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "gig-service-51eaf",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "gig-service-51eaf.appspot.com",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "123456789012",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:123456789012:web:abc123def456"
};

// Check if production credentials have been configured
export const isFirebaseConfigured = (): boolean => {
  const key = import.meta.env.VITE_FIREBASE_API_KEY;
  return Boolean(key && key !== "AIzaSy_demo_key" && !key.includes("your_"));
};

const app: FirebaseApp = !getApps().length ? initializeApp(firebaseConfig) : getApps()[0];

export const auth: Auth = getAuth(app);
export const db: Firestore = getFirestore(app);
export const storage: FirebaseStorage = getStorage(app);

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

/**
 * Register FCM device token with the FastAPI backend
 */
export const registerDeviceTokenWithBackend = async (deviceToken: string, deviceType: string = 'web') => {
  try {
    const token = localStorage.getItem('token');
    if (!token || !deviceToken) return false;

    await axios.post(
      `${API_URL}/notifications/device-token`,
      { device_token: deviceToken, device_type: deviceType },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    localStorage.setItem('fcm_device_token', deviceToken);
    return true;
  } catch (err) {
    console.warn('[FCM] Token registration warning:', err);
    return false;
  }
};

/**
 * Deactivate FCM device token on logout
 */
export const removeDeviceTokenOnLogout = async () => {
  try {
    const token = localStorage.getItem('token');
    const fcmToken = localStorage.getItem('fcm_device_token');
    if (!token || !fcmToken) return;

    await axios.post(
      `${API_URL}/notifications/device-token/remove`,
      { device_token: fcmToken },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    localStorage.removeItem('fcm_device_token');
  } catch (err) {
    console.warn('[FCM] Token removal warning:', err);
  }
};

/**
 * Upload a document or image securely through the authenticated FastAPI storage endpoint
 */
export const uploadFileToBackendStorage = async (
  file: File,
  fileType: string = 'profile_photo',
  category: string = 'worker',
  isPrivate: boolean = true
) => {
  const token = localStorage.getItem('token');
  if (!token) throw new Error('Authentication required to upload documents.');

  const formData = new FormData();
  formData.append('file', file);
  formData.append('file_type', fileType);
  formData.append('category', category);
  formData.append('is_private', String(isPrivate));

  const response = await axios.post(`${API_URL}/storage/upload`, formData, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'multipart/form-data',
    },
  });

  return response.data;
};

export default app;
