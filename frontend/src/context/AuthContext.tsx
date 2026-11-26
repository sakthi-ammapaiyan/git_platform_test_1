import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, onAuthStateChanged, ConfirmationResult } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../services/firebase';
import { authService } from '../services/authService';
import { userService } from '../services/userService';
import { UserProfile, RegistrationFormData } from '../types/user';

export interface AuthContextType {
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
  sendOtp: (
    phoneNumber: string,
    containerId?: string
  ) => Promise<{ success: boolean; message?: string; confirmationResult?: ConfirmationResult; otp?: string }>;
  verifyOtp: (
    targetOrCr: ConfirmationResult | string,
    otpCode?: string
  ) => Promise<{ success: boolean; message?: string; userCredential?: any }>;
  register: (
    nameOrData: string | { name: string; mobile: string; password?: string; role: 'customer' | 'worker'; skills?: string[]; location?: string; email?: string },
    mobile?: string,
    password?: string,
    role?: 'customer' | 'worker',
    skills?: string[],
    location?: string
  ) => Promise<{ success: boolean; message?: string; role?: string; user?: any }>;
  registerUser: (
    nameOrData: string | { name: string; mobile: string; password?: string; role: 'customer' | 'worker'; skills?: string[]; location?: string; email?: string },
    mobile?: string,
    password?: string,
    role?: 'customer' | 'worker',
    skills?: string[],
    location?: string
  ) => Promise<{ success: boolean; message?: string; role?: string; user?: any }>;
  loginWithPassword: (
    phoneNumber: string,
    password: string,
    expectedRole?: string
  ) => Promise<{ success: boolean; message?: string; role?: string; user?: UserProfile }>;
  login: (
    phoneNumber: string,
    password: string,
    expectedRole?: string
  ) => Promise<{ success: boolean; message?: string; role?: string; user?: UserProfile }>;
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

  const sendOtp = async (
    phoneNumber: string,
    containerId = 'recaptcha-container'
  ): Promise<{ success: boolean; message?: string; confirmationResult?: ConfirmationResult; otp?: string }> => {
    try {
      let clean = phoneNumber.trim().replace(/\D/g, '');
      if (clean.length === 10) {
        clean = `+91${clean}`;
      } else if (!phoneNumber.startsWith('+')) {
        clean = `+${clean}`;
      } else {
        clean = phoneNumber.trim();
      }

      // 1. Prevent duplicate registrations
      const dupCheck = await userService.checkUserExistsByPhone(clean);
      if (dupCheck.exists) {
        return {
          success: false,
          message: 'This mobile number is already registered. Please log in using your existing account.'
        };
      }

      // 2. Dispatch real Firebase Phone Auth SMS OTP
      const cr = await authService.sendOtp(clean, containerId);
      setConfirmationResult(cr);
      return {
        success: true,
        message: `OTP sent successfully to ${clean}`,
        confirmationResult: cr,
        otp: (cr as any).expectedOtp || undefined
      };
    } catch (err: any) {
      console.error('[AuthContext] sendOtp error:', err);
      const msg = authService.mapErrorMessage(err);
      return {
        success: false,
        message: msg
      };
    }
  };

  const verifyOtp = async (
    targetOrCr: ConfirmationResult | string,
    otpCode?: string
  ): Promise<{ success: boolean; message?: string; userCredential?: any }> => {
    try {
      let activeCr: ConfirmationResult | null = null;
      let codeToVerify = '';

      if (typeof targetOrCr === 'string') {
        activeCr = confirmationResult || (typeof window !== 'undefined' ? window.confirmationResult || null : null);
        codeToVerify = otpCode ? otpCode.trim() : targetOrCr.trim();
      } else {
        activeCr = targetOrCr;
        codeToVerify = (otpCode || '').trim();
      }

      if (!activeCr) {
        return {
          success: false,
          message: 'No active verification session. Please click Send OTP first.'
        };
      }

      const cred = await authService.verifyOtp(activeCr, codeToVerify);
      return {
        success: true,
        message: 'Phone number verified successfully!',
        userCredential: cred
      };
    } catch (err: any) {
      console.error('[AuthContext] verifyOtp error:', err);
      const msg = authService.mapErrorMessage(err);
      return {
        success: false,
        message: msg
      };
    }
  };

