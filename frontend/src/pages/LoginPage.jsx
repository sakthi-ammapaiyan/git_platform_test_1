import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Wrench, Phone, Lock, Eye, EyeOff, CheckCircle2, AlertCircle, ArrowRight, ShieldCheck, MessageSquare, RefreshCw, KeyRound } from 'lucide-react';

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') || 'customer';
  const isRegisteredRedirect = searchParams.get('registered') === 'true';
  const savedMobile = localStorage.getItem('taskstream_last_registered_mobile') || '';
  const initialMobile = searchParams.get('mobile') || savedMobile;

  const [role, setRole] = useState(initialRole);
  const [mobile, setMobile] = useState(initialMobile);
  const [loginMode, setLoginMode] = useState('password'); // 'password' | 'otp'
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [isNotRegisteredError, setIsNotRegisteredError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isAllowed, setIsAllowed] = useState(false);

  // OTP Login states
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [simulatedOtp, setSimulatedOtp] = useState('');
  const [otpTimer, setOtpTimer] = useState(30);
  const [canResend, setCanResend] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);

  const { login, sendOtp, loginWithOtp } = useAuth();
  const navigate = useNavigate();

  // Strict Gate: "First register, then only login. If not registered, do not open the login page"
  useEffect(() => {
    const isRegisteredParam = searchParams.get('registered') === 'true';
    const hasRegistered = localStorage.getItem('taskstream_has_registered') === 'true';
    const registeredUsers = JSON.parse(localStorage.getItem('taskstream_registered_users') || '[]');

    if (!isRegisteredParam && !hasRegistered && registeredUsers.length === 0) {
      // DO NOT OPEN LOGIN PAGE! Immediately redirect to register
      navigate(`/register?role=${initialRole}&must_register=true`, { replace: true });
    } else {
      setIsAllowed(true);
    }
  }, [searchParams, initialRole, navigate]);

  // Resend Countdown
  useEffect(() => {
    let interval = null;
    if (otpSent && otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer((prev) => prev - 1);
      }, 1000);
    } else if (otpTimer === 0) {
      setCanResend(true);
    }
    return () => clearInterval(interval);
  }, [otpSent, otpTimer]);

  const isPasswordFormValid = mobile.trim().length === 10 && password.trim().length >= 6;
  const isOtpFormValid = mobile.trim().length === 10 && otpCode.trim().length === 6;

  // Handle Send OTP for Login
  const handleSendLoginOtp = async () => {
    setError('');
    setIsNotRegisteredError(false);

    if (!mobile || mobile.length !== 10) {
      setError('Please enter your 10-digit registered mobile number.');
      return;
    }

    setSendingOtp(true);
    const res = await sendOtp(mobile, 'login');
    setSendingOtp(false);

    if (res.success) {
      setSimulatedOtp(res.otp || '123456');
      setOtpSent(true);
      setOtpTimer(30);
      setCanResend(false);
      setOtpCode('');
    } else {
      const msg = res.message || 'Failed to send login OTP.';
      setError(msg);
      if (msg.toLowerCase().includes('register')) {
        setIsNotRegisteredError(true);
      }
    }
  };

  // Handle OTP Submit
  const handleOtpLogin = async (e) => {
    e.preventDefault();
    setError('');

    if (!otpCode || otpCode.length !== 6) {
      setError('Please enter the 6-digit OTP code.');
      return;
    }

    setSubmitting(true);
    const result = await loginWithOtp(mobile, otpCode, role);
    setSubmitting(false);

    if (result.success) {
      if (result.role === 'worker') navigate('/worker/dashboard');
      else if (result.role === 'admin') navigate('/admin/dashboard');
      else navigate('/customer/dashboard');
    } else {
      setError(result.message || 'OTP verification failed.');
    }
  };

  // Handle Password Submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loginMode === 'otp') {
      return handleOtpLogin(e);
    }

    setError('');
    setIsNotRegisteredError(false);

    if (!mobile || mobile.length !== 10) {
      setError('Please enter your 10-digit registered mobile number.');
      return;
    }
    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    const result = await login(mobile, password, role);
    setSubmitting(false);

    if (result.success) {
      if (result.role === 'worker') navigate('/worker/dashboard');
      else if (result.role === 'admin') navigate('/admin/dashboard');
      else navigate('/customer/dashboard');
    } else {
      const msg = result.message || 'Login failed. Please check your details.';
      setError(msg);
      if (msg.toLowerCase().includes('register')) {
        setIsNotRegisteredError(true);
        setTimeout(() => {
          navigate(`/register?role=${role === 'admin' ? 'customer' : role}&must_register=true&mobile=${mobile}`);
        }, 2000);
      }
    }
  };

  const handleQuickDemo = (demoRole, demoMobile, demoPw) => {
    setRole(demoRole);
    setMobile(demoMobile);
    setPassword(demoPw);
    setLoginMode('password');
    setError('');
    setIsNotRegisteredError(false);
  };

  if (!isAllowed) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 bg-slate-50">
        <div className="bg-white w-full max-w-md p-8 rounded-3xl border border-rose-200 shadow-xl text-center space-y-4">
          <div className="text-4xl">🔒</div>
          <span className="inline-block text-[11px] font-extrabold uppercase tracking-wider bg-rose-100 text-rose-800 px-3 py-1 rounded-full">
            Access Locked
          </span>
          <h2 className="text-xl font-extrabold text-slate-900">Registration Required</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            <strong>First register, then only login.</strong><br />
            You cannot open the login page without registering first.
          </p>
          <div className="pt-2">
            <Link
              to={`/register?role=${role}&must_register=true`}
              className="btn-primary inline-flex items-center gap-2"
            >
              Go to Registration Page <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 bg-slate-50">
      <div className="bg-white w-full max-w-md p-8 rounded-3xl border border-slate-200/80 shadow-xl space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center mx-auto shadow-md shadow-blue-500/20">
            <Wrench className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900">Sign In to TaskStream</h2>
          <p className="text-sm text-slate-500">Access your customer or worker portal</p>
        </div>

        {/* Role Selector Tabs */}
        <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl font-semibold text-xs text-slate-600">
          <button
            type="button"
            onClick={() => { setRole('customer'); setError(''); setIsNotRegisteredError(false); }}
            className={`py-2 rounded-lg transition ${role === 'customer' ? 'bg-white text-blue-600 shadow-sm font-bold' : 'hover:bg-slate-200/50'}`}
          >
            Customer
          </button>
          <button
            type="button"
            onClick={() => { setRole('worker'); setError(''); setIsNotRegisteredError(false); }}
            className={`py-2 rounded-lg transition ${role === 'worker' ? 'bg-white text-emerald-600 shadow-sm font-bold' : 'hover:bg-slate-200/50'}`}
          >
            Worker
          </button>
          <button
            type="button"
            onClick={() => { setRole('admin'); setError(''); setIsNotRegisteredError(false); }}
            className={`py-2 rounded-lg transition ${role === 'admin' ? 'bg-white text-slate-900 shadow-sm font-bold' : 'hover:bg-slate-200/50'}`}
          >
            Admin
          </button>
        </div>

        {/* Registration Success Banner (If redirected from registration) */}
        {isRegisteredRedirect && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>Registration successful! Please login with your password to continue.</span>
          </div>
        )}

        {/* Error Notification */}
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold space-y-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            {isNotRegisteredError && (
              <div className="pt-1">
                <Link
                  to={`/register?role=${role === 'admin' ? 'customer' : role}&mobile=${mobile}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold text-xs hover:bg-rose-700 transition"
                >
                  Register on Platform First <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Login Method Toggle: Password vs OTP */}
        <div className="flex border-b border-slate-200 text-xs font-bold text-slate-500">
          <button
            type="button"
            onClick={() => { setLoginMode('password'); setError(''); }}
            className={`flex-1 py-2.5 text-center border-b-2 transition flex items-center justify-center gap-1.5 ${
              loginMode === 'password'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent hover:text-slate-700'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Password Login</span>
          </button>
          <button
            type="button"
            onClick={() => { setLoginMode('otp'); setError(''); }}
            className={`flex-1 py-2.5 text-center border-b-2 transition flex items-center justify-center gap-1.5 ${
              loginMode === 'otp'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent hover:text-slate-700'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Quick OTP Login</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Registered Mobile Number *</label>
            <div className="relative">
              <Phone className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="tel"
                maxLength="10"
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value.replace(/\D/g, ''));
                  setError('');
                  setIsNotRegisteredError(false);
                }}
                placeholder="10-digit Mobile Number"
                className="input-field pl-10"
                required
              />
            </div>
          </div>

          {loginMode === 'password' ? (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Password *</label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="Enter password"
                  className="input-field pl-10 pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              {!otpSent ? (
                <button
                  type="button"
                  disabled={sendingOtp || mobile.length !== 10}
                  onClick={handleSendLoginOtp}
                  className="btn-primary w-full py-2.5 text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {sendingOtp ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  <span>{sendingOtp ? 'Verifying & Sending OTP...' : 'Send Login OTP →'}</span>
                </button>
              ) : (
                <div className="space-y-3 animate-in fade-in duration-200">
                  {/* Simulated SMS card */}
                  <div className="p-3 rounded-2xl bg-blue-50/80 border border-blue-200 text-blue-900 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-bold text-blue-800 text-[11px]">
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Incoming SMS Preview</span>
                      </div>
                      <span className="text-[10px] text-blue-600 font-mono">Just now</span>
                    </div>
                    <p className="text-blue-950 font-medium">
                      Your TaskStream login OTP is <strong className="font-mono text-blue-700 text-sm tracking-wider">{simulatedOtp}</strong>. Valid for 5 minutes.
                    </p>
                    <button
                      type="button"
                      onClick={() => setOtpCode(simulatedOtp)}
                      className="w-full py-1 px-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-[11px] transition flex items-center justify-center gap-1"
                    >
                      ⚡ Autofill OTP: {simulatedOtp}
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 text-center">
                      Enter 6-Digit OTP Code
                    </label>
                    <input
                      type="text"
                      maxLength="6"
                      inputMode="numeric"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="• • • • • •"
                      className="w-full text-center tracking-[0.5em] text-2xl font-mono font-bold py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
                      autoFocus
                      required
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <button
                      type="button"
                      onClick={() => { setOtpSent(false); setOtpCode(''); }}
                      className="text-slate-500 hover:underline"
                    >
                      Change Number
                    </button>
                    <button
                      type="button"
                      disabled={!canResend}
                      onClick={handleSendLoginOtp}
                      className={`font-bold flex items-center gap-1 ${
                        canResend ? 'text-blue-600 hover:underline cursor-pointer' : 'text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{canResend ? 'Resend OTP' : `Resend in ${otpTimer}s`}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={
              submitting ||
              (loginMode === 'password' && !isPasswordFormValid) ||
              (loginMode === 'otp' && (!otpSent || !isOtpFormValid))
            }
            className={`btn-primary w-full py-3 mt-2 transition ${
              (loginMode === 'password' && !isPasswordFormValid) ||
              (loginMode === 'otp' && (!otpSent || !isOtpFormValid))
                ? 'opacity-60 cursor-not-allowed'
                : ''
            } ${role === 'worker' ? 'bg-emerald-600 hover:bg-emerald-700' : ''}`}
          >
            {submitting ? 'Authenticating...' : loginMode === 'otp' ? `Verify OTP & Log In as ${role.toUpperCase()}` : `Sign In as ${role.toUpperCase()}`}
          </button>
        </form>

        {/* Quick Demo Pre-fill helpers */}
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500 space-y-2">
          <p className="font-bold text-slate-600 uppercase tracking-wider text-[10px]">Instant Demo Accounts</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleQuickDemo('customer', '9876543210', '123456')}
              className="px-2.5 py-1 bg-white rounded-lg border border-slate-200 text-slate-700 font-semibold hover:border-blue-400 transition"
            >
              Customer (9876543210)
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('worker', '9876543211', '123456')}
              className="px-2.5 py-1 bg-white rounded-lg border border-slate-200 text-slate-700 font-semibold hover:border-emerald-400 transition"
            >
              Worker (9876543211)
            </button>
          </div>
        </div>

        <div className="text-center pt-2 border-t border-slate-100 space-y-1">
          <p className="text-xs text-slate-500">
            Don't have an account yet?{' '}
            <Link to={`/register?role=${role === 'admin' ? 'customer' : role}`} className="text-blue-600 font-bold hover:underline">
              First Register on Platform →
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
