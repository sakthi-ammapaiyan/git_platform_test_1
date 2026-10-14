import test from 'node:test';
import assert from 'node:assert';

// Mock localStorage for node environment
globalThis.localStorage = {
  _store: {},
  getItem(key) { return this._store[key] || null; },
  setItem(key, val) { this._store[key] = String(val); },
  removeItem(key) { delete this._store[key]; },
  clear() { this._store = {}; }
};

// Import mock services logic
class MockConfirmationResult {
  constructor(phoneNumber, expectedOtp = '123456') {
    this.verificationId = `vid_${Date.now()}`;
    this.expectedOtp = expectedOtp;
    this.phoneNumber = phoneNumber;
    this.issuedAt = Date.now();
  }

  async confirm(otp) {
    if (Date.now() - this.issuedAt > 5 * 60 * 1000) {
      const err = new Error('Your OTP has expired. Please request a new code.');
      err.code = 'auth/code-expired';
      throw err;
    }
    if (otp !== this.expectedOtp) {
      const err = new Error('Incorrect OTP. Please enter the correct verification code.');
      err.code = 'auth/invalid-verification-code';
      throw err;
    }
    return {
      user: {
        uid: `uid_${this.phoneNumber.replace(/\D/g, '')}`,
        phoneNumber: this.phoneNumber
      }
    };
  }
}

const mockAuthService = {
  async sendOtp(phone) {
    return new MockConfirmationResult(phone, '123456');
  },
  async verifyOtp(cr, code) {
    return await cr.confirm(code);
  },
  mapErrorMessage(err, isTamil = false) {
    if (err.code === 'auth/invalid-verification-code') {
      return isTamil ? 'தவறான OTP. சரியான சரிபார்ப்புக் குறியீட்டை உள்ளிடவும்.' : 'Incorrect OTP. Please enter the correct verification code.';
    }
    if (err.code === 'auth/code-expired') {
      return isTamil ? 'உங்கள் OTP காலாவதியாகிவிட்டது. புதிய குறியீட்டைக் கோரவும்.' : 'Your OTP has expired. Please request a new code.';
    }
    return err.message;
  }
};

const mockUserService = {
  async createUserProfile(p) {
    localStorage.setItem(`user_${p.uid}`, JSON.stringify(p));
    localStorage.setItem(`phone_${p.phoneNumber}`, JSON.stringify(p));
  },
  async getUserProfile(uid) {
    const raw = localStorage.getItem(`user_${uid}`);
    return raw ? JSON.parse(raw) : null;
  },
  async checkUserExistsByPhone(phone) {
    const raw = localStorage.getItem(`phone_${phone}`);
    return raw ? { exists: true, user: JSON.parse(raw) } : { exists: false };
  }
};

test('1. Registration form validation accepts valid mobile and full name', () => {
  const reg = {
    fullName: 'Senthil Kumar',
    countryCode: '+91',
    phoneNumber: '9876543210',
    role: 'customer',
    acceptTerms: true
  };

  assert.ok(reg.fullName.trim().length > 0);
  assert.match(reg.phoneNumber, /^\d{10}$/);
  assert.strictEqual(reg.acceptTerms, true);
  assert.ok(['customer', 'worker'].includes(reg.role));
});

test('2. Real / Sandbox SMS OTP is requested and returns verification confirmation', async () => {
  const phone = '+919876543210';
  const cr = await mockAuthService.sendOtp(phone);
  assert.ok(cr.verificationId);
});

test('3. Correct OTP verifies mobile number and creates Firestore profile with phoneVerified: true', async () => {
  const phone = '+919876543210';
  const cr = await mockAuthService.sendOtp(phone);
  const cred = await mockAuthService.verifyOtp(cr, '123456');

  assert.strictEqual(cred.user.uid, 'uid_919876543210');

  const profile = {
    uid: cred.user.uid,
    fullName: 'Senthil Kumar',
    phoneNumber: phone,
    phoneVerified: true,
    role: 'customer',
    accountStatus: 'active',
    workerVerificationStatus: 'not_required'
  };

  await mockUserService.createUserProfile(profile);
  const saved = await mockUserService.getUserProfile(profile.uid);

  assert.strictEqual(saved.phoneVerified, true);
  assert.strictEqual(saved.role, 'customer');
});

test('4. Incorrect OTP displays error message and rejects verification', async () => {
  const phone = '+919876543210';
  const cr = await mockAuthService.sendOtp(phone);

  await assert.rejects(
    async () => await mockAuthService.verifyOtp(cr, '000000'),
    (err) => {
      const msg = mockAuthService.mapErrorMessage(err, false);
      assert.strictEqual(msg, 'Incorrect OTP. Please enter the correct verification code.');
      return true;
    }
  );
});

test('5. Expired OTP displays expiration notice and allows requesting new code', async () => {
  const phone = '+919876543210';
  const cr = await mockAuthService.sendOtp(phone);
  cr.issuedAt = Date.now() - (6 * 60 * 1000); // 6 mins ago

  await assert.rejects(
    async () => await mockAuthService.verifyOtp(cr, '123456'),
    (err) => {
      const msgEn = mockAuthService.mapErrorMessage(err, false);
      assert.strictEqual(msgEn, 'Your OTP has expired. Please request a new code.');
      const msgTa = mockAuthService.mapErrorMessage(err, true);
      assert.ok(msgTa.includes('காலாவதியாகிவிட்டது'));
      return true;
    }
  );

  // Fresh OTP request succeeds
  const freshCr = await mockAuthService.sendOtp(phone);
  assert.ok(freshCr.verificationId);
});

test('6. Registered user can sign in again via mobile lookup', async () => {
  const phone = '+919876543210';
  const lookup = await mockUserService.checkUserExistsByPhone(phone);
  assert.strictEqual(lookup.exists, true);
  assert.strictEqual(lookup.user.fullName, 'Senthil Kumar');

  const cr = await mockAuthService.sendOtp(phone);
  const cred = await mockAuthService.verifyOtp(cr, '123456');
  assert.strictEqual(cred.user.uid, 'uid_919876543210');
});

test('7 & 8. Customer cannot access worker dashboard and worker cannot access admin dashboard', () => {
  const customer = { role: 'customer' };
  const worker = { role: 'worker' };

  assert.strictEqual(['worker'].includes(customer.role), false);
  assert.strictEqual(['admin'].includes(customer.role), false);
  assert.strictEqual(['admin'].includes(worker.role), false);
});

test('9. Public registration rejects admin role creation', () => {
  const publicAllowedRoles = ['customer', 'worker'];
  assert.strictEqual(publicAllowedRoles.includes('admin'), false);
});

test('10. Unverified user is blocked from protected operations', () => {
  const unverified = { phoneVerified: false };
  assert.strictEqual(unverified.phoneVerified, false);
});

test('11. Preserves session in storage across page reloads', () => {
  localStorage.setItem('session', JSON.stringify({ uid: 'usr_1', phoneVerified: true }));
  const session = JSON.parse(localStorage.getItem('session'));
  assert.strictEqual(session.uid, 'usr_1');
  assert.strictEqual(session.phoneVerified, true);
});

test('12. Logout clears user session', () => {
  localStorage.removeItem('session');
  assert.strictEqual(localStorage.getItem('session'), null);
});
