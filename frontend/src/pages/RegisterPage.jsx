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

  // OTP Verification States
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [simulatedOtp, setSimulatedOtp] = useState('');
  const [otpTimer, setOtpTimer] = useState(30);
  const [canResend, setCanResend] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const { register, sendOtp, verifyOtp } = useAuth();
  const navigate = useNavigate();

  // OTP Resend Countdown
  useEffect(() => {
    let interval = null;
    if (showOtpModal && otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer((prev) => prev - 1);
      }, 1000);
    } else if (otpTimer === 0) {
      setCanResend(true);
    }
    return () => clearInterval(interval);
  }, [showOtpModal, otpTimer]);

  const toggleSkill = (skill) => {
    if (selectedSkills.includes(skill)) {
      setSelectedSkills([]);
    } else {
      setSelectedSkills([skill]);
    }
  };

  // Step 1: Validate Form & Request OTP
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) return setError('Please enter your full name.');
    if (mobile.length < 10) return setError('Please enter a valid 10-digit mobile number.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    if (role === 'worker' && selectedSkills.length === 0) {
      return setError('Please select 1 service option to continue.');
    }

    setSubmitting(true);
    const otpRes = await sendOtp(mobile, 'register');
    setSubmitting(false);

    if (otpRes.success) {
      setSimulatedOtp(otpRes.otp || '123456');
      setOtpCode('');
      setOtpError('');
      setOtpTimer(30);
      setCanResend(false);
      setShowOtpModal(true);
    } else {
      setError(otpRes.message || 'Failed to send verification OTP.');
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

  // Step 3: Verify OTP & Complete Registration
  const handleVerifyOtpAndRegister = async (e) => {
    e.preventDefault();
    setOtpError('');

    if (!otpCode || otpCode.length < 6) {
      setOtpError('Please enter the 6-digit OTP code sent to your mobile.');
      return;
    }

    setVerifyingOtp(true);
    const verifyRes = await verifyOtp(mobile, otpCode);

    if (!verifyRes.success) {
      setVerifyingOtp(false);
      setOtpError(verifyRes.message || 'Invalid or expired OTP.');
      return;
    }

    // OTP verified successfully -> Complete user registration
    const regRes = await register(name, mobile, password, role, selectedSkills, location);
    setVerifyingOtp(false);

    if (regRes.success) {
      localStorage.setItem('taskstream_has_registered', 'true');
      localStorage.setItem('taskstream_last_registered_mobile', mobile);
      setShowOtpModal(false);
      navigate(`/login?role=${role}&registered=true&mobile=${mobile}`);
    } else {
      setOtpError(regRes.message || 'Registration failed after verification.');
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

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Mobile Number *</label>
            <div className="relative">
              <Phone className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="tel"
                maxLength="10"
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                placeholder="10-digit Mobile Number"
                className="input-field pl-10"
                required
              />
            </div>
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

          <button
            type="submit"
            disabled={submitting}
            className={`btn-primary w-full py-3 mt-2 flex items-center justify-center gap-2 ${role === 'worker' ? 'bg-emerald-600 hover:bg-emerald-700' : ''}`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{submitting ? 'Sending OTP...' : `Verify Mobile & Register (${role.toUpperCase()})`}</span>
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

      {/* OTP Verification Modal */}
      {showOtpModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200 relative">
            <button
              type="button"
              onClick={() => setShowOtpModal(false)}
              className="absolute right-4 top-4 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center space-y-1.5 pt-1">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto border border-blue-100 shadow-sm">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-extrabold text-slate-900">Verify Mobile OTP</h3>
              <p className="text-xs text-slate-500">
                Enter the 6-digit verification code sent to <strong className="text-slate-700">+91 {mobile}</strong>
              </p>
            </div>

            {/* Simulated SMS Toast / Preview */}
            <div className="p-3 rounded-2xl bg-blue-50/80 border border-blue-200 text-blue-900 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-bold text-blue-800 text-[11px]">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Incoming SMS Preview</span>
                </div>
                <span className="text-[10px] text-blue-600 font-mono">Just now</span>
              </div>
              <p className="text-blue-950 font-medium">
                Your TaskStream verification code is <strong className="font-mono text-blue-700 text-sm tracking-wider">{simulatedOtp}</strong>. Valid for 5 minutes.
              </p>
              <button
                type="button"
                onClick={() => setOtpCode(simulatedOtp)}
                className="w-full mt-1 py-1 px-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-[11px] transition flex items-center justify-center gap-1"
              >
                ⚡ Autofill OTP: {simulatedOtp}
              </button>
            </div>

            {otpError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{otpError}</span>
              </div>
            )}

            <form onSubmit={handleVerifyOtpAndRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 text-center">
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  maxLength="6"
                  inputMode="numeric"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="• • • • • •"
                  className="w-full text-center tracking-[0.5em] text-2xl font-mono font-bold py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-slate-50"
                  autoFocus
                  required
                />
              </div>

              <button
                type="submit"
                disabled={verifyingOtp || otpCode.length !== 6}
                className="btn-primary w-full py-3 font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {verifyingOtp ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Verifying OTP...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Verify & Complete Registration</span>
                  </>
                )}
              </button>
            </form>

            <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
              <button
                type="button"
                onClick={() => setShowOtpModal(false)}
                className="text-slate-500 hover:text-slate-800 font-semibold"
              >
                ← Edit Mobile
              </button>

              <button
                type="button"
                disabled={!canResend}
                onClick={handleResendOtp}
                className={`font-bold flex items-center gap-1 ${
                  canResend ? 'text-blue-600 hover:underline cursor-pointer' : 'text-slate-400 cursor-not-allowed'
                }`}
              >
                <RefreshCw className={`w-3 h-3 ${!canResend ? 'opacity-50' : ''}`} />
                <span>{canResend ? 'Resend OTP' : `Resend in ${otpTimer}s`}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
