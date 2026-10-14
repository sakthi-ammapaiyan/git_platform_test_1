import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext';

export const CustomerDashboard: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const categories = [
    { id: 'electrical', name: language === 'ta' ? 'மின்சார பழுதுபார்ப்பு' : 'Electrical Repair', icon: '⚡', price: '₹299 onwards' },
    { id: 'plumbing', name: language === 'ta' ? 'பிளம்பிங் & குழாய் வேலை' : 'Plumbing Services', icon: '🔧', price: '₹249 onwards' },
    { id: 'painting', name: language === 'ta' ? 'வீட்டு வர்ணம் பூசுதல்' : 'Home Painting', icon: '🎨', price: '₹799 onwards' },
    { id: 'cleaning', name: language === 'ta' ? 'ஆழ்ந்த தூய்மைப்பணி' : 'Deep Cleaning', icon: '🧹', price: '₹499 onwards' },
    { id: 'ac', name: language === 'ta' ? 'ஏர் கண்டிஷனர் சேவை' : 'AC Repair & Service', icon: '❄️', price: '₹399 onwards' }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Top Welcome Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 sm:p-8 mb-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-blue-100/50 to-teal-100/40 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-bold text-blue-700 mb-3">
              <span className="w-2 h-2 rounded-full bg-blue-600"></span>
              <span>{t.customerDashboardTitle}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {language === 'ta' ? `வணக்கம், ${user?.fullName || 'பயனர்'}!` : `Welcome, ${user?.fullName || 'Customer'}!`}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {language === 'ta'
                ? 'உங்கள் வீட்டின் தேவைகளுக்கு நம்பகமான கைவினைஞர்களை எளிதாக பதிவு செய்யுங்கள்.'
                : 'Book verified local trade experts for home repairs and maintenance.'}
            </p>
          </div>

          {/* Verification Badge */}
          <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700">
              <span>🛡️</span>
              <span>{t.verifiedPhoneBadge}</span>
              <span>✓</span>
            </div>
            <span className="text-xs font-semibold text-slate-500 font-mono">
              {user?.phoneNumber}
            </span>
          </div>
        </div>
      </div>

      {/* Services Grid */}
      <div className="mb-10">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900">
            {language === 'ta' ? 'கிடைக்கும் சேவைகள்' : 'Available Home Services'}
          </h2>
          <span className="text-xs font-semibold text-teal-600">
            {language === 'ta' ? 'அனைத்து சேவைகளும் சரிபார்க்கப்பட்டவை' : '100% Verified Workers'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => (
            <div
              key={cat.id}
              onClick={() => setSelectedCategory(cat.name)}
              className={`p-5 rounded-2xl border transition-all cursor-pointer ${
                selectedCategory === cat.name
                  ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-500/20 shadow-md'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-blue-50 to-teal-50 border border-slate-100 flex items-center justify-center text-2xl mb-3 shadow-inner">
                {cat.icon}
              </div>
              <h3 className="font-bold text-slate-900 text-base">{cat.name}</h3>
              <p className="text-xs font-semibold text-teal-700 mt-1">{cat.price}</p>
              <button
                type="button"
                className="mt-4 w-full py-2 px-3 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
              >
                {language === 'ta' ? 'இப்போதே பதிவு செய்' : 'Request Service'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Account Details & Status Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm">
        <h3 className="text-base font-bold text-slate-900 mb-4">
          {language === 'ta' ? 'கணக்கு விவரங்கள்' : 'Profile & Security Information'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block mb-1">UID</span>
            <span className="font-mono font-bold text-slate-800 break-all">{user?.uid}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block mb-1">{language === 'ta' ? 'கணக்கு நிலை' : 'Account Status'}</span>
            <span className="font-bold text-emerald-600 uppercase tracking-wider">{user?.accountStatus}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block mb-1">{language === 'ta' ? 'பதிவு செய்யப்பட்ட தேதி' : 'Member Since'}</span>
            <span className="font-bold text-slate-800">
              {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Active'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerDashboard;
