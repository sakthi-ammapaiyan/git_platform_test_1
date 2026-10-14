import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import PhoneInput from '../components/PhoneInput';
import LoadingSpinner from '../components/LoadingSpinner';
import { authService } from '../services/authService';
import { userService } from '../services/userService';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { setConfirmationResult } = useAuth();
  const { t, language } = useLanguage();

  const [countryCode, setCountryCode] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Masking helper: +91 98*** **210
  const maskPhone = (code: string, phone: string) => {
    if (phone.length <= 4) return `${code} ${phone}`;
    const start = phone.slice(0, 2);
    const end = phone.slice(-3);
    const masked = '*'.repeat(phone.length - 5);
    return `${code} ${start}${masked}${end}`;
  };

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanNumber = phoneNumber.replace(/\D/g, '');
    if (!cleanNumber) {
      setError(t.phoneRequired);
      return;
    }

    if (cleanNumber.length < 8 || cleanNumber.length > 12) {
      setError(t.invalidPhone);
      return;
    }

    const fullPhone = `${countryCode}${cleanNumber}`;
    setLoading(true);

    try {
      // Step 1: Check if account exists
      const accountCheck = await userService.checkUserExistsByPhone(fullPhone);

      if (!accountCheck.exists) {
        // Account not found: Gracefully redirect user to Register with pre-filled number
        setLoading(false);
        navigate(`/register?phone=${encodeURIComponent(cleanNumber)}&code=${encodeURIComponent(countryCode)}&notFound=true`);
        return;
      }

      // Step 2: Request real SMS OTP via Firebase Phone Auth
      const confirmationResult = await authService.sendOtp(fullPhone, 'recaptcha-container');
      setConfirmationResult(confirmationResult);

      // Step 3: Navigate to dedicated OTP verification screen
      navigate('/verify-otp', {
        state: {
          phoneNumber: fullPhone,
          maskedPhoneNumber: maskPhone(countryCode, cleanNumber),
          isLogin: true,
          targetRole: accountCheck.user?.role
        }
      });
    } catch (err: any) {
      console.error('Login OTP request error:', err);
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
      <div className="w-full max-w-md bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl shadow-slate-900/25 border border-white/80 p-6 sm:p-8 relative">
        {/* Decorative Top Accent Bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 via-teal-500 to-cyan-500 rounded-t-2xl"></div>

        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-teal-500 text-white flex items-center justify-center mx-auto mb-3 shadow-md shadow-blue-500/20">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">{t.loginTitle}</h1>
          <p className="text-sm text-slate-500 mt-1.5">{t.loginSubtitle}</p>
        </div>

        {/* Info Notification if redirected from a failed login or gate */}
        {location.state?.message && (
          <div className="mb-6 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-800 flex items-start gap-2">
            <span className="text-sm">ℹ️</span>
            <span>{location.state.message}</span>
          </div>
        )}

        {/* Error Banner */}
        {error && (
          <div className="mb-6 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-start gap-2" role="alert">
            <span className="text-sm">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleContinue} className="space-y-6">
          <PhoneInput
            countryCode={countryCode}
            onCountryCodeChange={setCountryCode}
            phoneNumber={phoneNumber}
            onPhoneNumberChange={setPhoneNumber}
            label={t.mobileLabel}
            placeholder={t.mobilePlaceholder}
            disabled={loading}
          />

          {/* Hidden/Invisible reCAPTCHA container required by Firebase Phone Auth */}
          <div id="recaptcha-container" className="my-2 flex justify-center"></div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 rounded-xl font-bold text-white bg-gradient-to-r from-blue-600 to-teal-600 hover:from-blue-700 hover:to-teal-700 shadow-md shadow-blue-500/25 transition-all transform active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <LoadingSpinner size="sm" text={language === 'ta' ? 'சரிபார்க்கிறது...' : 'Sending SMS OTP...'} className="flex-row text-white" />
            ) : (
              <span>{t.continueBtn} →</span>
            )}
          </button>
        </form>

        {/* Register Prompt */}
        <div className="mt-8 pt-6 border-t border-slate-100 text-center">
          <p className="text-sm text-slate-600">
            {t.newUserPrompt}{' '}
            <Link
              to="/register"
              className="font-bold text-blue-600 hover:text-blue-700 hover:underline inline-flex items-center gap-1"
            >
              {t.createAccountLink}
            </Link>
          </p>
        </div>

        {/* Developer Sandbox Guidance */}
        <div className="mt-6 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500">
          <div className="font-bold text-slate-700 mb-1 flex items-center gap-1">
            <span>🛡️</span> <span>Firebase Phone Auth Sandbox</span>
          </div>
          <p>
            Real SMS OTP will be dispatched via carrier. For automated testing, pre-configured Firebase test numbers (e.g. <span className="font-mono text-slate-700">+91 9999999999</span> with test code <span className="font-mono text-slate-700">123456</span>) are supported.
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
