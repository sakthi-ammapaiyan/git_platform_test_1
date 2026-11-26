import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  Wrench,
  User,
  Phone,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  KeyRound,
  HelpCircle,
  X
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { language } = useLanguage();
  const { loginWithPassword } = useAuth();

  const initialRole = (searchParams.get('role') as 'customer' | 'worker') || 'customer';
  const initialMobile = searchParams.get('mobile') || localStorage.getItem('taskstream_last_registered_mobile') || '';

  const [role, setRole] = useState<'customer' | 'worker'>(initialRole);
  const [mobile, setMobile] = useState(initialMobile);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isForgotParam = searchParams.get('forgot') === 'true';

  // Forgot Password modal state
  const [showForgotModal, setShowForgotModal] = useState(isForgotParam);
  const [forgotPhone, setForgotPhone] = useState(initialMobile);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMsg, setForgotMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const cleanMobile = mobile.replace(/\D/g, '');

  // ── Direct Password Login (No OTP Required) ─────────────────────────
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (cleanMobile.length !== 10) {
      setError(
        language === 'ta'
          ? 'சரியான 10 இலக்க மொபைல் எண்ணை உள்ளிடவும்.'
          : 'Please enter a valid 10-digit mobile number.'
      );
      return;
    }

    if (!password) {
      setError(
        language === 'ta'
          ? 'உங்கள் கடவுச்சொல்லை உள்ளிடவும்.'
          : 'Please enter your password.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await loginWithPassword(cleanMobile, password, role);
      if (res.success) {
        const userRole = res.role || role;
        if (userRole === 'admin') navigate('/admin/dashboard', { replace: true });
        else if (userRole === 'helpline') navigate('/helpline/dashboard', { replace: true });
        else if (userRole === 'worker') navigate('/worker/dashboard', { replace: true });
        else navigate('/customer/dashboard', { replace: true });
      } else {
        setError(res.message || 'Login failed. Please verify your mobile number and password.');
      }
    } catch (err: any) {
      setError(err?.message || 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  // ── Forgot Password Handler (Direct Reset, No OTP) ───────────────────
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotMsg(null);

    const cleanForgotPhone = forgotPhone.replace(/\D/g, '');
    if (cleanForgotPhone.length !== 10) {
      setForgotMsg({
        type: 'error',
        text: language === 'ta' ? 'சரியான 10 இலக்க மொபைல் எண்ணை உள்ளிடவும்.' : 'Please enter a valid 10-digit phone number.'
      });
      return;
    }

    if (newPassword.length < 6) {
      setForgotMsg({
        type: 'error',
        text: language === 'ta' ? 'கடவுச்சொல் குறைந்தது 6 எழுத்துக்களாக இருக்க வேண்டும்.' : 'Password must be at least 6 characters.'
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setForgotMsg({
        type: 'error',
        text: language === 'ta' ? 'கடவுச்சொற்கள் பொருந்தவில்லை.' : 'Passwords do not match.'
      });
      return;
    }

    setForgotLoading(true);
    try {
      const backendUrl = (import.meta as any).env?.VITE_API_URL || 'http://localhost:8000/api';
      const resp = await fetch(`${backendUrl}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone_number: cleanForgotPhone,
          new_password: newPassword,
          confirm_password: confirmPassword
        })
      });

      const data = await resp.json().catch(() => ({}));
      if (resp.ok) {
        setForgotMsg({
          type: 'success',
          text: language === 'ta' ? 'கடவுச்சொல் வெற்றிகரமாக மாற்றப்பட்டது! புதிய கடவுச்சொல்லுடன் உள்நுழையவும்.' : 'Password reset successfully! You can now log in with your new password.'
        });
        setMobile(cleanForgotPhone);
        setPassword('');
        setTimeout(() => {
          setShowForgotModal(false);
          setForgotMsg(null);
        }, 1800);
      } else {
        setForgotMsg({
          type: 'error',
          text: data.detail || 'Password reset failed. Please check your phone number.'
        });
      }
    } catch (err: any) {
      setForgotMsg({
        type: 'error',
        text: err?.message || 'Password reset failed. Please try again.'
      });
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div
      className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 bg-cover bg-center bg-no-repeat relative"
      style={{
        backgroundImage: `linear-gradient(135deg, rgba(255, 255, 255, 0.35) 0%, rgba(15, 23, 42, 0.5) 100%), url('/images/peacock-flowers-bg.jpg')`,
        backgroundAttachment: 'fixed'
      }}
    >
      <div className="bg-white/95 backdrop-blur-xl w-full max-w-md p-6 sm:p-8 rounded-3xl border border-white/80 shadow-2xl space-y-6 relative">
        {/* Accent Bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 via-teal-500 to-indigo-600 rounded-t-3xl"></div>

        {/* Header */}
        <div className="text-center space-y-2 pt-1">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-teal-500 text-white flex items-center justify-center mx-auto shadow-md shadow-blue-500/20">
            <KeyRound className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">
            {language === 'ta' ? 'உள்நுழையவும்' : 'Sign In to Sakthi Seva'}
          </h2>
          <p className="text-sm text-slate-500">
            {language === 'ta' ? 'கூட்டுறவு சேவைத் தளத்திற்கு வருக' : 'Access your cooperative service dashboard'}
          </p>
        </div>

        {/* Role Toggle Tabs */}
        <div className="grid grid-cols-2 p-1.5 bg-slate-100/90 rounded-2xl border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setRole('customer');
              setError(null);
            }}
            className={`py-2 px-3 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 ${
              role === 'customer'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <User className="w-4 h-4" />
            <span>{language === 'ta' ? 'வாடிக்கையாளர்' : 'Customer Account'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('worker');
              setError(null);
            }}
            className={`py-2 px-3 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 ${
              role === 'worker'
                ? 'bg-white text-emerald-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wrench className="w-4 h-4" />
            <span>{language === 'ta' ? 'பணியாளர்' : 'Service Worker'}</span>
          </button>
        </div>

        {/* Notification Banner */}
        {searchParams.get('registered') === 'true' && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {language === 'ta'
                ? 'கணக்கு பதிவு செய்யப்பட்டது! கடவுச்சொல்லை உள்ளிட்டு உள்நுழையவும்.'
                : 'Registration successful! Enter your password to sign in.'}
            </span>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2" role="alert">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Direct Password Login Form */}
        <form onSubmit={handlePasswordLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {language === 'ta' ? 'பதிவுசெய்த மொபைல் எண் *' : 'Registered Mobile Number *'}
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-3.5 text-xs font-bold text-slate-500 select-none">
                +91
              </span>
              <input
                type="tel"
                maxLength={10}
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value.replace(/\D/g, ''));
                  setError(null);
                }}
                placeholder="98765 43210"
                className="w-full px-3.5 py-3 pl-12 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none text-sm font-medium transition-all"
                required
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-slate-700">
                {language === 'ta' ? 'கடவுச்சொல் *' : 'Password *'}
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotPhone(cleanMobile);
                  setForgotMsg(null);
                  setShowForgotModal(true);
                }}
                className="text-[11px] font-bold text-blue-600 hover:underline"
              >
                {language === 'ta' ? 'கடவுச்சொல் மறந்துவிட்டதா?' : 'Forgot Password?'}
              </button>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-3 pl-10 pr-10 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none text-sm font-medium transition-all"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || cleanMobile.length !== 10 || !password}
            className={`w-full py-3.5 px-4 rounded-xl font-bold text-white transition-all transform active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm shadow-md ${
              role === 'worker'
                ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/25'
                : 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/25'
            }`}
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>{language === 'ta' ? 'உள்நுழைகிறது...' : 'Signing In...'}</span>
              </>
            ) : (
              <span>
                {language === 'ta'
                  ? `${role === 'worker' ? 'தொழிலாளராக' : 'வாடிக்கையாளராக'} உள்நுழைக →`
                  : `Sign In as ${role === 'worker' ? 'Worker' : 'Customer'} →`}
              </span>
            )}
          </button>
        </form>

        {/* Demo Accounts Quick-Fill Pill */}
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500 space-y-1">
          <span className="font-bold text-slate-700 block">Demo Accounts (Password: 123456):</span>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => {
                setMobile('9876543210');
                setPassword('123456');
                setRole('customer');
                setError(null);
              }}
              className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-bold hover:bg-blue-200"
            >
              Customer (9876543210)
            </button>
            <button
              type="button"
              onClick={() => {
                setMobile('9876543211');
                setPassword('123456');
                setRole('worker');
                setError(null);
              }}
              className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold hover:bg-emerald-200"
            >
              Worker (9876543211)
            </button>
            <button
              type="button"
              onClick={() => {
                setMobile('9999999999');
                setPassword('admin123');
                setError(null);
              }}
              className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-bold hover:bg-purple-200"
            >
              Admin (9999999999)
            </button>
            <button
              type="button"
              onClick={() => {
                setMobile('9876543299');
                setPassword('help123');
                setError(null);
              }}
              className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold hover:bg-amber-200"
            >
              Helpline (9876543299)
            </button>
          </div>
        </div>

        {/* Registration Link */}
        <div className="text-center pt-2 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            {language === 'ta' ? 'புதிய கணக்கு வேண்டுமா?' : 'Don’t have an account?'}{' '}
            <Link to="/register" className="text-blue-600 font-bold hover:underline">
              {language === 'ta' ? 'இப்போதே பதிவு செய்யவும் (Sign Up)' : 'Register Here'}
            </Link>
          </p>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl border border-slate-100 relative">
            <button
              type="button"
              onClick={() => setShowForgotModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-full"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <h3 className="text-lg font-bold text-slate-900">
                {language === 'ta' ? 'கடவுச்சொல்லை மீட்டமைக்கவும்' : 'Reset Password'}
              </h3>
              <p className="text-xs text-slate-500">
                {language === 'ta'
                  ? 'உங்கள் மொபைல் எண்ணை உள்ளிட்டு புதிய கடவுச்சொல்லை அமைக்கவும்.'
                  : 'Enter your registered phone number and set a new password.'}
              </p>
            </div>

            {forgotMsg && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                  forgotMsg.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {forgotMsg.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span>{forgotMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {language === 'ta' ? 'மொபைல் எண் *' : 'Registered Mobile Number *'}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-xs font-bold text-slate-500 select-none">
                    +91
                  </span>
                  <input
                    type="tel"
                    maxLength={10}
                    value={forgotPhone}
                    onChange={(e) => setForgotPhone(e.target.value.replace(/\D/g, ''))}
                    placeholder="98765 43210"
                    className="w-full px-3 py-2 pl-12 rounded-xl border border-slate-300 text-sm font-medium outline-none focus:border-blue-600"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {language === 'ta' ? 'புதிய கடவுச்சொல் *' : 'New Password *'}
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium outline-none focus:border-blue-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {language === 'ta' ? 'கடவுச்சொல்லை உறுதிப்படுத்தவும் *' : 'Confirm Password *'}
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium outline-none focus:border-blue-600"
                  required
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="w-1/2 py-2.5 px-3 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-50"
                >
                  {language === 'ta' ? 'ரத்து செய்க' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="w-1/2 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {forgotLoading ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <span>{language === 'ta' ? 'மாற்றுக' : 'Reset'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LoginPage;
