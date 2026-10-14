import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext';
import { userService } from '../services/userService';
import { UserProfile } from '../types/user';

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoadingUsers(true);
    try {
      const data = await userService.getAllUsers();
      setUsers(data);
    } catch (e) {
      console.error('Failed to load users:', e);
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleApproveWorker = async (uid: string, name: string) => {
    try {
      await userService.approveWorker(uid);
      setActionNotice(`Worker "${name}" has been approved successfully!`);
      await loadUsers();
      setTimeout(() => setActionNotice(null), 4000);
    } catch (err: any) {
      alert(`Approval failed: ${err.message}`);
    }
  };

  const handleToggleSuspension = async (u: UserProfile) => {
    try {
      await userService.toggleUserSuspension(u.uid, u.accountStatus);
      const next = u.accountStatus === 'suspended' ? 'activated' : 'suspended';
      setActionNotice(`User account "${u.fullName}" ${next}.`);
      await loadUsers();
      setTimeout(() => setActionNotice(null), 4000);
    } catch (err: any) {
      alert(`Status update failed: ${err.message}`);
    }
  };

  const pendingWorkers = users.filter(u => u.role === 'worker' && u.workerVerificationStatus === 'pending');
  const activeCustomers = users.filter(u => u.role === 'customer');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Top Admin Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 mb-8 relative overflow-hidden shadow-lg">
        <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-bold mb-3">
              <span>🔐</span>
              <span>{t.adminDashboardTitle}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Platform Governance Console
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Logged in as Administrator: <span className="font-semibold text-white">{user?.fullName || user?.phoneNumber}</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
              Admin Claims Verified
            </span>
          </div>
        </div>
      </div>

      {actionNotice && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-bold text-emerald-800 animate-fadeIn flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span>✅</span>
            <span>{actionNotice}</span>
          </div>
          <button onClick={() => setActionNotice(null)} className="text-xs text-emerald-600 hover:text-emerald-900">
            Dismiss
          </button>
        </div>
      )}

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 block mb-1">Total Registered Users</span>
          <span className="text-3xl font-black text-slate-900">{users.length}</span>
          <span className="text-xs text-slate-400 block mt-1">Real-time mobile verified</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 block mb-1">Pending Worker Approvals</span>
          <span className="text-3xl font-black text-amber-600">{pendingWorkers.length}</span>
          <span className="text-xs text-amber-500 font-medium block mt-1">Action required</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 block mb-1">Active Customers</span>
          <span className="text-3xl font-black text-blue-600">{activeCustomers.length}</span>
          <span className="text-xs text-blue-500 font-medium block mt-1">Verified consumers</span>
        </div>
      </div>

      {/* Pending Worker Approvals Section */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden mb-8">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Worker Verification Queue</h2>
            <p className="text-xs text-slate-500 mt-0.5">Approve trade workers before they can accept live customer orders.</p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
            {pendingWorkers.length} Pending
          </span>
        </div>

        {pendingWorkers.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No worker accounts currently awaiting administrative review.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Worker Name</th>
                  <th className="py-3 px-4">Verified Mobile</th>
                  <th className="py-3 px-4">Phone Verified</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                {pendingWorkers.map((w) => (
                  <tr key={w.uid} className="hover:bg-slate-50/50">
                    <td className="py-3.5 px-4 font-bold">{w.fullName}</td>
                    <td className="py-3.5 px-4 font-mono">{w.phoneNumber}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">Yes (SMS)</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold uppercase">{w.workerVerificationStatus}</span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleApproveWorker(w.uid, w.fullName)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm"
                      >
                        Approve Worker
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* All Users Directory */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">All Marketplace Users</h2>
          <button
            type="button"
            onClick={loadUsers}
            className="text-xs text-blue-600 font-bold hover:underline"
          >
            Refresh
          </button>
        </div>

        {loadingUsers ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading directory...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Verified Mobile</th>
                  <th className="py-3 px-4">Account Status</th>
                  <th className="py-3 px-4 text-right">Access Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                {users.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50/50">
                    <td className="py-3.5 px-4">
                      <span className="font-bold block">{u.fullName}</span>
                      <span className="text-[10px] text-slate-400 font-mono">{u.uid}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                        u.role === 'admin' ? 'bg-purple-100 text-purple-800' :
                        u.role === 'worker' ? 'bg-teal-100 text-teal-800' :
                        'bg-blue-100 text-blue-800'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono">{u.phoneNumber}</td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                        u.accountStatus === 'suspended' ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {u.accountStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleToggleSuspension(u)}
                          className={`px-2.5 py-1 rounded text-xs font-bold ${
                            u.accountStatus === 'suspended'
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                          }`}
                        >
                          {u.accountStatus === 'suspended' ? 'Reactivate' : 'Suspend'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
