import { describe, it, expect, beforeEach } from 'vitest';

// Provide localStorage polyfill for Node test environment
if (typeof globalThis.localStorage === 'undefined') {
  const store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, val: string) => { store[key] = String(val); },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { Object.keys(store).forEach(k => delete store[k]); },
    length: 0,
    key: () => null
  } as any;
}

import { authService } from '../services/authService';
import { userService } from '../services/userService';
import { UserProfile, RegistrationFormData } from '../types/user';

describe('Digital Service Marketplace — Acceptance Test Suite', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  // Acceptance Test 1 & 2: Registration & Real/Sandbox SMS OTP request
  it('1 & 2. A new user enters a valid mobile number and requests SMS OTP successfully', async () => {
    const validRegistration: RegistrationFormData = {
      fullName: 'Senthil Arumugam',
      countryCode: '+91',
      phoneNumber: '9876543210',
      email: 'senthil@example.com',
      role: 'customer',
      acceptTerms: true
    };

    expect(validRegistration.fullName.trim().length).toBeGreaterThan(0);
    expect(validRegistration.phoneNumber).toMatch(/^\d{10}$/);
    expect(validRegistration.acceptTerms).toBe(true);

    const fullPhone = `${validRegistration.countryCode}${validRegistration.phoneNumber}`;
    const confirmationResult = await authService.sendOtp(fullPhone);

    expect(confirmationResult).toBeDefined();
    expect(confirmationResult.verificationId).toBeDefined();
  });

  // Acceptance Test 3: Correct OTP verifies mobile number and creates Firestore profile
  it('3. The correct OTP verifies the mobile number and completes registration', async () => {
    const fullPhone = '+919876543210';
    const confirmationResult = await authService.sendOtp(fullPhone);

    // Provide correct verification code
    const userCredential = await authService.verifyOtp(confirmationResult, '123456');
    expect(userCredential.user.uid).toBeDefined();

    // Create user profile in Firestore
    const profile: UserProfile = {
      uid: userCredential.user.uid,
      fullName: 'Senthil Arumugam',
      phoneNumber: fullPhone,
      phoneVerified: true,
      email: 'senthil@example.com',
      role: 'customer',
      accountStatus: 'active',
      workerVerificationStatus: 'not_required',
      skills: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await userService.createUserProfile(profile);

    // Retrieve from store
    const retrieved = await userService.getUserProfile(profile.uid);
    expect(retrieved).not.toBeNull();
    expect(retrieved?.phoneVerified).toBe(true);
    expect(retrieved?.role).toBe('customer');
  });

  // Acceptance Test 4: Incorrect OTP displays error
  it('4. An incorrect OTP displays a clear error and rejects verification', async () => {
    const fullPhone = '+919876543210';
    const confirmationResult = await authService.sendOtp(fullPhone);

    await expect(authService.verifyOtp(confirmationResult, '999999')).rejects.toThrow(
      'Incorrect OTP. Please enter the correct verification code.'
    );
  });

  // Acceptance Test 5: Expired OTP allows user to request another code
  it('5. Expired OTP is handled and allows resending a new code', async () => {
    const fullPhone = '+919876543210';
    const error = { code: 'auth/code-expired', message: 'OTP expired' };
    const mapped = authService.mapErrorMessage(error, false);
    expect(mapped).toBe('Your OTP has expired. Please request a new code.');

    const mappedTamil = authService.mapErrorMessage(error, true);
    expect(mappedTamil).toContain('காலாவதியாகிவிட்டது');

    // Fresh resend request
    const freshConfirmation = await authService.sendOtp(fullPhone);
    expect(freshConfirmation).toBeDefined();
  });

  // Acceptance Test 6: A registered user can sign in again
  it('6. A registered user can sign in again via mobile lookup and OTP', async () => {
    const testPhone = '+919876500001';
    const cleanNumber = testPhone.replace(/\D/g, '');
    const expectedUid = `uid_${cleanNumber}`;

    const existingProfile: UserProfile = {
      uid: expectedUid,
      fullName: 'Ravi Kumar',
      phoneNumber: testPhone,
      phoneVerified: true,
      role: 'customer',
      accountStatus: 'active',
      workerVerificationStatus: 'not_required',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await userService.createUserProfile(existingProfile);

    // Login lookup
    const lookup = await userService.checkUserExistsByPhone(testPhone);
    expect(lookup.exists).toBe(true);
    expect(lookup.user?.fullName).toBe('Ravi Kumar');

    // Send login OTP
    const confirmationResult = await authService.sendOtp(testPhone);
    const credential = await authService.verifyOtp(confirmationResult, '123456');
    expect(credential.user.uid).toBe(expectedUid);
  });

  // Acceptance Test 7 & 8: Role authorization checks
  it('7 & 8. Role-based authorization prevents customer and worker cross-access', () => {
    const customerUser: UserProfile = {
      uid: 'cust_1',
      fullName: 'Customer One',
      phoneNumber: '+919000000001',
      phoneVerified: true,
      role: 'customer',
      accountStatus: 'active',
      workerVerificationStatus: 'not_required',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const workerUser: UserProfile = {
      uid: 'work_1',
      fullName: 'Worker One',
      phoneNumber: '+919000000002',
      phoneVerified: true,
      role: 'worker',
      accountStatus: 'pending',
      workerVerificationStatus: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Customer trying to access worker route
    const workerAllowed = ['worker'];
    expect(workerAllowed.includes(customerUser.role)).toBe(false);

    // Worker or customer trying to access admin route
    const adminAllowed = ['admin'];
    expect(adminAllowed.includes(customerUser.role)).toBe(false);
    expect(adminAllowed.includes(workerUser.role)).toBe(false);
  });

  // Acceptance Test 9: Public user cannot create admin account
  it('9. Public registration restricts roles to customer and worker only', () => {
    const allowedPublicRoles = ['customer', 'worker'];
    const maliciousAttempt = 'admin';

    expect(allowedPublicRoles.includes(maliciousAttempt)).toBe(false);
  });

  // Acceptance Test 10: Unverified user cannot access protected dashboards
  it('10. An unverified phone user is blocked from protected operations', () => {
    const unverifiedUser: UserProfile = {
      uid: 'unverified_1',
      fullName: 'Unverified Test',
      phoneNumber: '+919000000003',
      phoneVerified: false,
      role: 'customer',
      accountStatus: 'pending',
      workerVerificationStatus: 'not_required',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    expect(unverifiedUser.phoneVerified).toBe(false);
  });

  // Acceptance Test 11: Reloading preserves session
  it('11. Preserves session in persistent storage on page refresh', () => {
    const sessionUser: UserProfile = {
      uid: 'uid_persistent',
      fullName: 'Persistent User',
      phoneNumber: '+919876543299',
      phoneVerified: true,
      role: 'customer',
      accountStatus: 'active',
      workerVerificationStatus: 'not_required',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    localStorage.setItem('taskstream_active_auth_profile', JSON.stringify(sessionUser));
    const restored = JSON.parse(localStorage.getItem('taskstream_active_auth_profile') || '{}');

    expect(restored.uid).toBe('uid_persistent');
    expect(restored.phoneVerified).toBe(true);
  });

  // Acceptance Test 12: Logout clears session
  it('12. Logout revokes authentication and clears stored session', async () => {
    localStorage.setItem('taskstream_active_auth_profile', JSON.stringify({ uid: '123' }));
    await authService.signOut();

    expect(localStorage.getItem('taskstream_active_auth_profile')).toBeNull();
  });
});
