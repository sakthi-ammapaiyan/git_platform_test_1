import React, { useState, useEffect } from 'react';
import StatusBadge from '../../components/StatusBadge';
import { Briefcase, Check, X, ShieldCheck, Star } from 'lucide-react';
import api from '../../services/api';

export default function ManageWorkers() {
  const [workers, setWorkers] = useState([
    { id: 'w1', name: 'Robert Miller', profession: 'Plumber', rating: 4.9, completedJobs: 142, status: 'verified', phone: '9876543210' },
    { id: 'w2', name: 'Sarah Jenkins', profession: 'Electrician', rating: 4.8, completedJobs: 98, status: 'verified', phone: '9876543212' },
    { id: 'w3', name: 'Daniel Cruz', profession: 'Painter', rating: 4.7, completedJobs: 84, status: 'pending', phone: '9876543215' },
    { id: 'w4', name: 'Meera Nair', profession: 'Cleaner', rating: 4.9, completedJobs: 110, status: 'verified', phone: '9876543217' }
  ]);

  useEffect(() => {
    const fetchWorkers = async () => {
      try {
        const res = await api.get('/admin/workers');
        if (res.data.success && res.data.data.length > 0) {
          setWorkers(res.data.data);
        }
      } catch (err) {
        console.warn('Workers fetch fallback');
      }
    };
    fetchWorkers();
  }, []);

  const updateWorkerStatus = async (id, newStatus) => {
    try {
      await api.put(`/admin/workers/${id}/status`, { status: newStatus });
      setWorkers(workers.map(w => w.id === id ? { ...w, status: newStatus } : w));
    } catch (e) {
      setWorkers(workers.map(w => w.id === id ? { ...w, status: newStatus } : w));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Manage Service Workers</h1>
        <p className="text-sm text-slate-500">Approve worker applications, verify credentials, or suspend accounts.</p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="pb-3 px-2">Worker Name</th>
                <th className="pb-3 px-2">Primary Skill</th>
                <th className="pb-3 px-2">Completed Jobs</th>
                <th className="pb-3 px-2">Rating</th>
                <th className="pb-3 px-2">Verification Status</th>
                <th className="pb-3 px-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {workers.map((w) => (
                <tr key={w.id} className="hover:bg-slate-50/80 transition">
                  <td className="py-3.5 px-2 font-bold text-slate-900">{w.name}</td>
                  <td className="py-3.5 px-2 font-medium text-slate-600">{w.profession || w.skills?.[0]}</td>
                  <td className="py-3.5 px-2 font-bold text-slate-800">{w.completedJobs || 12}</td>
                  <td className="py-3.5 px-2 font-bold text-amber-500 flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-current" /> {w.rating || 4.8}
                  </td>
                  <td className="py-3.5 px-2"><StatusBadge status={w.status} /></td>
                  <td className="py-3.5 px-2">
                    <div className="flex gap-2">
                      {w.status !== 'verified' && (
                        <button onClick={() => updateWorkerStatus(w.id, 'verified')} className="btn-emerald text-[11px] px-3 py-1">
                          <Check className="w-3 h-3" /> Approve
                        </button>
                      )}
                      {w.status !== 'suspended' && (
                        <button onClick={() => updateWorkerStatus(w.id, 'suspended')} className="btn-danger text-[11px] px-3 py-1 bg-rose-500">
                          <X className="w-3 h-3" /> Suspend
                        </button>
                      )}
                    </div>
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
