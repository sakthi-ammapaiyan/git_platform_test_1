import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Wrench, User, Phone, Lock, MapPin, CheckCircle2, AlertCircle } from 'lucide-react';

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
  const [uploadedDoc, setUploadedDoc] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const toggleSkill = (skill) => {
    if (selectedSkills.includes(skill)) {
      setSelectedSkills([]);
    } else {
      setSelectedSkills([skill]);
    }
  };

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
    const result = await register(name, mobile, password, role, selectedSkills, location);
    setSubmitting(false);

    if (result.success) {
      localStorage.setItem('taskstream_has_registered', 'true');
      localStorage.setItem('taskstream_last_registered_mobile', mobile);
      navigate(`/login?role=${role}&registered=true&mobile=${mobile}`);
    } else {
      setError(result.message || 'Registration failed.');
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
            className={`btn-primary w-full py-3 mt-2 ${role === 'worker' ? 'bg-emerald-600 hover:bg-emerald-700' : ''}`}
          >
            {submitting ? 'Registering...' : `Complete ${role.toUpperCase()} Registration`}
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
