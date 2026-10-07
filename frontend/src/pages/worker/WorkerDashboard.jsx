import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/StatusBadge';
import { Clock, Briefcase, CheckCircle2, DollarSign, Star, Check, X, MapPin } from 'lucide-react';
import api from '../../services/api';

export default function WorkerDashboard() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [activeJobs, setActiveJobs] = useState([]);
  const [completedJobs, setCompletedJobs] = useState([]);
  const [earnings, setEarnings] = useState(0);
  const [ratingStats, setRatingStats] = useState({ averageRating: 4.8, totalReviews: 14 });

  useEffect(() => {
    const loadWorkerData = async () => {
      try {
        const [reqRes, actRes, compRes, earnRes, rateRes] = await Promise.all([
          api.get('/worker/requests'),
          api.get('/worker/active-jobs'),
          api.get('/worker/completed-jobs'),
          api.get('/worker/earnings'),
          api.get('/worker/ratings')
        ]);
        if (reqRes.data.success) setRequests(reqRes.data.data);
        if (actRes.data.success) setActiveJobs(actRes.data.data);
        if (compRes.data.success) setCompletedJobs(compRes.data.data);
        if (earnRes.data.success) setEarnings(earnRes.data.totalEarnings || 0);
        if (rateRes.data.success) setRatingStats(rateRes.data);
      } catch (err) {
        console.warn('Worker dashboard fallback');
      }
    };
    loadWorkerData();
  }, []);

  const handleAccept = async (id) => {
    try {
      await api.put(`/bookings/${id}/accept`);
      setRequests(requests.filter(r => (r.id || r.bookingId) !== id));
      const acceptedItem = requests.find(r => (r.id || r.bookingId) === id);
      if (acceptedItem) setActiveJobs([...activeJobs, { ...acceptedItem, status: 'ACCEPTED' }]);
    } catch (e) {
      setRequests(requests.filter(r => (r.id || r.bookingId) !== id));
    }
  };

  const handleReject = async (id) => {
    try {
      await api.put(`/bookings/${id}/reject`);
      setRequests(requests.filter(r => (r.id || r.bookingId) !== id));
    } catch (e) {
      setRequests(requests.filter(r => (r.id || r.bookingId) !== id));
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 to-emerald-950 rounded-3xl p-8 text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Worker Dashboard</span>
          <h1 className="text-3xl font-extrabold mt-1">Welcome back, {user?.name || 'Worker'}!</h1>
          <div className="flex flex-wrap items-center gap-2 mt-2.5">
            <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
              🛠️ Work Category: {user?.skills?.length ? user.skills.join(', ') : (user?.profession || 'Verified Specialist')}
            </span>
            <span className="px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-500/30 flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-current text-amber-400" /> Rating: {ratingStats.averageRating || 4.8}★ ({ratingStats.totalReviews || 14} Reviews)
            </span>
          </div>
          <p className="text-slate-300 text-sm mt-3">You have {requests.length} new customer booking requests waiting for response.</p>
        </div>
        <div className="flex gap-3">
          <Link to="/worker/requests" className="btn-emerald text-sm">
            View All Requests ({requests.length})
          </Link>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="card-stat">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block">New Requests</span>
            <h3 className="text-xl font-extrabold text-slate-900">{requests.length}</h3>
          </div>
        </div>

        <div className="card-stat">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block">Active Jobs</span>
            <h3 className="text-xl font-extrabold text-slate-900">{activeJobs.length}</h3>
          </div>
        </div>

        <div className="card-stat">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block">Completed Jobs</span>
            <h3 className="text-xl font-extrabold text-slate-900">{completedJobs.length}</h3>
          </div>
        </div>

        <div className="card-stat">
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block">Total Earnings</span>
            <h3 className="text-xl font-extrabold text-slate-900">₹{earnings}</h3>
          </div>
        </div>

        <div className="card-stat">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center font-bold">
            <Star className="w-5 h-5 fill-current" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block">Avg Rating</span>
            <h3 className="text-xl font-extrabold text-slate-900">{ratingStats.averageRating || 4.8}★</h3>
          </div>
        </div>
      </div>

      {/* New Booking Requests */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Incoming Job Requests</h3>
            <p className="text-xs text-slate-500">Accept or reject pending customer requests</p>
          </div>
        </div>

        {requests.length === 0 ? (
          <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-600">No Pending Requests</p>
            <p className="text-xs text-slate-400">New customer requests will appear here in real time.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((r) => (
              <div key={r.id || r.bookingId} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{r.serviceType}</span>
                    <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">₹{r.amount}</span>
                  </div>
                  <p className="text-xs text-slate-500">Customer: <strong>{r.customerName}</strong> ({r.customerMobile})</p>
                  <p className="text-xs text-slate-500 flex items-center gap-1"><MapPin className="w-3 h-3 text-slate-400" /> {r.location}</p>
                </div>

                <div className="flex gap-2 w-full md:w-auto">
                  <button onClick={() => handleAccept(r.id || r.bookingId)} className="btn-emerald text-xs px-4 py-2 flex-1 md:flex-none">
                    <Check className="w-4 h-4" /> Accept Job
                  </button>
                  <button onClick={() => handleReject(r.id || r.bookingId)} className="btn-secondary text-xs px-4 py-2 flex-1 md:flex-none">
                    <X className="w-4 h-4" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
