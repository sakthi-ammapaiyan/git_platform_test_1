import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import OtpInput from '../components/OtpInput';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';
import { useLanguage } from '../context/LanguageContext';
import { OtpVerificationState } from '../types/user';

export const VerifyOtpPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { verifyOtpAndComplete, setConfirmationResult } = useAuth();
  const { t, language } = useLanguage();

  const state = (location.state as OtpVerificationState) || null;

  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // If page was navigated to without session state, redirect back to login
  useEffect(() => {
    if (!state?.phoneNumber) {
      navigate('/login', {
        replace: true,
        state: { message: 'Verification session expired. Please enter your mobile number.' }
      });
    }
  }, [state, navigate]);

  // 60-second countdown timer for Resend OTP
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      setCanResend(true);
    }
  }, [countdown]);

  const handleVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setSuccessNotice(null);

    if (otp.length !== 6) {
      setError(t.otpRequired);
      return;
    }

    setLoading(true);

    try {
      const verifiedProfile = await verifyOtpAndComplete(
        otp,
        state.isLogin,
        state.registrationData
      );

      // Successfully verified phone number!
      // Redirect to role-specific dashboard
      if (verifiedProfile.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (verifiedProfile.role === 'worker') {
        navigate('/worker/dashboard', { replace: true });
      } else {
        navigate('/customer/dashboard', { replace: true });
      }
    } catch (err: any) {
      console.error('OTP Verification failed:', err);
      const friendlyMessage = authService.mapErrorMessage(err, language === 'ta');
      setError(friendlyMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!canResend || resending || !state?.phoneNumber) return;

    setError(null);
    setSuccessNotice(null);
    setResending(true);

    try {
      const newConfirmation = await authService.sendOtp(
        state.phoneNumber,
        'recaptcha-resend-container'
      );
      setConfirmationResult(newConfirmation);
      setOtp('');
      setCountdown(60);
      setCanResend(false);
      setSuccessNotice(
        language === 'ta'
          ? 'புதிய SMS OTP உங்கள் தொலைபேசிக்கு வெற்றிகரமாக அனுப்பப்பட்டது.'
          : 'A fresh SMS OTP has been sent to your mobile.'
      );
    } catch (err: any) {
      console.error('Resend OTP error:', err);
      const friendlyMessage = authService.mapErrorMessage(err, language === 'ta');
      setError(friendlyMessage);
    } finally {
      setResending(false);
    }
  };

  const handleChangeNumber = () => {
    if (state?.isLogin) {
      navigate('/login');
    } else {
      navigate('/register');
    }
  };

  if (!state?.phoneNumber) {
    return null;
  }

  return (
    <div
      className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 bg-cover bg-center bg-no-repeat relative"
      style={{
        backgroundImage: `linear-gradient(135deg, rgba(255, 255, 255, 0.25) 0%, rgba(15, 23, 42, 0.45) 100%), url('/images/peacock-flowers-bg.jpg')`,
        backgroundAttachment: 'fixed'
      }}
    >
      <div className="w-full max-w-md bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl shadow-slate-900/25 border border-white/80 p-6 sm:p-8 relative">
        {/* Accent Bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 via-teal-500 to-cyan-500 rounded-t-2xl"></div>

        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-teal-500 text-white flex items-center justify-center mx-auto mb-3 shadow-md shadow-blue-500/20">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">{t.verifyOtpTitle}</h1>
          <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
            {t.verifyOtpSubtitle} <br />
            <span className="font-bold text-slate-800 tracking-wide">
              {state.maskedPhoneNumber || state.phoneNumber}
            </span>
          </p>
        </div>

        {/* Success Alert */}
        {successNotice && (
          <div className="mb-6 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-start gap-2 animate-fadeIn">
            <span className="text-sm">✅</span>
            <span>{successNotice}</span>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="mb-6 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-start gap-2 animate-fadeIn" role="alert">
            <span className="text-sm">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-6">
          {/* 6-Digit Auto-Focusing OTP Input */}
          <div className="py-2">
            <OtpInput
              value={otp}
              onChange={setOtp}
              disabled={loading || resending}
              error={Boolean(error)}
            />
          </div>

          {/* Hidden reCAPTCHA container for resend requests */}
          <div id="recaptcha-resend-container" className="my-1 flex justify-center"></div>

          {/* Verify Button */}
          <button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="w-full py-3.5 px-4 rounded-xl font-bold text-white bg-gradient-to-r from-blue-600 to-teal-600 hover:from-blue-700 hover:to-teal-700 shadow-md shadow-blue-500/25 transition-all transform active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <LoadingSpinner size="sm" text={language === 'ta' ? 'சரிபார்க்கிறது...' : 'Verifying Code...'} className="flex-row text-white" />
            ) : (
              <span>{t.verifyOtpBtn}</span>
            )}
          </button>
        </form>

        {/* Resend and Countdown Controls */}
        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col items-center gap-3">
          <div className="text-xs text-slate-500 flex items-center gap-1.5 font-medium">
            {canResend ? (
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resending}
                className="font-bold text-blue-600 hover:text-blue-700 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <span>🔄</span>
                <span>{resending ? 'Sending...' : t.resendOtpBtn}</span>
              </button>
            ) : (
              <span>
                ⏱️ {t.resendIn}{' '}
                <span className="font-bold text-slate-800 tabular-nums">
                  {countdown} {t.seconds}
                </span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleChangeNumber}
            disabled={loading || resending}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
          >
            ← {t.changeNumber}
          </button>
        </div>

        {/* Development Tip */}
        <div className="mt-6 p-2.5 rounded-lg bg-slate-50 text-[11px] text-slate-400 text-center">
          <span>Sandbox default verification code: </span>
          <span className="font-mono font-bold text-slate-600">123456</span>
        </div>
      </div>
    </div>
  );
};

export default VerifyOtpPage;
