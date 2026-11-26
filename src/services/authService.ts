import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
  UserCredential,
  signOut as firebaseSignOut
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from './firebase';

declare global {
  interface Window {
    recaptchaVerifier?: RecaptchaVerifier;
    confirmationResult?: ConfirmationResult;
  }
}

// Development mock confirmation result for testing when live Firebase config is absent
class MockConfirmationResult implements ConfirmationResult {
  verificationId: string;
  private expectedOtp: string;
  private phoneNumber: string;
  private issuedAt: number;

  constructor(phoneNumber: string, expectedOtp = '123456') {
    this.verificationId = `mock_vid_${Date.now()}`;
    this.expectedOtp = expectedOtp;
    this.phoneNumber = phoneNumber;
    this.issuedAt = Date.now();
  }

  async confirm(verificationCode: string): Promise<UserCredential> {
    const elapsed = Date.now() - this.issuedAt;
    // Expire mock OTP after 5 minutes
    if (elapsed > 5 * 60 * 1000) {
      const err: any = new Error('Your OTP has expired. Please request a new code.');
      err.code = 'auth/code-expired';
      throw err;
    }

    if (verificationCode !== this.expectedOtp) {
      const err: any = new Error('Incorrect OTP. Please enter the correct verification code.');
      err.code = 'auth/invalid-verification-code';
      throw err;
    }

    const cleanNumber = this.phoneNumber.replace(/\D/g, '');
    const uid = `uid_${cleanNumber}`;

    const mockUser: any = {
      uid,
      phoneNumber: this.phoneNumber,
      displayName: `User ${cleanNumber.slice(-4)}`,
      email: null,
      emailVerified: false,
      isAnonymous: false,
      metadata: {},
      providerData: [{ providerId: 'phone', uid, phoneNumber: this.phoneNumber }],
      refreshToken: 'mock-refresh-token',
      tenantId: null,
      delete: async () => {},
      getIdToken: async () => 'mock-id-token',
      getIdTokenResult: async () => ({} as any),
      reload: async () => {},
      toJSON: () => ({})
    };

    return {
      user: mockUser,
      providerId: 'phone',
      operationType: 'signIn'
    };
  }
}

