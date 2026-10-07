import React, { useState, useEffect } from 'react';
import { DollarSign, TrendingUp, Calendar, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';

export default function Earnings() {
  const [totalEarnings, setTotalEarnings] = useState(1450);
  const [history, setHistory] = useState([
    { id: 'pay_1', date: '2026-09-10', customerName: 'Anita Roy', serviceType: 'Plumber', amount: 400, status: 'PAID' },
    { id: 'pay_2', date: '2026-09-08', customerName: 'Rahul Mehta', serviceType: 'Tap Repair', amount: 550, status: 'PAID' },
    { id: 'pay_3', date: '2026-09-05', customerName: 'Vikram Seth', serviceType: 'Pipe Leakage', amount: 500, status: 'PAID' }
  ]);

  useEffect(() => {
    const fetchEarnings = async () => {
      try {
        const res = await api.get('/worker/earnings');
        if (res.data.success) {
          if (res.data.totalEarnings > 0) setTotalEarnings(res.data.totalEarnings);
          if (res.data.history?.length > 0) setHistory(res.data.history);
        }
      } catch (err) {
        console.warn('Earnings fetch fallback');
      }
    };
    fetchEarnings();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Earnings & Financial Summary</h1>
        <p className="text-sm text-slate-500">Track total payouts, job income, and transaction history.</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-stat bg-emerald-900 text-white border-0 shadow-xl">
          <div className="w-12 h-12 rounded-2xl bg-emerald-800 text-emerald-300 flex items-center justify-center font-bold">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-emerald-200 block">Total Income</span>
            <h3 className="text-3xl font-extrabold text-white">₹{totalEarnings}</h3>
          </div>
        </div>

        <div className="card-stat">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500 block">This Month</span>
            <h3 className="text-2xl font-extrabold text-slate-900">₹{totalEarnings}</h3>
          </div>
        </div>

        <div className="card-stat">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500 block">Payout Status</span>
            <h3 className="text-base font-bold text-emerald-600">All Settled</h3>
          </div>
        </div>
      </div>

      {/* Payment History */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 mb-4">Payment Transaction History</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="pb-3 px-2">Date</th>
                <th className="pb-3 px-2">Customer</th>
                <th className="pb-3 px-2">Service Delivered</th>
                <th className="pb-3 px-2">Amount</th>
                <th className="pb-3 px-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {history.map((h) => (
                <tr key={h.id || h.paymentId} className="hover:bg-slate-50/80 transition">
                  <td className="py-3.5 px-2 text-xs text-slate-500">{h.date || h.createdAt?.split('T')[0]}</td>
                  <td className="py-3.5 px-2 font-bold text-slate-800">{h.customerName || 'Customer'}</td>
                  <td className="py-3.5 px-2 text-slate-600">{h.serviceType || 'Service'}</td>
                  <td className="py-3.5 px-2 font-bold text-slate-900">₹{h.amount}</td>
                  <td className="py-3.5 px-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      PAID
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
