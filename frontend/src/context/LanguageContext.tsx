import React, { createContext, useContext, useState, ReactNode } from 'react';

export type Language = 'en' | 'ta';

export interface Translations {
  appName: string;
  tagline: string;
  login: string;
  register: string;
  logout: string;
  dashboard: string;
  home: string;
  switchLang: string;
  
  // Login Page
  loginTitle: string;
  loginSubtitle: string;
  mobileLabel: string;
  mobilePlaceholder: string;
  continueBtn: string;
  newUserPrompt: string;
  createAccountLink: string;
  phoneRequired: string;
  invalidPhone: string;
  accountNotFound: string;

  // Register Page
  registerTitle: string;
  registerSubtitle: string;
  fullNameLabel: string;
  fullNamePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  roleLabel: string;
  customerRole: string;
  customerDesc: string;
  workerRole: string;
  workerDesc: string;
  acceptTerms: string;
  termsLink: string;
  sendOtpBtn: string;
  alreadyHaveAccount: string;
  nameRequired: string;
  termsRequired: string;
  duplicateAccount: string;

  // OTP Verification
  verifyOtpTitle: string;
  verifyOtpSubtitle: string;
  verifyOtpBtn: string;
  resendOtpBtn: string;
  resendIn: string;
  seconds: string;
  changeNumber: string;
  incorrectOtp: string;
  expiredOtp: string;
  quotaExceeded: string;
  tooManyRequests: string;
  networkError: string;
  otpRequired: string;

  // Dashboards
  customerDashboardTitle: string;
  workerDashboardTitle: string;
  adminDashboardTitle: string;
  verifiedPhoneBadge: string;
  pendingApprovalBadge: string;
  approvedBadge: string;
  workerPendingNotice: string;
  workerPendingDesc: string;
  suspendedNotice: string;
  suspendedDesc: string;
  statusActive: string;
  statusPending: string;
  statusSuspended: string;
}

