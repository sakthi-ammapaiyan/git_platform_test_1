/**
 * Indian Mobile Number Validation & Normalization Utility
 * Strictly adheres to the Indian National Numbering Plan (NNP)
 * 
 * Rules:
 * 1. Must contain exactly 10 digits after normalization.
 * 2. The first digit must be 6, 7, 8, or 9.
 * 3. Supports optional country code +91 (as well as 91 and leading 0 trunk code).
 * 4. Permitted formatting characters (spaces, hyphens, parentheses) are stripped.
 * 5. Rejects letters, illegal special characters, invalid lengths, and invalid starting digits.
 * 6. Rejects common dummy / test numbers (e.g. 0000000000, 1111111111, 2222222222, 1234567890, 9876543210).
 */

export const COMMON_DUMMY_NUMBERS = new Set<string>([
  '0000000000',
  '1111111111',
  '2222222222',
  '3333333333',
  '4444444444',
  '5555555555',
  '6666666666',
  '7777777777',
  '8888888888',
  '9999999999',
  '1234567890',
  '0123456789',
  '9876543210',
  '0987654321',
  '1122334455',
  '1212121212'
]);

export interface PhoneValidationResult {
  isValid: boolean;
  normalized: string;
  error: string;
}

export function validateIndianMobile(phoneRaw: string | undefined | null): PhoneValidationResult {
  const defaultError = 'Enter a valid 10-digit Indian mobile number.';

  if (!phoneRaw || typeof phoneRaw !== 'string') {
    return { isValid: false, normalized: '', error: defaultError };
  }

  const trimmed = phoneRaw.trim();
  if (!trimmed) {
    return { isValid: false, normalized: '', error: defaultError };
  }

  // Reject invalid characters: letters, symbols outside +, -, (, ), spaces
  if (/[^\d\s\+\-\(\)]/.test(trimmed)) {
    return { isValid: false, normalized: '', error: defaultError };
  }

  // Strip permitted formatting
  let clean = trimmed.replace(/[\s\-\(\)]/g, '');

  // Handle + prefix
  if (clean.includes('+')) {
    if (!clean.startsWith('+') || (clean.match(/\+/g) || []).length > 1 || !clean.startsWith('+91')) {
      return { isValid: false, normalized: '', error: defaultError };
    }
    clean = clean.slice(3); // Remove '+91'
  } else {
    // 12-digit format with 91 prefix
    if (clean.startsWith('91') && clean.length === 12) {
      clean = clean.slice(2);
    }
    // 11-digit format with leading 0 trunk code
    else if (clean.startsWith('0') && clean.length === 11) {
      clean = clean.slice(1);
    }
  }

  // Must be exactly 10 digits
  if (!/^\d{10}$/.test(clean)) {
    return { isValid: false, normalized: '', error: defaultError };
  }

  // First digit must be 6, 7, 8, or 9
  if (!['6', '7', '8', '9'].includes(clean[0])) {
    return { isValid: false, normalized: '', error: defaultError };
  }

  // Reject dummy numbers and all repetitive single-digit numbers
  if (COMMON_DUMMY_NUMBERS.has(clean) || new Set(clean.split('')).size === 1) {
    return { isValid: false, normalized: '', error: defaultError };
  }

  return {
    isValid: true,
    normalized: clean,
    error: ''
  };
}
