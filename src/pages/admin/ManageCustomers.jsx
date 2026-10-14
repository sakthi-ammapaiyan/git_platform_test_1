import React, { useState, useEffect } from 'react';
import { Users, Search, Trash2, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';

export default function ManageCustomers() {
  const [customers, setCustomers] = useState([
    { id: 'usr_9876543210', name: 'Anita Roy', mobile: '9876543210', status: 'Active', registeredAt: '2026-09-01' },
    { id: 'usr_9876543211', name: 'Vikram Seth', mobile: '9876543211', status: 'Active', registeredAt: '2026-09-02' },
    { id: 'usr_9876543212', name: 'David Lee', mobile: '9876543212', status: 'Active', registeredAt: '2026-09-03' }
  ]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const res = await api.get('/admin/customers');
        if (res.data.success && res.data.data.length > 0) {
          setCustomers(res.data.data);
        }
      } catch (err) {
        console.warn('Customers fetch fallback');
      }
    };
    fetchCustomers();
  }, []);

  const filtered = customers.filter(c => (c.name + c.mobile).toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Manage Customers</h1>
        <p className="text-sm text-slate-500">View customer accounts, registration dates, and activity status.</p>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm max-w-md">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer by name or mobile..."
            className="input-field pl-10"
          />
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="pb-3 px-2">Customer Name</th>
                <th className="pb-3 px-2">Mobile Number</th>
                <th className="pb-3 px-2">Registered Date</th>
                <th className="pb-3 px-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/80 transition">
                  <td className="py-3.5 px-2 font-bold text-slate-900">{c.name}</td>
                  <td className="py-3.5 px-2 text-slate-600 font-mono text-xs">{c.mobile}</td>
                  <td className="py-3.5 px-2 text-xs text-slate-500">{c.registeredAt || c.createdAt?.split('T')[0] || '2026-09-01'}</td>
                  <td className="py-3.5 px-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Active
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
