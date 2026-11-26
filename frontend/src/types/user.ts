export type UserRole = 'customer' | 'worker' | 'admin' | 'helpline';

export type AccountStatus = 'pending' | 'active' | 'suspended';

export type WorkerVerificationStatus = 'not_required' | 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  uid: string;
  fullName: string;
  phoneNumber: string; // E.164 standard, e.g. +919876543210
  phoneVerified: boolean;
  email?: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  workerVerificationStatus: WorkerVerificationStatus;
  skills?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RegistrationFormData {
  fullName: string;
  countryCode: string;
  phoneNumber: string;
  email?: string;
  role: 'customer' | 'worker';
  acceptTerms: boolean;
}

export interface OtpVerificationState {
  phoneNumber: string;
  maskedPhoneNumber: string;
  isLogin: boolean;
  registrationData?: RegistrationFormData;
  targetRole?: UserRole;
}
