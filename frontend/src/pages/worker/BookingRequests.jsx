import React, { useState, useEffect } from 'react';
import StatusBadge from '../../components/StatusBadge';
import { Clock, MapPin, Check, X } from 'lucide-react';
import api from '../../services/api';

export default function BookingRequests() {
  const [requests, setRequests] = useState([]);

  useEffect(() => {
    const fetchRequests = async () => {
      try {
        const res = await api.get('/worker/requests');
        if (res.data.success) setRequests(res.data.data);
      } catch (err) {
        console.warn('Fetch requests fallback');
      }
    };
    fetchRequests();
  }, []);

  const handleAccept = async (id) => {
    try {
      await api.put(`/bookings/${id}/accept`);
      setRequests(requests.filter(r => (r.id || r.bookingId) !== id));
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Job Requests</h1>
        <p className="text-sm text-slate-500">Review pending service requests and respond promptly.</p>
      </div>

      <div className="space-y-4">
        {requests.length === 0 ? (
          <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center">
            <Clock className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-slate-700">No Pending Requests</h3>
            <p className="text-xs text-slate-500 mt-1">Check back soon for new service requests from nearby customers.</p>
          </div>
        ) : (
          requests.map((r) => (
            <div key={r.id || r.bookingId} className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <span className="text-lg font-bold text-slate-900">{r.serviceType}</span>
                  <StatusBadge status={r.status} />
                </div>
                <div className="text-xs text-slate-500 space-y-1">
                  <p><strong>Customer:</strong> {r.customerName} ({r.customerMobile})</p>
                  <p className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-slate-400" /> {r.location}</p>
                  <p><strong>Date & Time:</strong> {r.date} at {r.time}</p>
                  {r.description && <p className="text-slate-600 italic font-normal">"{r.description}"</p>}
                </div>
              </div>

              <div className="flex items-center gap-3 w-full md:w-auto pt-3 md:pt-0 border-t md:border-t-0 border-slate-100">
                <span className="text-base font-extrabold text-slate-900 mr-2">₹{r.amount}</span>
                <button onClick={() => handleAccept(r.id || r.bookingId)} className="btn-emerald text-xs px-4 py-2 flex-1 md:flex-none">
                  <Check className="w-4 h-4" /> Accept Job
                </button>
                <button onClick={() => handleReject(r.id || r.bookingId)} className="btn-secondary text-xs px-4 py-2 flex-1 md:flex-none">
                  <X className="w-4 h-4" /> Reject
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
