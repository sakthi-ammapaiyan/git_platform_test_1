import React from 'react';

const statusConfig = {
  PENDING: { bg: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Pending' },
  NEW: { bg: 'bg-blue-50 text-blue-700 border-blue-200', label: 'New Request' },
  ACCEPTED: { bg: 'bg-blue-50 text-blue-700 border-blue-200', label: 'Accepted' },
  IN_PROGRESS: { bg: 'bg-purple-50 text-purple-700 border-purple-200', label: 'In Progress' },
  COMPLETED: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Completed' },
  FINISHED: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Finished' },
  REJECTED: { bg: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Rejected' },
  CANCELLED: { bg: 'bg-slate-100 text-slate-600 border-slate-200', label: 'Cancelled' },
  EMERGENCY: { bg: 'bg-rose-600 text-white border-rose-700 animate-pulse', label: '🚨 EMERGENCY' },
  verified: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Verified' },
  unverified: { bg: 'bg-slate-100 text-slate-600 border-slate-200', label: 'Unverified' }
};

export default function StatusBadge({ status }) {
  const key = (status || 'PENDING').toString().toUpperCase();
  const cfg = statusConfig[key] || statusConfig[status] || statusConfig.PENDING;

  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.bg}`}>
      {cfg.label}
    </span>
  );
}
