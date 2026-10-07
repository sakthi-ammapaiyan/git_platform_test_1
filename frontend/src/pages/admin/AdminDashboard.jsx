import React, { useState, useEffect } from 'react';
import { Users, Briefcase, Calendar, ShieldAlert, DollarSign, Sliders, Activity } from 'lucide-react';
import api from '../../services/api';

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalUsers: 14,
    totalWorkers: 4,
    totalBookings: 8,
    totalEmergencyBookings: 2,
    activeJobs: 3,
    completedJobs: 5,
    totalRevenue: 3850,
    platformStatus: 'OPERATIONAL'
  });

  useEffect(() => {
    const fetchAdminStats = async () => {
      try {
        const res = await api.get('/admin/dashboard');
        if (res.data.success && res.data.stats) {
          setStats(res.data.stats);
        }
      } catch (err) {
        console.warn('Admin stats fallback');
      }
    };
    fetchAdminStats();
  }, []);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="bg-slate-900 text-white rounded-3xl p-8 shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <span className="text-xs font-bold text-blue-400 uppercase tracking-wider">System Administration</span>
          <h1 className="text-3xl font-extrabold mt-1">Platform Operations & Control</h1>
          <p className="text-slate-400 text-sm mt-1">Monitor marketplace revenue, worker approvals, and emergency dispatches.</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-xs">
          <Activity className="w-4 h-4 animate-pulse" /> System Operational
        </div>
      </div>

      {/* Analytics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-stat">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500 block">Total Customers</span>
            <h3 className="text-2xl font-extrabold text-slate-900">{stats.totalUsers}</h3>
          </div>
        </div>

        <div className="card-stat">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <Briefcase className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500 block">Total Workers</span>
            <h3 className="text-2xl font-extrabold text-slate-900">{stats.totalWorkers}</h3>
          </div>
        </div>

        <div className="card-stat">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500 block">Total Bookings</span>
            <h3 className="text-2xl font-extrabold text-slate-900">{stats.totalBookings}</h3>
          </div>
        </div>

        <div className="card-stat">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500 block">Emergency Dispatches</span>
            <h3 className="text-2xl font-extrabold text-slate-900">{stats.totalEmergencyBookings}</h3>
          </div>
        </div>
      </div>

      {/* Revenue & Activity Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-900">Gross Platform Revenue</h3>
          <div className="text-4xl font-extrabold text-slate-900">₹{stats.totalRevenue}</div>
          <p className="text-xs text-slate-500">Gross revenue processed across completed bookings.</p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-900">Active Job Pipeline</h3>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-2xl bg-purple-50 border border-purple-100 text-center">
              <span className="text-xs font-bold text-purple-600 uppercase block">Active In-Progress</span>
              <span className="text-2xl font-extrabold text-slate-900">{stats.activeJobs}</span>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100 text-center">
              <span className="text-xs font-bold text-emerald-600 uppercase block">Finished Jobs</span>
              <span className="text-2xl font-extrabold text-slate-900">{stats.completedJobs}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
