import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { validateIndianMobile } from '../utils/phoneValidation';
import { getApiBaseUrl } from '../services/api';
import {
  Wrench,
  User,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  MapPin,
  CheckCircle2,
  AlertCircle,
  RefreshCw
} from 'lucide-react';

const availableSkills = [
  'Driver',
  'Electrician',
  'Plumber',
  'Painter',
  'Cleaner',
  'AC Technician',
  'Carpenter',
  'Appliance Repair',
  'Gardener'
];

export const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const mustRegisterNotice = searchParams.get('must_register') === 'true';
  const [role, setRole] = useState<'customer' | 'worker'>((searchParams.get('role') as any) || 'customer');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState(searchParams.get('mobile') || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [location, setLocation] = useState('');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [regSuccess, setRegSuccess] = useState(false);

  const { register } = useAuth();
  const { language } = useLanguage();
  const navigate = useNavigate();

  const toggleSkill = (skill: string) => {
    if (selectedSkills.includes(skill)) {
      setSelectedSkills(selectedSkills.filter((s) => s !== skill));
    } else {
      setSelectedSkills([...selectedSkills, skill]);
    }
  };

  // ── Final Direct Submit (No OTP Required) ───────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const phoneValidation = validateIndianMobile(mobile);
    if (!phoneValidation.isValid) {
      return setError(
        language === 'ta'
          ? 'சரியான 10 இலக்க மொபைல் எண்ணை உள்ளிடவும்.'
          : phoneValidation.error
      );
    }
    const cleanMobile = phoneValidation.normalized;

    if (!name.trim()) {
      return setError(
        language === 'ta'
          ? 'தயவுசெய்து உங்கள் முழு பெயரை உள்ளிடவும்.'
          : 'Please enter your full name.'
      );
    }

    if (password.length < 6) {
      return setError(
        language === 'ta'
          ? 'கடவுச்சொல் குறைந்தது 6 எழுத்துக்களாக இருக்க வேண்டும்.'
          : 'Password must be at least 6 characters.'
      );
    }

    if (role === 'worker' && selectedSkills.length === 0) {
      return setError(
        language === 'ta'
          ? 'தொடர குறைந்தபட்சம் 1 சேவைத் துறையைத் தேர்ந்தெடுக்கவும்.'
          : 'Please select at least 1 service trade skill to continue.'
      );
    }

    setSubmitting(true);
    try {
      // 1. Frontend pre-check for duplicate mobile number across all roles
      try {
        const backendUrl = getApiBaseUrl();
        const checkRes = await fetch(`${backendUrl}/auth/check-phone`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone_number: cleanMobile })
        });
        if (checkRes.ok) {
          const checkData = await checkRes.json();
          if (checkData.exists) {
            setError('This mobile number is already registered.');
            setSubmitting(false);
            return;
          }
        }
      } catch (checkErr) {
        // Fallback to register API handling
      }

      const regRes = await register({
        name: name.trim(),
        mobile: cleanMobile,
        email: email.trim() || undefined,
        password,
        role,
        skills: role === 'worker' ? selectedSkills : [],
        location: location.trim()
      });

      if (regRes.success) {
        setRegSuccess(true);
        localStorage.setItem('taskstream_has_registered', 'true');
        localStorage.setItem('taskstream_last_registered_mobile', cleanMobile);

        // Automatically forward to login page
        setTimeout(() => {
          navigate(`/login?role=${role}&registered=true&mobile=${cleanMobile}`);
        }, 1200);
      } else {
        setError(regRes.message || 'Registration failed.');
      }
    } catch (err: any) {
      setError(err?.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 bg-cover bg-center bg-no-repeat relative"
      style={{
        backgroundImage: `linear-gradient(135deg, rgba(255, 255, 255, 0.4) 0%, rgba(15, 23, 42, 0.5) 100%), url('/images/peacock-flowers-bg.jpg')`,
        backgroundAttachment: 'fixed'
      }}
    >
      <div className="bg-white/95 backdrop-blur-xl w-full max-w-lg p-6 sm:p-8 rounded-3xl border border-white/80 shadow-2xl space-y-6 relative">
        {/* Accent Bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-teal-500 via-blue-600 to-indigo-600 rounded-t-3xl"></div>

        <div className="text-center space-y-2 pt-1">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-teal-500 to-blue-600 text-white flex items-center justify-center mx-auto shadow-md shadow-blue-500/20">
            <Wrench className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">
            {language === 'ta' ? 'புதிய கணக்கை உருவாக்கவும்' : 'Sakthi Seva Registration'}
          </h2>
          <p className="text-sm text-slate-500">
            {language === 'ta' ? 'கூட்டுறவு சேவைத் தளத்தில் இணையுங்கள்' : 'Join the Cooperative Gig Services Platform'}
          </p>
        </div>

        {/* Notice if redirected from login */}
        {mustRegisterNotice && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-1">
            <div className="flex items-center gap-2 font-bold text-rose-700 text-sm">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{language === 'ta' ? 'முதலில் பதிவுசெய்க, பின்னர் உள்நுழைக' : 'First Register, Then Only Login'}</span>
            </div>
            <p className="text-rose-800 leading-relaxed text-[11px]">
              {language === 'ta'
                ? 'உங்கள் கணக்கு இன்னும் பதிவு செய்யப்படவில்லை. கீழே உள்ள படிவத்தை பூர்த்தி செய்து பதிவு செய்யவும்.'
                : 'Account not found. Please register below to create your account and access login.'}
            </p>
          </div>
        )}

        {/* Role Toggle Tabs */}
        <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1.5 rounded-2xl font-semibold text-xs text-slate-600">
          <button
            type="button"
            onClick={() => {
              setRole('customer');
              setError(null);
            }}
            className={`py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 ${
              role === 'customer'
                ? 'bg-white text-blue-600 shadow-sm font-bold border border-slate-200/50'
                : 'hover:bg-slate-200/50'
            }`}
          >
            <span>🛍️</span>
            <span>{language === 'ta' ? 'வாடிக்கையாளர் கணக்கு' : 'Customer Account'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('worker');
              setError(null);
            }}
            className={`py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 ${
              role === 'worker'
                ? 'bg-white text-emerald-600 shadow-sm font-bold border border-slate-200/50'
                : 'hover:bg-slate-200/50'
            }`}
          >
            <span>🔧</span>
            <span>{language === 'ta' ? 'சேவைத் தொழிலாளர்' : 'Service Worker'}</span>
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold space-y-3" role="alert">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed flex-1 text-rose-900">{error}</span>
            </div>
            {error.includes("already registered") && (
              <div className="pt-1 flex flex-wrap items-center gap-2.5">
                <Link
                  to={`/login?role=${role}&mobile=${mobile.replace(/\D/g, '').slice(-10)}`}
                  className="inline-flex items-center justify-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  {language === 'ta' ? 'உள்நுழைக (Login) →' : 'Login Now →'}
                </Link>
                <Link
                  to={`/login?role=${role}&mobile=${mobile.replace(/\D/g, '').slice(-10)}&forgot=true`}
                  className="text-xs text-blue-700 hover:text-blue-900 underline font-semibold"
                >
                  {language === 'ta' ? 'கடவுச்சொல் மறந்துவிட்டதா?' : 'Forgot Password?'}
                </Link>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Full Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {language === 'ta' ? 'முழுப் பெயர் *' : 'Full Name *'}
            </label>
            <div className="relative">
              <User className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={language === 'ta' ? 'உங்கள் முழு பெயர்' : 'e.g. Senthil Kumar'}
                className="w-full px-3.5 py-3 pl-10 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none text-sm font-medium transition-all"
                required
              />
            </div>
          </div>

          {/* Mobile Number (Standard +91, No OTP) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {language === 'ta' ? 'மொபைல் எண் (Mobile Number) *' : 'Mobile Number (+91) *'}
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-3.5 text-xs font-bold text-slate-500 select-none">
                +91
              </span>
              <input
                type="tel"
                maxLength={16}
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value);
                  setError(null);
                }}
                onBlur={async () => {
                  const check = validateIndianMobile(mobile);
                  if (mobile.trim() && !check.isValid) {
                    setError(check.error);
                    return;
                  }
                  if (check.isValid) {
                    try {
                      const backendUrl = getApiBaseUrl();
                      const res = await fetch(`${backendUrl}/auth/check-phone`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ phone_number: check.normalized })
                      });
                      if (res.ok) {
                        const data = await res.json();
                        if (data.exists) {
                          setError('This mobile number is already registered.');
                        }
                      }
                    } catch (e) {
                      // Handled on submit
                    }
                  }
                }}
                placeholder="98765 43210"
                className="w-full px-3.5 py-3 pl-12 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none text-sm font-medium transition-all"
                required
              />
            </div>
          </div>

          {/* Email Address (Optional) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {language === 'ta' ? 'மின்னஞ்சல் முகவரி (விருப்பத்தேர்வு)' : 'Email Address (Optional)'}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="senthil@example.com"
                className="w-full px-3.5 py-3 pl-10 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none text-sm font-medium transition-all"
              />
            </div>
          </div>

          {/* Create Password */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {language === 'ta' ? 'கடவுச்சொல்லை உருவாக்கவும் *' : 'Create Password *'}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={language === 'ta' ? 'குறைந்தது 6 எழுத்துக்கள்' : 'At least 6 characters'}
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

          {/* Location / Area */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {language === 'ta' ? 'இருப்பிடம் / நகரம்' : 'Location / District / City'}
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={language === 'ta' ? 'எ.கா. காந்திபுரம், கோயம்புத்தூர்' : 'e.g. Coimbatore, Tamil Nadu'}
                className="w-full px-3.5 py-3 pl-10 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none text-sm font-medium transition-all"
              />
            </div>
          </div>

          {/* Worker Skill Selection */}
          {role === 'worker' && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                {language === 'ta' ? 'சேவைத் திறன் / வகையைத் தேர்வுசெய்க *' : 'Select Trade Skills / Categories *'}
              </label>
              <p className="text-[11px] text-slate-500">
                {language === 'ta'
                  ? 'உங்கள் கூட்டுறவுத் தொழிலாளர் சுயவிவரத்திற்கான பணிகளைத் தேர்ந்தெடுக்கவும்.'
                  : 'Choose the trades for which you provide certified services.'}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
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
              <span>{language === 'ta' ? 'கணக்கு பதிவு செய்யப்பட்டது! உள்நுழைவுப் பக்கத்திற்கு செல்கிறது...' : 'Registration successful! Redirecting to Sign In...'}</span>
            </div>
          )}

          {/* Direct Submit Button */}
          <button
            type="submit"
            disabled={
              submitting ||
              regSuccess ||
              !mobile ||
              mobile.length !== 10 ||
              !name.trim() ||
              password.length < 6 ||
              (role === 'worker' && selectedSkills.length === 0)
            }
            className={`w-full py-3.5 px-4 rounded-xl font-bold text-white transition-all transform active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm shadow-md ${
              role === 'worker'
                ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/25'
                : 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/25'
            }`}
          >
            {submitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>{language === 'ta' ? 'தளத்தில் பதிவு செய்கிறது...' : 'Registering Account...'}</span>
              </>
            ) : regSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-white" />
                <span>{language === 'ta' ? 'கணக்கு பதிவு செய்யப்பட்டது! →' : 'Account Registered! Opening Login →'}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-white/90" />
                <span>
                  {language === 'ta'
                    ? `${role === 'worker' ? 'தொழிலாளர்' : 'வாடிக்கையாளர்'} கணக்கை உருவாக்கவும் →`
                    : `Create ${role === 'worker' ? 'Worker' : 'Customer'} Account →`}
                </span>
              </>
            )}
          </button>
        </form>

        <div className="text-center pt-2 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            {language === 'ta' ? 'ஏற்கனவே கணக்கு உள்ளதா?' : 'Already have an account?'}{' '}
            <Link to="/login" className="text-blue-600 font-bold hover:underline">
              {language === 'ta' ? 'உள்நுழையவும் (Sign In)' : 'Sign In'}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
