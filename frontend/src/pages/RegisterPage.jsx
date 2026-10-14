import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Wrench, User, Phone, Lock, MapPin, CheckCircle2, AlertCircle, ShieldCheck, RefreshCw, X, MessageSquare } from 'lucide-react';

const availableSkills = ['Electrician', 'Plumber', 'Painter', 'Cleaner', 'AC Technician', 'Carpenter', 'Appliance Repair', 'Gardener'];

export default function RegisterPage() {
  const [searchParams] = useSearchParams();
  const mustRegisterNotice = searchParams.get('must_register') === 'true';
  const [role, setRole] = useState(searchParams.get('role') || 'customer');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState(searchParams.get('mobile') || '');
  const [password, setPassword] = useState('');
  const [location, setLocation] = useState('');
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [regSuccess, setRegSuccess] = useState(false);

  // OTP Verification States
  const [isMobileVerified, setIsMobileVerified] = useState(false);
  const [otpExpanded, setOtpExpanded] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [simulatedOtp, setSimulatedOtp] = useState('');
  const [otpTimer, setOtpTimer] = useState(30);
  const [canResend, setCanResend] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const { register, sendOtp, verifyOtp } = useAuth();
  const navigate = useNavigate();

  // OTP Resend Countdown
  useEffect(() => {
    let interval = null;
    if (otpExpanded && !isMobileVerified && otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer((prev) => prev - 1);
      }, 1000);
    } else if (otpTimer === 0) {
      setCanResend(true);
    }
    return () => clearInterval(interval);
  }, [otpExpanded, isMobileVerified, otpTimer]);

  const toggleSkill = (skill) => {
    if (selectedSkills.includes(skill)) {
      setSelectedSkills([]);
    } else {
      setSelectedSkills([skill]);
    }
  };

  // Step 1: Send OTP to Mobile
  const handleSendMobileOtp = async () => {
    setError('');
    setOtpError('');

    if (!mobile || mobile.length !== 10) {
      setError('Please enter a valid 10-digit mobile number before requesting OTP.');
      return;
    }

    setSendingOtp(true);
    const otpRes = await sendOtp(mobile, 'register');
    setSendingOtp(false);

    if (otpRes.success) {
      setSimulatedOtp(otpRes.otp || '123456');
      setOtpCode('');
      setOtpTimer(30);
      setCanResend(false);
      setOtpExpanded(true);
    } else {
      setError(otpRes.message || 'Failed to send OTP.');
    }
  };

  // Step 2: Resend OTP
  const handleResendOtp = async () => {
    if (!canResend) return;
    setOtpError('');
    const res = await sendOtp(mobile, 'register');
    if (res.success) {
      setSimulatedOtp(res.otp || '123456');
      setOtpTimer(30);
      setCanResend(false);
    } else {
      setOtpError(res.message || 'Failed to resend OTP.');
    }
  };

  // Step 3: Verify Entered OTP
  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    setOtpError('');

    if (!otpCode || otpCode.length < 6) {
      setOtpError('Please enter the 6-digit OTP code.');
      return;
    }

    setVerifyingOtp(true);
    const verifyRes = await verifyOtp(mobile, otpCode);
    setVerifyingOtp(false);

    if (verifyRes.success) {
      setIsMobileVerified(true);
      setOtpExpanded(false);
      setOtpError('');
    } else {
      setOtpError(verifyRes.message || 'Invalid or expired OTP code.');
    }
  };

  // Step 4: Final Submit (Register & Redirect to Login Page)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!mobile || mobile.length < 10) {
      return setError('Please enter a valid 10-digit mobile number.');
    }

    // Must verify mobile with OTP first
    if (!isMobileVerified) {
      if (!otpExpanded) {
        handleSendMobileOtp();
      }
      return setError('⚠️ Please verify your mobile number with OTP before completing registration.');
    }

    if (!name.trim()) return setError('Please enter your full name.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    if (role === 'worker' && selectedSkills.length === 0) {
      return setError('Please select 1 service trade option to continue.');
    }

    setSubmitting(true);
    const regRes = await register(name, mobile, password, role, selectedSkills, location);
    setSubmitting(false);

    if (regRes.success) {
      setRegSuccess(true);
      localStorage.setItem('taskstream_has_registered', 'true');
      localStorage.setItem('taskstream_last_registered_mobile', mobile);
      
      // Automatically proceed to login page
      setTimeout(() => {
        navigate(`/login?role=${role}&registered=true&mobile=${mobile}`);
      }, 1200);
    } else {
      setError(regRes.message || 'Registration failed.');
    }
  };

  const handleSignInClick = (e) => {
    const hasRegistered = localStorage.getItem('taskstream_has_registered') === 'true';
    const registeredUsers = JSON.parse(localStorage.getItem('taskstream_registered_users') || '[]');
    if (!hasRegistered && registeredUsers.length === 0) {
      e.preventDefault();
      setError('⚠️ Registration required! You must complete registration below before opening the login page.');
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 bg-slate-50">
      <div className="bg-white w-full max-w-md p-8 rounded-3xl border border-slate-200/80 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center mx-auto shadow-md shadow-blue-500/20">
            <Wrench className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900">Create Account</h2>
          <p className="text-sm text-slate-500">First register to access TaskStream</p>
        </div>

        {/* Strict Registration Notice if bounced from login */}
        {mustRegisterNotice && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-1">
            <div className="flex items-center gap-2 font-bold text-rose-700 text-sm">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>First Register, Then Only Login</span>
            </div>
            <p className="text-rose-800 leading-relaxed">
              The login page is locked until you register your account. Please complete registration below to unlock login access.
            </p>
          </div>
        )}

        {/* Role Toggle */}
        <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl font-semibold text-xs text-slate-600">
          <button
            type="button"
            onClick={() => setRole('customer')}
            className={`py-2 rounded-lg transition ${role === 'customer' ? 'bg-white text-blue-600 shadow-sm font-bold' : 'hover:bg-slate-200/50'}`}
          >
            Customer Account
          </button>
          <button
            type="button"
            onClick={() => setRole('worker')}
            className={`py-2 rounded-lg transition ${role === 'worker' ? 'bg-white text-emerald-600 shadow-sm font-bold' : 'hover:bg-slate-200/50'}`}
          >
            Service Worker
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Full Name *</label>
            <div className="relative">
              <User className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                className="input-field pl-10"
                required
              />
            </div>
          </div>

          {/* Mobile Number & OTP Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-700">Mobile Number *</label>
              {isMobileVerified && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Mobile Verified</span>
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <Phone className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                <input
                  type="tel"
                  maxLength="10"
                  disabled={isMobileVerified}
                  value={mobile}
                  onChange={(e) => {
                    setMobile(e.target.value.replace(/\D/g, ''));
                    setIsMobileVerified(false);
                    setOtpExpanded(false);
                    setError('');
                  }}
                  placeholder="10-digit Mobile Number"
                  className={`input-field pl-10 ${isMobileVerified ? 'bg-emerald-50/50 border-emerald-300 text-emerald-950 font-semibold' : ''}`}
                  required
                />
              </div>

              {!isMobileVerified ? (
                <button
                  type="button"
                  disabled={sendingOtp || mobile.length !== 10}
                  onClick={handleSendMobileOtp}
                  className="px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs shrink-0 transition flex items-center gap-1.5 shadow-sm"
                >
                  {sendingOtp ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{otpExpanded ? 'Resend OTP' : 'Send OTP'}</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileVerified(false);
                    setOtpExpanded(false);
                  }}
                  className="px-2.5 py-2 rounded-xl text-slate-500 hover:text-slate-800 text-[11px] font-semibold border border-slate-200"
                >
                  Change
                </button>
              )}
            </div>

            {/* Inline OTP Verification Panel */}
            {otpExpanded && !isMobileVerified && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-blue-200 space-y-3 animate-in fade-in zoom-in-95 duration-200">
                {/* Simulated SMS card */}
                <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold text-blue-800">
                    <span className="flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>SMS Received</span>
                    </span>
                    <span className="text-[10px] text-blue-600 font-mono">Just now</span>
                  </div>
                  <p className="text-blue-950 text-xs">
                    TaskStream code: <strong className="font-mono text-blue-700 tracking-wider text-sm">{simulatedOtp}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => setOtpCode(simulatedOtp)}
                    className="w-full py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-[11px] transition"
                  >
                    ⚡ Autofill OTP: {simulatedOtp}
                  </button>
                </div>

                {otpError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{otpError}</span>
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength="6"
                    inputMode="numeric"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 6-digit OTP"
                    className="input-field text-center font-mono font-bold tracking-widest text-base"
                    autoFocus
                  />
                  <button
                    type="button"
                    disabled={verifyingOtp || otpCode.length !== 6}
                    onClick={handleVerifyOtp}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition shrink-0 flex items-center gap-1"
                  >
                    {verifyingOtp ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>Verify OTP</span>
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                  <span>Code sent to +91 {mobile}</span>
                  <button
                    type="button"
                    disabled={!canResend}
                    onClick={handleResendOtp}
                    className={`font-bold ${canResend ? 'text-blue-600 hover:underline' : 'text-slate-400'}`}
                  >
                    {canResend ? 'Resend OTP' : `Resend in ${otpTimer}s`}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Password *</label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="input-field pl-10"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Location / Area</label>
            <div className="relative">
              <MapPin className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Andheri West, Mumbai"
                className="input-field pl-10"
              />
            </div>
          </div>

          {/* Worker Skill Single Option Selection */}
          {role === 'worker' && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <label className="block text-xs font-bold text-slate-700 mb-1">Select Service Option *</label>
              <p className="text-[11px] text-slate-500 mb-2">Choose 1 service option to access your worker dashboard.</p>
              <div className="flex flex-wrap gap-2">
                {availableSkills.map((skill) => {
                  const isSelected = selectedSkills.includes(skill);
                  return (
                    <button
                      type="button"
                      key={skill}
                      onClick={() => toggleSkill(skill)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition border ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {isSelected ? `✓ ${skill}` : `+ ${skill}`}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Success Notification */}
          {regSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Registration verified! Forwarding to Login page...</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || regSuccess}
            className={`btn-primary w-full py-3.5 mt-2 flex items-center justify-center gap-2 text-sm font-bold shadow-md ${
              role === 'worker' ? 'bg-emerald-600 hover:bg-emerald-700' : ''
            }`}
          >
            {submitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Registering on Platform...</span>
              </>
            ) : regSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-white" />
                <span>Account Registered! Opening Login Page →</span>
              </>
            ) : isMobileVerified ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                <span>Complete Registration & Go to Login →</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>Verify OTP & Register ({role.toUpperCase()}) →</span>
              </>
            )}
          </button>
        </form>

        <div className="text-center pt-2 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            Already have an account?{' '}
            <Link to="/login" onClick={handleSignInClick} className="text-blue-600 font-bold hover:underline">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
