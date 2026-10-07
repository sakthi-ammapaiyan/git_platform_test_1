import React, { useState, useEffect } from 'react';
import StatusBadge from '../../components/StatusBadge';
import { Calendar, MapPin, Search } from 'lucide-react';
import api from '../../services/api';

export default function ManageBookings() {
  const [bookings, setBookings] = useState([
    { id: 'bk_1', customerName: 'Anita Roy', workerName: 'Robert Miller', serviceType: 'Plumber', location: 'Andheri West', amount: 400, status: 'PENDING', date: '2026-09-10' },
    { id: 'bk_2', customerName: 'Vikram Seth', workerName: 'Sarah Jenkins', serviceType: 'Electrician', location: 'Bandra East', amount: 550, status: 'ACCEPTED', date: '2026-09-11' },
    { id: 'bk_3', customerName: 'David Lee', workerName: 'Daniel Cruz', serviceType: 'Painter', location: 'Juhu', amount: 700, status: 'COMPLETED', date: '2026-09-08' }
  ]);
  const [filter, setFilter] = useState('ALL');

  useEffect(() => {
    const fetchAllBookings = async () => {
      try {
        const res = await api.get('/admin/bookings');
        if (res.data.success && res.data.data.length > 0) {
          setBookings(res.data.data);
        }
      } catch (err) {
        console.warn('Admin bookings fetch fallback');
      }
    };
    fetchAllBookings();
  }, []);

  const filtered = bookings.filter((b) => {
    if (filter === 'ALL') return true;
    return (b.status || 'PENDING').toUpperCase() === filter;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Manage System Bookings</h1>
        <p className="text-sm text-slate-500">Monitor all customer bookings and emergency dispatches platform-wide.</p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 font-semibold text-xs text-slate-600">
        {['ALL', 'PENDING', 'ACCEPTED', 'COMPLETED', 'REJECTED'].map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-4 py-2 rounded-xl transition ${
              filter === tab ? 'bg-blue-600 text-white shadow-sm font-bold' : 'hover:bg-slate-100 text-slate-600'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="pb-3 px-2">Booking ID</th>
                <th className="pb-3 px-2">Service</th>
                <th className="pb-3 px-2">Customer</th>
                <th className="pb-3 px-2">Assigned Worker</th>
                <th className="pb-3 px-2">Location</th>
                <th className="pb-3 px-2">Amount</th>
                <th className="pb-3 px-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((b) => (
                <tr key={b.id || b.bookingId} className="hover:bg-slate-50/80 transition">
                  <td className="py-3.5 px-2 font-mono text-xs font-bold text-slate-600">{b.id || b.bookingId}</td>
                  <td className="py-3.5 px-2 font-bold text-slate-900">{b.serviceType}</td>
                  <td className="py-3.5 px-2 font-medium text-slate-700">{b.customerName}</td>
                  <td className="py-3.5 px-2 font-medium text-slate-700">{b.workerName}</td>
                  <td className="py-3.5 px-2 text-xs text-slate-500">{b.location}</td>
                  <td className="py-3.5 px-2 font-bold text-slate-900">₹{b.amount}</td>
                  <td className="py-3.5 px-2"><StatusBadge status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
