import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import { UserProfile, AccountStatus } from '../types/user';

const LOCAL_STORAGE_USERS_KEY = 'taskstream_firestore_users_cache';

// Helper to access cached/mock users when running in local development mode
const getLocalUsers = (): Record<string, UserProfile> => {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_USERS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const saveLocalUsers = (users: Record<string, UserProfile>): void => {
  try {
    localStorage.setItem(LOCAL_STORAGE_USERS_KEY, JSON.stringify(users));
  } catch (e) {
    console.error('Failed to save local users cache:', e);
  }
};

export const userService = {
  /**
   * Fetch a user profile by Firebase Authentication UID
   */
  async getUserProfile(uid: string): Promise<UserProfile | null> {
    if (!uid) return null;

    if (isFirebaseConfigured()) {
      try {
        const userRef = doc(db, 'users', uid);
        const snapshot = await getDoc(userRef);
        if (snapshot.exists()) {
          return snapshot.data() as UserProfile;
        }
      } catch (err) {
        console.warn('Firestore fetch failed, checking local cache:', err);
      }
    }

    // Fallback cache check
    const local = getLocalUsers();
    return local[uid] || null;
  },

  /**
   * Create a new user profile upon successful phone number verification
   */
  async createUserProfile(profile: UserProfile): Promise<void> {
    const profileWithTimestamps = {
      ...profile,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (isFirebaseConfigured()) {
      try {
        const userRef = doc(db, 'users', profile.uid);
        await setDoc(userRef, {
          ...profileWithTimestamps,
          serverCreatedAt: serverTimestamp(),
          serverUpdatedAt: serverTimestamp()
        });
      } catch (err) {
        console.warn('Firestore write failed, persisting to local cache:', err);
      }
    }

    // Persist to local cache so offline & local dev works consistently
    const local = getLocalUsers();
    local[profile.uid] = profileWithTimestamps;
    saveLocalUsers(local);
  },

  /**
   * Check if an account already exists with the given phone number
   */
  async checkUserExistsByPhone(phoneNumber: string): Promise<{ exists: boolean; user?: UserProfile }> {
    const cleanPhone = phoneNumber.trim();

    if (isFirebaseConfigured()) {
      try {
        const usersRef = collection(db, 'users');
        const q = query(usersRef, where('phoneNumber', '==', cleanPhone));
        const querySnapshot = await getDocs(q);

        if (!querySnapshot.empty) {
          const docData = querySnapshot.docs[0].data() as UserProfile;
          return { exists: true, user: docData };
        }
      } catch (err) {
        console.warn('Firestore phone lookup error, checking local cache:', err);
      }
    }

    // Check local cache
    const local = getLocalUsers();
    const matched = Object.values(local).find(u => u.phoneNumber === cleanPhone);
    if (matched) {
      return { exists: true, user: matched };
    }

    return { exists: false };
  },

  /**
   * Update profile fields (e.g. skills, name)
   */
  async updateUserProfile(uid: string, updates: Partial<UserProfile>): Promise<void> {
    const patch = {
      ...updates,
      updatedAt: new Date().toISOString()
    };

    if (isFirebaseConfigured()) {
      try {
        const userRef = doc(db, 'users', uid);
        await updateDoc(userRef, {
          ...patch,
          serverUpdatedAt: serverTimestamp()
        });
      } catch (err) {
        console.warn('Firestore update failed:', err);
      }
    }

    const local = getLocalUsers();
    if (local[uid]) {
      local[uid] = { ...local[uid], ...patch };
      saveLocalUsers(local);
    }
  },

  /**
   * Admin: Fetch all users for review
   */
  async getAllUsers(): Promise<UserProfile[]> {
    if (isFirebaseConfigured()) {
      try {
        const usersRef = collection(db, 'users');
        const querySnapshot = await getDocs(usersRef);
        const results: UserProfile[] = [];
        querySnapshot.forEach(doc => {
          results.push(doc.data() as UserProfile);
        });
        if (results.length > 0) return results;
      } catch (err) {
        console.warn('Firestore getAllUsers error:', err);
      }
    }

    return Object.values(getLocalUsers());
  },

  /**
   * Admin: Approve worker verification
   */
  async approveWorker(uid: string): Promise<void> {
    await this.updateUserProfile(uid, {
      workerVerificationStatus: 'approved',
      accountStatus: 'active'
    });
  },

  /**
   * Admin: Toggle account suspension
   */
  async toggleUserSuspension(uid: string, currentStatus: AccountStatus): Promise<void> {
    const nextStatus: AccountStatus = currentStatus === 'suspended' ? 'active' : 'suspended';
    await this.updateUserProfile(uid, {
      accountStatus: nextStatus
    });
  }
};