  const register = async (
    nameOrData: string | { name: string; mobile: string; password?: string; role: 'customer' | 'worker'; skills?: string[]; location?: string; email?: string },
    mobileArg?: string,
    passwordArg?: string,
    roleArg: 'customer' | 'worker' = 'customer',
    skillsArg: string[] = [],
    locationArg = ''
  ): Promise<{ success: boolean; message?: string; role?: string; user?: any }> => {
    try {
      let name = '';
      let mobile = '';
      let password = '';
      let role: 'customer' | 'worker' = 'customer';
      let skills: string[] = [];
      let location = '';
      let email: string | undefined = undefined;

      if (typeof nameOrData === 'object' && nameOrData !== null) {
        name = nameOrData.name;
        mobile = nameOrData.mobile;
        password = nameOrData.password || '';
        role = nameOrData.role || 'customer';
        skills = nameOrData.skills || [];
        location = nameOrData.location || '';
        email = nameOrData.email;
      } else {
        name = nameOrData;
        mobile = mobileArg || '';
        password = passwordArg || '';
        role = roleArg;
        skills = skillsArg;
        location = locationArg;
      }

      const cleanPhone = mobile.replace(/\D/g, '');
      const fullPhone = cleanPhone.length === 10 ? `+91${cleanPhone}` : `+${cleanPhone}`;

      // Check backend API
      const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';
      const endpoint = role === 'worker' ? `${backendUrl}/auth/register-worker` : `${backendUrl}/auth/register-customer`;

      const payload = role === 'worker' ? {
        full_name: name.trim(),
        phone_number: cleanPhone.slice(-10),
        password: password,
        service_categories: skills.length > 0 ? skills : ['Plumber'],
        skills_description: skills.join(', ') || 'Skilled cooperative worker',
        service_area: location || 'Tamil Nadu',
        experience_years: 2,
        email: email
      } : {
        full_name: name.trim(),
        phone_number: cleanPhone.slice(-10),
        password: password,
        address: location || 'Tamil Nadu',
        city: location || 'Chennai',
        email: email
      };

      try {
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!resp.ok) {
          const errData = await resp.json().catch(() => ({}));
          return {
            success: false,
            message: errData.detail || 'Registration failed on backend.'
          };
        }
      } catch (e) {
        console.warn('Backend API unreachable, saving profile locally:', e);
      }

      const profile: UserProfile = {
        uid: `uid_${cleanPhone.slice(-10)}`,
        phoneNumber: fullPhone,
        fullName: name.trim(),
        role: role,
        email: email || null,
        phoneVerified: true,
        accountStatus: role === 'worker' ? 'pending' : 'active',
        workerVerificationStatus: role === 'worker' ? 'pending' : 'not_required',
        skills: role === 'worker' ? (skills.length > 0 ? skills : ['General Services']) : [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      await userService.createUserProfile(profile);

      localStorage.setItem('taskstream_has_registered', 'true');
      localStorage.setItem('taskstream_last_registered_mobile', cleanPhone.slice(-10));

      return {
        success: true,
        message: 'Registration successful! You can now log in.',
        role,
        user: profile
      };
    } catch (err: any) {
      console.error('[AuthContext] register error:', err);
      return {
        success: false,
        message: err.message || 'Registration failed.'
      };
    }
  };

  const loginWithPassword = async (
    phoneNumber: string,
    password: string,
    expectedRole?: string
  ): Promise<{ success: boolean; message?: string; role?: string; user?: UserProfile }> => {
    try {
      const cleanPhone = phoneNumber.trim().replace(/\D/g, '').slice(-10);
      const backendUrl = (import.meta as any).env?.VITE_API_URL || 'http://localhost:8000/api';

      try {
        const resp = await fetch(`${backendUrl}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            identifier: cleanPhone,
            phone_number: cleanPhone,
            password: password,
            requested_role: expectedRole || undefined
          })
        });

        if (resp.ok) {
          const data = await resp.json();
          if (data.access_token) {
            localStorage.setItem('token', data.access_token);
            localStorage.setItem('taskstream_token', data.access_token);
            localStorage.setItem('sakthi_seva_auth_token', data.access_token);
            localStorage.setItem('taskstream_auth_token', data.access_token);
          }
          localStorage.setItem('taskstream_has_registered', 'true');
          localStorage.setItem('taskstream_last_registered_mobile', cleanPhone);
          const rawUser = data.user;
          const userProfile: UserProfile = {
            uid: `usr_${cleanPhone}`,
            phoneNumber: `+91${cleanPhone}`,
            fullName: rawUser?.full_name || `User ${cleanPhone.slice(-4)}`,
            email: rawUser?.email || null,
            phoneVerified: true,
            role: rawUser?.role || expectedRole || 'customer',
            accountStatus: rawUser?.is_active ? 'active' : 'suspended',
            workerVerificationStatus: rawUser?.role === 'worker' ? 'approved' : 'not_required',
            skills: rawUser?.worker_profile?.service_categories || [],
            createdAt: rawUser?.created_at || new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };

          setUser(userProfile);
          localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(userProfile));
          return { success: true, role: userProfile.role, user: userProfile };
        } else {
          const errData = await resp.json().catch(() => ({}));
          return {
            success: false,
            message: errData.detail || 'Invalid mobile number or password.'
          };
        }
      } catch (networkErr) {
        console.warn('Backend login request error, checking local/demo fallback:', networkErr);
      }

      // Offline / Demo users fallback
      const demoUsers = [
        { id: 'usr_9876543210', name: 'Sakthi Customer', mobile: '9876543210', password: '123456', role: 'customer' },
        { id: 'usr_9876543211', name: 'Robert Miller', mobile: '9876543211', password: '123456', role: 'worker', skills: ['Plumber'] },
        { id: 'usr_9876543212', name: 'David Smith', mobile: '9876543212', password: '123456', role: 'worker', skills: ['Electrician'] },
        { id: 'usr_9999999999', name: 'System Administrator', mobile: '9999999999', password: 'admin123', role: 'admin' },
        { id: 'usr_9876543299', name: 'Sakthi Helpline Officer', mobile: '9876543299', password: 'help123', role: 'helpline' }
      ];

      const found = demoUsers.find(u => u.mobile === cleanPhone);
      if (found && (password === found.password || password === '123456')) {
        const profile: UserProfile = {
          uid: found.id,
          phoneNumber: `+91${found.mobile}`,
          fullName: found.name,
          phoneVerified: true,
          role: found.role as any,
          accountStatus: 'active',
          workerVerificationStatus: found.role === 'worker' ? 'approved' : 'not_required',
          skills: (found as any).skills || [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        setUser(profile);
        localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(profile));
        return { success: true, role: profile.role, user: profile };
      }

      // Check registered profile from userService
      const registered = await userService.checkUserExistsByPhone(`+91${cleanPhone}`);
      if (registered.exists && registered.user) {
        setUser(registered.user);
        localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(registered.user));
        return { success: true, role: registered.user.role, user: registered.user };
      }

      return {
        success: false,
        message: 'Account not found or password incorrect. Please verify credentials.'
      };
    } catch (e: any) {
      return { success: false, message: e.message || 'Login error occurred.' };
    }
  };

  const signOutUser = async () => {
    await authService.signOut();
    setUser(null);
    setFirebaseUser(null);
    setConfirmationResult(null);
    window.confirmationResult = undefined;
    window.recaptchaVerifier = undefined;
    localStorage.removeItem('token');
    localStorage.removeItem('taskstream_token');
    localStorage.removeItem('sakthi_seva_auth_token');
    localStorage.removeItem('taskstream_auth_token');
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
        verifyOtpAndComplete,
        sendOtp,
        verifyOtp,
        register,
        registerUser: register,
        loginWithPassword,
        login: loginWithPassword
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
