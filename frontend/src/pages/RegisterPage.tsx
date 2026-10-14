import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import PhoneInput from '../components/PhoneInput';
import LoadingSpinner from '../components/LoadingSpinner';
import { authService } from '../services/authService';
import { userService } from '../services/userService';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext';
import { RegistrationFormData } from '../types/user';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setConfirmationResult } = useAuth();
  const { t, language } = useLanguage();

  const [fullName, setFullName] = useState('');
  const [countryCode, setCountryCode] = useState(searchParams.get('code') || '+91');
  const [phoneNumber, setPhoneNumber] = useState(searchParams.get('phone') || '');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'customer' | 'worker'>('customer');
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (searchParams.get('notFound') === 'true') {
      setInfoMessage(t.accountNotFound);
    }
  }, [searchParams, t]);

  const maskPhone = (code: string, phone: string) => {
    if (phone.length <= 4) return `${code} ${phone}`;
    const start = phone.slice(0, 2);
    const end = phone.slice(-3);
    const masked = '*'.repeat(phone.length - 5);
    return `${code} ${start}${masked}${end}`;
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation 1: Full name
    if (!fullName.trim()) {
      setError(t.nameRequired);
      return;
    }

    // Validation 2: Phone number
    const cleanNumber = phoneNumber.replace(/\D/g, '');
    if (!cleanNumber || cleanNumber.length < 8 || cleanNumber.length > 12) {
      setError(t.invalidPhone);
      return;
    }

    // Validation 3: Optional email validation
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(language === 'ta' ? 'சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.' : 'Please enter a valid email address.');
      return;
    }

    // Validation 4: Terms
    if (!acceptTerms) {
      setError(t.termsRequired);
      return;
    }

    const fullPhone = `${countryCode}${cleanNumber}`;
    setLoading(true);

    try {
      // Step 1: Prevent duplicate accounts
      const duplicateCheck = await userService.checkUserExistsByPhone(fullPhone);
      if (duplicateCheck.exists) {
        setError(t.duplicateAccount);
        setLoading(false);
        return;
      }

      // Step 2: Initialize Firebase Phone Auth and send real SMS OTP
      const confirmationResult = await authService.sendOtp(fullPhone, 'recaptcha-container');
      setConfirmationResult(confirmationResult);

      const registrationData: RegistrationFormData = {
        fullName: fullName.trim(),
        countryCode,
        phoneNumber: cleanNumber,
        email: email.trim() || undefined,
        role,
        acceptTerms
      };

      // Step 3: Navigate to dedicated OTP verification screen
      // Profile is NOT created yet in Firestore until phone OTP is verified!
      navigate('/verify-otp', {
        state: {
          phoneNumber: fullPhone,
          maskedPhoneNumber: maskPhone(countryCode, cleanNumber),
          isLogin: false,
          registrationData,
          targetRole: role
        }
      });
    } catch (err: any) {
      console.error('Registration OTP send error:', err);
      const friendlyMessage = authService.mapErrorMessage(err, language === 'ta');
      setError(friendlyMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 bg-cover bg-center bg-no-repeat relative"
      style={{
        backgroundImage: `linear-gradient(135deg, rgba(255, 255, 255, 0.25) 0%, rgba(15, 23, 42, 0.45) 100%), url('/images/peacock-flowers-bg.jpg')`,
        backgroundAttachment: 'fixed'
      }}
    >
      <div className="w-full max-w-lg bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl shadow-slate-900/25 border border-white/80 p-6 sm:p-8 relative">
        {/* Accent Bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-teal-500 via-blue-600 to-indigo-600 rounded-t-2xl"></div>

        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-teal-500 to-blue-600 text-white flex items-center justify-center mx-auto mb-3 shadow-md shadow-teal-500/20">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
            </svg>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">{t.registerTitle}</h1>
          <p className="text-sm text-slate-500 mt-1.5">{t.registerSubtitle}</p>
        </div>

        {/* Notice from login redirect */}
        {infoMessage && (
          <div className="mb-6 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 flex items-start gap-2">
            <span className="text-sm">⚠️</span>
            <span>{infoMessage}</span>
          </div>
        )}

        {/* Error Banner */}
        {error && (
          <div className="mb-6 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-start gap-2" role="alert">
            <span className="text-sm">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSendOtp} className="space-y-5">
          {/* Full Name */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="full-name" className="text-sm font-semibold text-slate-700">
              {t.fullNameLabel} <span className="text-rose-500">*</span>
            </label>
            <input
              id="full-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={loading}
              placeholder={t.fullNamePlaceholder}
              className="px-3.5 py-3 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none text-sm font-medium transition-all"
            />
          </div>

          {/* Mobile Number with Country Code */}
          <PhoneInput
            countryCode={countryCode}
            onCountryCodeChange={setCountryCode}
            phoneNumber={phoneNumber}
            onPhoneNumberChange={setPhoneNumber}
            label={t.mobileLabel}
            placeholder={t.mobilePlaceholder}
            disabled={loading}
          />

          {/* Email Address (Optional) */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-sm font-semibold text-slate-700 flex items-center justify-between">
              <span>{t.emailLabel}</span>
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              placeholder={t.emailPlaceholder}
              className="px-3.5 py-3 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none text-sm font-medium transition-all"
            />
          </div>

          {/* User Role Selector (Customer or Worker ONLY - Admin is NEVER public) */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-slate-700">
              {t.roleLabel} <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Customer Option */}
              <label
                className={`relative flex flex-col p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  role === 'customer'
                    ? 'border-blue-600 bg-blue-50/50 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🛍️</span>
                    <span className="font-bold text-slate-900 text-sm">{t.customerRole}</span>
                  </div>
                  <input
                    type="radio"
                    name="userRole"
                    value="customer"
                    checked={role === 'customer'}
                    onChange={() => setRole('customer')}
                    className="w-4 h-4 text-blue-600 accent-blue-600"
                  />
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">{t.customerDesc}</p>
              </label>

              {/* Worker Option */}
              <label
                className={`relative flex flex-col p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  role === 'worker'
                    ? 'border-teal-600 bg-teal-50/50 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🔧</span>
                    <span className="font-bold text-slate-900 text-sm">{t.workerRole}</span>
                  </div>
                  <input
                    type="radio"
                    name="userRole"
                    value="worker"
                    checked={role === 'worker'}
                    onChange={() => setRole('worker')}
                    className="w-4 h-4 text-teal-600 accent-teal-600"
                  />
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">{t.workerDesc}</p>
              </label>
            </div>
          </div>

          {/* Terms & Conditions */}
          <div className="flex items-start gap-2.5 pt-1">
            <input
              id="terms"
              type="checkbox"
              required
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              disabled={loading}
              className="mt-1 w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 accent-blue-600 cursor-pointer"
            />
            <label htmlFor="terms" className="text-xs text-slate-600 cursor-pointer leading-normal">
              {t.acceptTerms}
            </label>
          </div>

          {/* Invisible reCAPTCHA Anchor */}
          <div id="recaptcha-container" className="my-1 flex justify-center"></div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 rounded-xl font-bold text-white bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 shadow-md shadow-teal-500/25 transition-all transform active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <LoadingSpinner size="sm" text={language === 'ta' ? 'குறியீடு அனுப்புகிறது...' : 'Dispatching SMS OTP...'} className="flex-row text-white" />
            ) : (
              <span>{t.sendOtpBtn} →</span>
            )}
          </button>
        </form>

        {/* Existing User Link */}
        <div className="mt-6 pt-5 border-t border-slate-100 text-center">
          <p className="text-sm text-slate-600">
            {t.alreadyHaveAccount}{' '}
            <Link
              to="/login"
              className="font-bold text-blue-600 hover:text-blue-700 hover:underline"
            >
              {t.login}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