export const authService = {
  /**
   * Initialize and render Firebase reCAPTCHA
   */
  setupRecaptcha(containerId = 'recaptcha-container', invisible = true): RecaptchaVerifier {
    if (typeof window !== 'undefined' && window.recaptchaVerifier) {
      try {
        window.recaptchaVerifier.clear();
      } catch (e) {
        console.warn('reCAPTCHA clear note:', e);
      }
    }

    const verifier = new RecaptchaVerifier(auth, containerId, {
      size: invisible ? 'invisible' : 'normal',
      callback: () => {
        console.log('[reCAPTCHA] Solved successfully');
      },
      'expired-callback': () => {
        console.warn('[reCAPTCHA] Expired, needs re-verification');
      }
    });

    if (typeof window !== 'undefined') {
      window.recaptchaVerifier = verifier;
    }
    return verifier;
  },

  /**
   * Request real SMS OTP using Firebase Phone Authentication
   */
  async sendOtp(phoneNumber: string, containerId = 'recaptcha-container'): Promise<ConfirmationResult> {
    const cleanPhone = phoneNumber.trim();

    if (!isFirebaseConfigured()) {
      console.warn(
        '[Firebase Auth] Using development phone auth mode. In production, provide valid Firebase keys in .env'
      );
      // Simulate real carrier delay (50ms in testing)
      await new Promise(resolve => setTimeout(resolve, 50));
      const mockResult = new MockConfirmationResult(cleanPhone, '123456');
      if (typeof window !== 'undefined') {
        window.confirmationResult = mockResult;
      }
      return mockResult;
    }

    try {
      const appVerifier = this.setupRecaptcha(containerId, true);
      const confirmationResult = await signInWithPhoneNumber(auth, cleanPhone, appVerifier);
      if (typeof window !== 'undefined') {
        window.confirmationResult = confirmationResult;
      }
      return confirmationResult;
    } catch (error: any) {
      if (typeof window !== 'undefined' && window.recaptchaVerifier) {
        try {
          window.recaptchaVerifier.clear();
        } catch {
          // ignore
        }
      }
      throw error;
    }
  },

  /**
   * Verify the 6-digit OTP code against the Firebase ConfirmationResult
   */
  async verifyOtp(confirmationResult: ConfirmationResult, otp: string): Promise<UserCredential> {
    if (!confirmationResult) {
      const err: any = new Error('No active verification session. Please request a new OTP.');
      err.code = 'auth/session-expired';
      throw err;
    }

    return await confirmationResult.confirm(otp.trim());
  },

  /**
   * Register a user via the backend API
   */
  async registerUser(data: {
    fullName: string;
    phoneNumber: string;
    password?: string;
    role: 'customer' | 'worker';
    email?: string;
    skills?: string[];
    location?: string;
  }): Promise<{ success: boolean; message?: string; data?: any }> {
    const backendUrl = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) || 'http://localhost:8000/api';
    const cleanPhone = data.phoneNumber.replace(/\D/g, '').slice(-10);
    const endpoint = data.role === 'worker' ? `${backendUrl}/auth/register-worker` : `${backendUrl}/auth/register-customer`;
    const payload = data.role === 'worker' ? {
      full_name: data.fullName.trim(),
      phone_number: cleanPhone,
      password: data.password || '123456',
      confirm_password: data.password || '123456',
      service_categories: data.skills && data.skills.length > 0 ? data.skills : ['Plumber'],
      skills_description: (data.skills && data.skills.join(', ')) || 'Service worker',
      service_area: data.location || 'Coimbatore',
      experience_years: 2,
      email: data.email
    } : {
      full_name: data.fullName.trim(),
      phone_number: cleanPhone,
      password: data.password || '123456',
      confirm_password: data.password || '123456',
      address: data.location || 'Coimbatore, Tamil Nadu',
      city: data.location || 'Coimbatore',
      email: data.email
    };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(result.detail || 'Registration failed.');
    }
    return { success: true, message: 'Registration successful', data: result };
  },

  /**
   * Sign out current user
   */
  async signOut(): Promise<void> {
    if (isFirebaseConfigured()) {
      await firebaseSignOut(auth);
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('taskstream_auth_session');
      localStorage.removeItem('taskstream_active_auth_profile');
    }
  },

  /**
   * Parse Firebase Error codes into user-friendly strings
   */
  mapErrorMessage(error: any, isTamil = false): string {
    const code = error?.code || '';

    switch (code) {
      case 'auth/invalid-verification-code':
        return isTamil
          ? 'தவறான OTP. சரியான சரிபார்ப்புக் குறியீட்டை உள்ளிடவும்.'
          : 'Incorrect OTP. Please enter the correct verification code.';
      case 'auth/code-expired':
        return isTamil
          ? 'உங்கள் OTP காலாவதியாகிவிட்டது. புதிய குறியீட்டைக் கோரவும்.'
          : 'Your OTP has expired. Please request a new code.';
      case 'auth/session-expired':
        return isTamil
          ? 'சரிபார்ப்பு அமர்வு முடிந்துவிட்டது. தயவுசெய்து புதிய OTP-ஐக் கோரவும்.'
          : 'Your verification session has expired. Please request a new code.';
      case 'auth/invalid-phone-number':
        return isTamil
          ? 'செல்லாத தொலைபேசி எண். சர்வதேச வடிவமைப்பில் உள்ளிடவும் (எ.கா. +91 9876543210).'
          : 'Invalid phone number. Please enter a valid number (e.g. +91 9876543210).';
      case 'auth/quota-exceeded':
        return isTamil
          ? 'இன்றைய SMS வரம்பு முடிந்தது. அங்கீகரிக்கப்பட்ட சோதனை எண்ணைப் பயன்படுத்தவும்.'
          : 'SMS quota exceeded for this Firebase project. Test using registered test numbers.';
      case 'auth/too-many-requests':
        return isTamil
          ? 'பல முயற்சிகள் காரணமாக தடுக்கப்பட்டது. சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.'
          : 'Too many attempts from this device. Please wait a few moments before trying again.';
      case 'auth/captcha-check-failed':
        return isTamil
          ? 'reCAPTCHA சரிபார்ப்பு தோல்வியடைந்தது. பக்கத்தை புதுப்பிக்கவும்.'
          : 'reCAPTCHA verification failed. Please refresh the page.';
      case 'auth/network-request-failed':
        return isTamil
          ? 'பிணையப் பிழை. உங்கள் இணைய இணைப்பைச் சரிபார்க்கவும்.'
          : 'Network disconnected. Please check your internet connection.';
      default:
        return error?.message || (isTamil ? 'அங்கீகாரப் பிழை ஏற்பட்டது.' : 'Authentication error occurred.');
    }
  }
};

export const registerUser = authService.registerUser.bind(authService);
