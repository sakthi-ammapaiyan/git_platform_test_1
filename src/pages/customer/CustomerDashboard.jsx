import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/StatusBadge';
import { Search, Calendar, Clock, CheckCircle2, AlertTriangle, ShieldAlert, Star, MapPin } from 'lucide-react';
import api from '../../services/api';

export default function CustomerDashboard() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        const [bkRes, recRes] = await Promise.all([
          api.get('/customers/bookings'),
          api.get('/customers/recommendations')
        ]);
        if (bkRes.data.success) setBookings(bkRes.data.data);
        if (recRes.data.success) setRecommended(recRes.data.data);
      } catch (err) {
        console.warn('Dashboard fetch fallback');
      } finally {
        setLoading(false);
      }
    };
    loadDashboardData();
  }, []);

  const totalBookings = bookings.length;
  const pendingBookings = bookings.filter(b => b.status === 'PENDING').length;
  const upcomingBookings = bookings.filter(b => b.status === 'ACCEPTED' || b.status === 'IN_PROGRESS').length;
  const completedBookings = bookings.filter(b => b.status === 'COMPLETED' || b.status === 'FINISHED').length;

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-900 rounded-3xl p-8 text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <span className="text-xs font-bold text-blue-300 uppercase tracking-wider">Customer Portal</span>
          <h1 className="text-3xl font-extrabold mt-1">Welcome back, {user?.name || 'Customer'}!</h1>
          <p className="text-blue-200 text-sm mt-1">Book trusted local professionals or trigger 24/7 emergency repair dispatch.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/customer/services" className="btn-primary bg-white text-blue-900 hover:bg-blue-50 border-0">
            <Search className="w-4 h-4 text-blue-600" /> Browse Services
          </Link>
          <Link to="/customer/emergency" className="btn-danger bg-rose-600 hover:bg-rose-700 shadow-lg shadow-rose-600/30">
            <ShieldAlert className="w-4 h-4 animate-pulse" /> Emergency Booking (₹800)
          </Link>
        </div>
      </div>

      {/* Sudden Emergency Quick Action Banner */}
      <div className="bg-rose-950/90 text-white p-6 rounded-3xl border border-rose-800/80 shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-md">
            <ShieldAlert className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-base text-white">Sudden Emergency Service Needed?</h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-rose-600 text-white">24/7 Priority</span>
            </div>
            <p className="text-xs text-rose-200 mt-0.5">
              Facing sudden leaks or power cuts? Book priority dispatch with <strong>15–30 min arrival</strong>. 
              <span className="text-rose-300 font-semibold ml-1">(Priority Rate: ₹800)</span>
            </p>
          </div>
        </div>
        <Link to="/customer/emergency" className="btn-danger text-xs px-5 py-2.5 shrink-0 w-full sm:w-auto text-center shadow-md">
          Book Emergency Service Now
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-stat">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500">Total Bookings</span>
            <h3 className="text-2xl font-extrabold text-slate-900">{totalBookings}</h3>
          </div>
        </div>

        <div className="card-stat">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500">Pending Requests</span>
            <h3 className="text-2xl font-extrabold text-slate-900">{pendingBookings}</h3>
          </div>
        </div>

        <div className="card-stat">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500">Upcoming / Active</span>
            <h3 className="text-2xl font-extrabold text-slate-900">{upcomingBookings}</h3>
          </div>
        </div>

        <div className="card-stat">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500">Completed Services</span>
            <h3 className="text-2xl font-extrabold text-slate-900">{completedBookings}</h3>
          </div>
        </div>
      </div>

      {/* Recent Bookings Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Recent Service Bookings</h3>
            <p className="text-xs text-slate-500">Track current status and worker assignments</p>
          </div>
          <Link to="/customer/bookings" className="text-xs font-bold text-blue-600 hover:underline">
            View All Bookings →
          </Link>
        </div>

        {bookings.length === 0 ? (
          <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h4 className="text-sm font-bold text-slate-700">No Service Bookings Yet</h4>
            <p className="text-xs text-slate-500 mt-1 mb-4">Book your first electrician, plumber, or painter today.</p>
            <Link to="/customer/services" className="btn-primary text-xs px-4 py-2 inline-flex">
              Book a Service
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="pb-3 px-2">Service</th>
                  <th className="pb-3 px-2">Assigned Worker</th>
                  <th className="pb-3 px-2">Date & Time</th>
                  <th className="pb-3 px-2">Location</th>
                  <th className="pb-3 px-2">Price</th>
                  <th className="pb-3 px-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {bookings.slice(0, 5).map((b) => (
                  <tr key={b.id || b.bookingId} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-2 font-bold text-slate-800">{b.serviceType}</td>
                    <td className="py-3.5 px-2 font-medium text-slate-600">{b.workerName}</td>
                    <td className="py-3.5 px-2 text-xs text-slate-500">{b.date} • {b.time}</td>
                    <td className="py-3.5 px-2 text-xs text-slate-500">{b.location}</td>
                    <td className="py-3.5 px-2 font-bold text-slate-900">₹{b.amount}</td>
                    <td className="py-3.5 px-2"><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recommended Workers */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 mb-4">Top Recommended Workers</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {recommended.slice(0, 4).map((w) => (
            <div key={w.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:shadow-md transition">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                  {w.name ? w.name.charAt(0) : 'W'}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">{w.name}</h4>
                  <span className="text-xs text-slate-500">{w.profession || w.skills?.[0]}</span>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200/60">
                <span className="flex items-center gap-1 font-bold text-amber-500">
                  <Star className="w-3.5 h-3.5 fill-current" /> {w.rating || 4.8}
                </span>
                <span className="font-bold text-slate-900">₹{w.hourlyRate || 400}/hr</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
