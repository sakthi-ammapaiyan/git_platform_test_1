import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, onAuthStateChanged, ConfirmationResult } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../services/firebase';
import { authService } from '../services/authService';
import { userService } from '../services/userService';
import { UserProfile, RegistrationFormData } from '../types/user';

interface AuthContextType {
  user: UserProfile | null;
  firebaseUser: User | null;
  loading: boolean;
  confirmationResult: ConfirmationResult | null;
  setConfirmationResult: (cr: ConfirmationResult | null) => void;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  verifyOtpAndComplete: (
    otp: string,
    isLogin: boolean,
    registrationData?: RegistrationFormData
  ) => Promise<UserProfile>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const LOCAL_SESSION_KEY = 'taskstream_active_auth_profile';

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const stored = localStorage.getItem(LOCAL_SESSION_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  // Sync profile to local storage for instant hydration on page reloads
  useEffect(() => {
    if (user) {
      localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(LOCAL_SESSION_KEY);
    }
  }, [user]);

  // Firebase auth state observer
  useEffect(() => {
    if (!isFirebaseConfigured()) {
      // In local dev without live Firebase keys, rely on hydrated user
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (currentFbUser) => {
      setFirebaseUser(currentFbUser);

      if (currentFbUser) {
        try {
          const profile = await userService.getUserProfile(currentFbUser.uid);
          if (profile) {
            setUser(profile);
          }
        } catch (err) {
          console.error('Error restoring user profile from Firestore:', err);
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const refreshProfile = async () => {
    if (user?.uid) {
      const updated = await userService.getUserProfile(user.uid);
      if (updated) {
        setUser(updated);
      }
    }
  };

  const verifyOtpAndComplete = async (
    otp: string,
    isLogin: boolean,
    registrationData?: RegistrationFormData
  ): Promise<UserProfile> => {
    const activeConfirmation = confirmationResult || window.confirmationResult;
    if (!activeConfirmation) {
      const err: any = new Error('No active verification session. Please request a new code.');
      err.code = 'auth/session-expired';
      throw err;
    }

    // Real or mock Firebase OTP verification
    const credential = await authService.verifyOtp(activeConfirmation, otp);
    const uid = credential.user.uid;
    const phone = credential.user.phoneNumber || activeConfirmation.verificationId;

    if (isLogin) {
      // Login flow: Retrieve existing profile from Firestore
      let existingProfile = await userService.getUserProfile(uid);

      if (!existingProfile && phone) {
        // Fallback: lookup by phone number
        const lookup = await userService.checkUserExistsByPhone(phone);
        if (lookup.user) {
          existingProfile = lookup.user;
        }
      }

      if (!existingProfile) {
        const err: any = new Error('Account profile not found in marketplace. Please register first.');
        err.code = 'auth/user-not-found';
        throw err;
      }

      // Check account suspension
      if (existingProfile.accountStatus === 'suspended') {
        const err: any = new Error('This account has been suspended. Please contact customer care.');
        err.code = 'auth/account-suspended';
        throw err;
      }

      setUser(existingProfile);
      setFirebaseUser(credential.user);
      return existingProfile;
    } else {
      // Registration flow: Build clean verified profile and save to Firestore
      if (!registrationData) {
        throw new Error('Registration form details missing.');
      }

      const cleanPhone = registrationData.countryCode + registrationData.phoneNumber.replace(/\D/g, '');

      // Build verified profile adhering to specification
      const newProfile: UserProfile = {
        uid,
        fullName: registrationData.fullName.trim(),
        phoneNumber: cleanPhone,
        phoneVerified: true, // Server-verified via SMS OTP!
        email: registrationData.email ? registrationData.email.trim() : null,
        role: registrationData.role,
        accountStatus: registrationData.role === 'worker' ? 'pending' : 'active',
        workerVerificationStatus: registrationData.role === 'worker' ? 'pending' : 'not_required',
        skills: registrationData.role === 'worker' ? ['General Services'] : [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // Create profile in Firestore with UID
      await userService.createUserProfile(newProfile);

      setUser(newProfile);
      setFirebaseUser(credential.user);
      return newProfile;
    }
  };

  const signOutUser = async () => {
    await authService.signOut();
    setUser(null);
    setFirebaseUser(null);
    setConfirmationResult(null);
    window.confirmationResult = undefined;
    window.recaptchaVerifier = undefined;
    localStorage.removeItem(LOCAL_SESSION_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        loading,
        confirmationResult,
        setConfirmationResult,
        signOutUser,
        refreshProfile,
        verifyOtpAndComplete
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