const translations: Record<Language, Translations> = {
  en: {
    appName: 'TaskStream',
    tagline: 'Secure Digital Service Marketplace',
    login: 'Login',
    register: 'Register',
    logout: 'Sign Out',
    dashboard: 'Dashboard',
    home: 'Home',
    switchLang: 'தமிழ்',

    // Login
    loginTitle: 'Secure Mobile Sign In',
    loginSubtitle: 'Enter your registered mobile number to receive a verified SMS OTP.',
    mobileLabel: 'Mobile Phone Number',
    mobilePlaceholder: '98765 43210',
    continueBtn: 'Continue to SMS OTP',
    newUserPrompt: 'New to TaskStream?',
    createAccountLink: 'Register as New User',
    phoneRequired: 'Please enter your mobile phone number.',
    invalidPhone: 'Please enter a valid 10-digit mobile number.',
    accountNotFound: 'No registered account found with this mobile number. Please register first.',

    // Register
    registerTitle: 'Create Verified Account',
    registerSubtitle: 'Register with your mobile number and real-time SMS OTP verification.',
    fullNameLabel: 'Full Legal Name',
    fullNamePlaceholder: 'e.g. Sakthi Kumar',
    emailLabel: 'Email Address (Optional)',
    emailPlaceholder: 'you@example.com',
    roleLabel: 'Select Your Marketplace Role',
    customerRole: 'Customer',
    customerDesc: 'Book trusted home services, electricians, plumbers & painters.',
    workerRole: 'Service Worker',
    workerDesc: 'Offer your trade skills, receive customer requests & earn daily.',
    acceptTerms: 'I accept the Platform Terms of Service and Privacy Policy',
    termsLink: 'Terms of Service',
    sendOtpBtn: 'Send Real-Time SMS OTP',
    alreadyHaveAccount: 'Already have an account?',
    nameRequired: 'Full name is required.',
    termsRequired: 'You must agree to the Terms of Service to continue.',
    duplicateAccount: 'An account is already registered with this mobile number. Please sign in.',

    // OTP
    verifyOtpTitle: 'Verify SMS Code',
    verifyOtpSubtitle: 'Enter the 6-digit real-time verification code sent to',
    verifyOtpBtn: 'Verify OTP & Continue',
    resendOtpBtn: 'Resend SMS OTP',
    resendIn: 'Resend code in',
    seconds: 'seconds',
    changeNumber: 'Change Mobile Number',
    incorrectOtp: 'Incorrect OTP. Please enter the correct verification code.',
    expiredOtp: 'Your OTP has expired. Please request a new code.',
    quotaExceeded: 'SMS quota exceeded for today. Please test using an authorized number.',
    tooManyRequests: 'Too many attempts. Please wait a moment before trying again.',
    networkError: 'Network error. Please check your internet connection.',
    otpRequired: 'Please enter the complete 6-digit verification code.',

    // Dashboards
    customerDashboardTitle: 'Customer Portal',
    workerDashboardTitle: 'Worker Portal',
    adminDashboardTitle: 'Marketplace Administration',
    verifiedPhoneBadge: 'Phone Verified',
    pendingApprovalBadge: 'Pending Admin Review',
    approvedBadge: 'Approved Worker',
    workerPendingNotice: 'Worker Profile Under Verification',
    workerPendingDesc: 'Your mobile number is verified. A cooperative administrator will review and activate your account before you can accept live customer jobs.',
    suspendedNotice: 'Account Suspended',
    suspendedDesc: 'Your account access has been restricted by an administrator. Please reach out to customer care.',
    statusActive: 'Active',
    statusPending: 'Pending',
    statusSuspended: 'Suspended'
  },
  ta: {
    appName: 'டாஸ்க்ஸ்ட்ரீம்',
    tagline: 'பாதுகாப்பான டிஜிட்டல் சேவை சந்தை',
    login: 'உள்நுழைவு',
    register: 'பதிவு செய்ய',
    logout: 'வெளியேறு',
    dashboard: 'டாஷ்போர்டு',
    home: 'முகப்பு',
    switchLang: 'English',

    // Login
    loginTitle: 'பாதுகாப்பான மொபைல் உள்நுழைவு',
    loginSubtitle: 'சரிபார்க்கப்பட்ட SMS OTP-ஐப் பெற உங்கள் பதிவு செய்யப்பட்ட மொபைல் எண்ணை உள்ளிடவும்.',
    mobileLabel: 'கைபேசி எண்',
    mobilePlaceholder: '98765 43210',
    continueBtn: 'SMS OTP பெற தொடரவும்',
    newUserPrompt: 'TaskStream-ல் புதியவரா?',
    createAccountLink: 'புதிய பயனராகப் பதிவு செய்க',
    phoneRequired: 'உங்கள் கைபேசி எண்ணை உள்ளிடவும்.',
    invalidPhone: 'சரியான 10-இலக்க மொபைல் எண்ணை உள்ளிடவும்.',
    accountNotFound: 'இந்த எண்ணில் பதிவு செய்யப்பட்ட கணக்கு எதுவும் இல்லை. தயவுசெய்து முதலில் பதிவு செய்யவும்.',

    // Register
    registerTitle: 'புதிய கணக்கை உருவாக்கவும்',
    registerSubtitle: 'உங்கள் மொபைல் எண் மற்றும் நேரடி SMS OTP சரிபார்ப்புடன் இணையுங்கள்.',
    fullNameLabel: 'முழுப் பெயர்',
    fullNamePlaceholder: 'எ.கா. சக்தி குமார்',
    emailLabel: 'மின்னஞ்சல் முகவரி (விருப்பத்தேர்வு)',
    emailPlaceholder: 'you@example.com',
    roleLabel: 'உங்கள் பங்கைத் தேர்ந்தெடுக்கவும்',
    customerRole: 'வாடிக்கையாளர்',
    customerDesc: 'எலக்ட்ரீஷியன்கள், பிளம்பர்கள் மற்றும் வீட்டு சேவைகளைப் பெறுக.',
    workerRole: 'சேவைப் பணியாளர்',
    workerDesc: 'உங்கள் திறன்களைப் பதிவுசெய்து, வாடிக்கையாளர் வேலைகளை ஏற்று வருமானம் ஈட்டுங்கள்.',
    acceptTerms: 'சேவை விதிமுறைகள் மற்றும் தனியுரிமைக் கொள்கையை நான் ஏற்றுக்கொள்கிறேன்',
    termsLink: 'விதிமுறைகள்',
    sendOtpBtn: 'நேரடி SMS OTP அனுப்புக',
    alreadyHaveAccount: 'ஏற்கனவே கணக்கு உள்ளதா?',
    nameRequired: 'முழுப் பெயர் அவசியமானது.',
    termsRequired: 'தொடர சேவை விதிமுறைகளை ஏற்க வேண்டும்.',
    duplicateAccount: 'இந்த மொபைல் எண்ணில் ஏற்கனவே கணக்கு உள்ளது. தயவுசெய்து உள்நுழையவும்.',

    // OTP
    verifyOtpTitle: 'SMS குறியீட்டை சரிபார்க்கவும்',
    verifyOtpSubtitle: 'இந்த எண்ணிற்கு அனுப்பப்பட்ட 6-இலக்க சரிபார்ப்புக் குறியீட்டை உள்ளிடவும்:',
    verifyOtpBtn: 'OTP சரிபார்த்து தொடரவும்',
    resendOtpBtn: 'மீண்டும் SMS OTP அனுப்புக',
    resendIn: 'மீண்டும் அனுப்ப காத்திருப்பு நேரம்:',
    seconds: 'விநாடிகள்',
    changeNumber: 'மொபைல் எண்ணை மாற்றவும்',
    incorrectOtp: 'தவறான OTP. சரியான சரிபார்ப்புக் குறியீட்டை உள்ளிடவும்.',
    expiredOtp: 'உங்கள் OTP காலாவதியாகிவிட்டது. புதிய குறியீட்டைக் கோரவும்.',
    quotaExceeded: 'இன்றைய SMS வரம்பு முடிந்தது. சோதனை எண்ணைப் பயன்படுத்தவும்.',
    tooManyRequests: 'பல தவறான முயற்சிகள். சிறிது நேரம் காத்திருந்து மீண்டும் முயலவும்.',
    networkError: 'பிணையப் பிழை. உங்கள் இணைய இணைப்பைச் சரிபார்க்கவும்.',
    otpRequired: 'முழுமையான 6-இலக்க சரிபார்ப்புக் குறியீட்டை உள்ளிடவும்.',

    // Dashboards
    customerDashboardTitle: 'வாடிக்கையாளர் தளம்',
    workerDashboardTitle: 'பணியாளர் தளம்',
    adminDashboardTitle: 'நிர்வாகக் கட்டுப்பாட்டு தளம்',
    verifiedPhoneBadge: 'தொலைபேசி சரிபார்க்கப்பட்டது',
    pendingApprovalBadge: 'நிர்வாக ஒப்புதலுக்காக காத்திருக்கிறது',
    approvedBadge: 'அங்கீகரிக்கப்பட்ட பணியாளர்',
    workerPendingNotice: 'பணியாளர் சுயவிவரம் மதிப்பாய்வில் உள்ளது',
    workerPendingDesc: 'உங்கள் தொலைபேசி எண் சரிபார்க்கப்பட்டது. நேரடி வேலைகளை ஏற்கும் முன் நிர்வாகி உங்கள் கணக்கை மதிப்பாய்வு செய்து செயல்படுத்துவார்.',
    suspendedNotice: 'கணக்கு இடைநிறுத்தப்பட்டது',
    suspendedDesc: 'உங்கள் கணக்கு நிர்வாகியால் தற்காலிகமாக இடைநிறுத்தப்பட்டுள்ளது. வாடிக்கையாளர் சேவையைத் தொடர்பு கொள்ளவும்.',
    statusActive: 'செயலில்',
    statusPending: 'காத்திருப்பு',
    statusSuspended: 'இடைநிறுத்தப்பட்டது'
  }
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('taskstream_language');
    return (saved === 'ta' || saved === 'en') ? saved : 'en';
  });

  const handleSetLanguage = (lang: Language) => {
    setLanguage(lang);
    localStorage.setItem('taskstream_language', lang);
  };

  const toggleLanguage = () => {
    handleSetLanguage(language === 'en' ? 'ta' : 'en');
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage: handleSetLanguage,
        toggleLanguage,
        t: translations[language]
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
