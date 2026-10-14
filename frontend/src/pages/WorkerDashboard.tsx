import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext';

export const WorkerDashboard: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [isAvailable, setIsAvailable] = useState(true);

  const isPending = user?.workerVerificationStatus === 'pending';
  const isApproved = user?.workerVerificationStatus === 'approved';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Top Welcome Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 sm:p-8 mb-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-teal-100/50 to-blue-100/40 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-xs font-bold text-teal-700 mb-3">
              <span className="w-2 h-2 rounded-full bg-teal-600"></span>
              <span>{t.workerDashboardTitle}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {language === 'ta' ? `வணக்கம், ${user?.fullName || 'பணியாளர்'}!` : `Welcome, ${user?.fullName || 'Worker'}!`}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {language === 'ta'
                ? 'உங்கள் வர்த்தகத் திறன்களை நிர்வகித்து வாடிக்கையாளர் அழைப்புகளைப் பெறுங்கள்.'
                : 'Manage your trade services, incoming customer jobs, and daily earnings.'}
            </p>
          </div>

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

      {/* Cooperative Admin Verification Status Banner */}
      {isPending && (
        <div className="mb-8 p-5 sm:p-6 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm animate-fadeIn">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center text-xl shrink-0">
              ⏳
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-900">{t.workerPendingNotice}</h3>
              <p className="text-xs text-amber-700 mt-0.5 max-w-2xl leading-relaxed">
                {t.workerPendingDesc}
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-200 text-amber-900 shrink-0">
            {t.pendingApprovalBadge}
          </span>
        </div>
      )}

      {isApproved && (
        <div className="mb-8 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
          <span className="text-xl">🎉</span>
          <p className="text-xs font-bold text-emerald-800">
            {language === 'ta'
              ? 'உங்கள் கணக்கு கூட்டுறவு நிர்வாகியால் முழுமையாக அங்கீகரிக்கப்பட்டுள்ளது. நீங்கள் இப்போது நேரடி வாடிக்கையாளர் வேலைகளை ஏற்கலாம்!'
              : 'Your worker profile has been fully verified and approved by marketplace administrators. You are eligible to receive live service bookings!'}
          </p>
        </div>
      )}

      {/* Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 mb-1">
            {language === 'ta' ? 'இன்றைய வேலைகள்' : 'Active Jobs'}
          </div>
          <div className="text-2xl font-black text-slate-900">
            {isApproved ? '3' : '0 (Pending Approval)'}
          </div>
          <span className="text-[11px] text-teal-600 font-semibold mt-1 block">
            {isApproved ? '+2 upcoming requests' : 'Requires admin verification'}
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 mb-1">
            {language === 'ta' ? 'வாராந்திர வருமானம்' : 'Weekly Earnings'}
          </div>
          <div className="text-2xl font-black text-slate-900">₹0.00</div>
          <span className="text-[11px] text-slate-400 font-semibold mt-1 block">Direct UPI Settlement</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500 mb-1">
              {language === 'ta' ? 'ஆன்லைன் நிலை' : 'Service Status'}
            </div>
            <div className={`text-base font-bold ${isAvailable ? 'text-emerald-600' : 'text-slate-500'}`}>
              {isAvailable ? 'Online & Available' : 'Offline'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsAvailable(!isAvailable)}
            className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
              isAvailable ? 'bg-emerald-500 justify-end' : 'bg-slate-300 justify-start'
            }`}
          >
            <div className="bg-white w-4 h-4 rounded-full shadow-md"></div>
          </button>
        </div>
      </div>

      {/* Profile Details Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm">
        <h3 className="text-base font-bold text-slate-900 mb-4">
          {language === 'ta' ? 'பணியாளர் சான்றுகள்' : 'Worker Verification Credentials'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block mb-1">UID</span>
            <span className="font-mono font-bold text-slate-800 break-all">{user?.uid}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block mb-1">Verification Status</span>
            <span className="font-bold text-amber-700 uppercase tracking-wider">
              {user?.workerVerificationStatus}
            </span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block mb-1">Phone Verification</span>
            <span className="font-bold text-emerald-600">
              Verified SMS OTP (E.164)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WorkerDashboard;
