import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext';
import { marketplaceService } from '../services/marketplaceService';
import { getApiBaseUrl } from '../services/api';
import {
  PhoneCall,
  AlertCircle,
  Clock,
  CheckCircle2,
  Search,
  Filter,
  RefreshCw,
  MessageSquare,
  ShieldAlert,
  UserCheck,
  Send,
  X,
  FileText,
  Scale,
  Shield,
  UserX,
  AlertTriangle
} from 'lucide-react';

interface SupportTicketItem {
  id: string;
  subject: string;
  description: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'critical';
  customer_name?: string | null;
  customer_phone?: string | null;
  assigned_agent?: string;
  booking_id?: string | null;
  resolution_notes?: string | null;
  created_at: string;
  resolved_at?: string | null;
}

interface TicketStats {
  total: number;
  open: number;
  in_progress: number;
  resolved: number;
  critical_open: number;
}

export const HelplineDashboard: React.FC = () => {
  const { user } = useAuth();
  const { language } = useLanguage();

  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [disputes, setDisputes] = useState<any[]>([]);
  const [safetyReports, setSafetyReports] = useState<any[]>([]);
  const [activeHelplineTab, setActiveHelplineTab] = useState<'tickets' | 'disputes' | 'safety'>('tickets');

  const [stats, setStats] = useState<TicketStats>({
    total: 0,
    open: 0,
    in_progress: 0,
    resolved: 0,
    critical_open: 0
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Resolution / Response Modal
  const [selectedTicket, setSelectedTicket] = useState<SupportTicketItem | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [newStatus, setNewStatus] = useState<string>('resolved');
  const [updating, setUpdating] = useState(false);

  // Dispute Resolution Modal
  const [selectedDispute, setSelectedDispute] = useState<any | null>(null);
  const [disputeResolutionStatus, setDisputeResolutionStatus] = useState<'resolved' | 'dismissed'>('resolved');
  const [disputeResolutionAction, setDisputeResolutionAction] = useState('');
  const [disputeRefundAmount, setDisputeRefundAmount] = useState('0');
  const [resolvingDispute, setResolvingDispute] = useState(false);

  // New Ticket Modal (for callers on phone)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [callerSubject, setCallerSubject] = useState('');
  const [callerDescription, setCallerDescription] = useState('');
  const [callerPriority, setCallerPriority] = useState('medium');
  const [creating, setCreating] = useState(false);

  const backendUrl = getApiBaseUrl();

  const getAuthToken = () =>
    localStorage.getItem('token') ||
    localStorage.getItem('taskstream_token') ||
    localStorage.getItem('sakthi_seva_auth_token') ||
    localStorage.getItem('taskstream_auth_token');

  const loadData = async () => {
    setLoading(true);
    try {
      const token = getAuthToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const [ticketsRes, statsRes, disputesRes, reportsRes] = await Promise.all([
        fetch(`${backendUrl}/helpline`, { headers }).then(r => r.ok ? r.json() : []),
        fetch(`${backendUrl}/helpline/stats/summary`, { headers }).then(r => r.ok ? r.json() : null),
        marketplaceService.listDisputes(),
        marketplaceService.listReports()
      ]);

      setTickets(Array.isArray(ticketsRes) ? ticketsRes : []);
      if (statsRes) {
        setStats(statsRes);
      }
      setDisputes(Array.isArray(disputesRes) ? disputesRes : []);
      setSafetyReports(Array.isArray(reportsRes) ? reportsRes : []);
    } catch (e) {
      console.warn('Failed to load helpline data:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleResolveDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDispute) return;
    setResolvingDispute(true);
    try {
      await marketplaceService.resolveDispute(
        selectedDispute.id,
        disputeResolutionStatus,
        disputeResolutionAction.trim() || 'Addressed by Helpline Officer',
        parseFloat(disputeRefundAmount) || 0
      );
      setActionNotice(`Dispute #${selectedDispute.id.slice(0, 8)} ${disputeResolutionStatus} successfully!`);
      setSelectedDispute(null);
      setDisputeResolutionAction('');
      await loadData();
      setTimeout(() => setActionNotice(null), 5000);
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to resolve dispute.');
    } finally {
      setResolvingDispute(false);
    }
  };

  useEffect(() => {
    loadData();
    // Auto-refresh every 30 seconds for live incident dispatch
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleUpdateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;

    setUpdating(true);
    try {
      const token = getAuthToken();
      const res = await fetch(`${backendUrl}/helpline/${selectedTicket.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          status: newStatus,
          resolution_notes: resolutionNote.trim() || undefined
        })
      });

      if (res.ok) {
        setActionNotice(`Ticket #${selectedTicket.id.slice(0, 8)} updated to "${newStatus}" and citizen notified!`);
        setSelectedTicket(null);
        setResolutionNote('');
        await loadData();
        setTimeout(() => setActionNotice(null), 5000);
      } else {
        const err = await res.json().catch(() => ({}));
        alert(`Update failed: ${err.detail || 'Could not update ticket.'}`);
      }
    } catch (err: any) {
      alert(`Network error: ${err.message}`);
    } finally {
      setUpdating(false);
    }
  };

  const handleCreateCallerTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!callerSubject.trim() || !callerDescription.trim()) return;

    setCreating(true);
    try {
      const token = getAuthToken();
      const res = await fetch(`${backendUrl}/helpline`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          subject: callerSubject.trim(),
          description: callerDescription.trim(),
          priority: callerPriority
        })
      });

      if (res.ok) {
        setShowCreateModal(false);
        setCallerSubject('');
        setCallerDescription('');
        setActionNotice('Support ticket recorded from citizen call!');
        await loadData();
        setTimeout(() => setActionNotice(null), 5000);
      } else {
        const err = await res.json().catch(() => ({}));
        alert(`Creation failed: ${err.detail || 'Error logging ticket.'}`);
      }
    } catch (err: any) {
      alert(`Network error: ${err.message}`);
    } finally {
      setCreating(false);
    }
  };

  const filteredTickets = tickets.filter(t => {
    const matchesStatus = statusFilter === 'all'
      ? true
      : statusFilter === 'critical'
      ? t.priority === 'critical'
      : t.status === statusFilter;

    const matchesSearch =
      t.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.customer_name && t.customer_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (t.customer_phone && t.customer_phone.includes(searchQuery));

    return matchesStatus && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* ── Top Hero Card ── */}
      <div className="bg-gradient-to-r from-cyan-900 via-blue-900 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-400/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-bold mb-3 border border-cyan-400/20">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>{language === 'ta' ? 'உதவி மைய கட்டளை மையம்' : 'Helpline & Rapid Dispatch Command'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {language === 'ta' ? 'வாடிக்கையாளர் குறைதீர்ப்பு & அவசர சேவைகள்' : 'Citizen Grievance & Emergency Support'}
            </h1>
            <p className="text-sm text-cyan-200/80 mt-1">
              Active Officer: <strong className="text-white">{user?.fullName || user?.phoneNumber}</strong> | Tamil Nadu State Cooperative Federation
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-cyan-500/25 transition-all"
            >
              <PhoneCall className="w-4 h-4" />
              <span>{language === 'ta' ? '+ புதிய புகார் பதிவு' : '+ Log Citizen Call'}</span>
            </button>
            <button
              onClick={loadData}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white transition-colors"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {actionNotice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-sm font-bold text-emerald-800 flex items-center justify-between shadow-sm animate-fadeIn">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>{actionNotice}</span>
          </div>
          <button onClick={() => setActionNotice(null)} className="text-xs text-emerald-600 hover:text-emerald-900">
            Dismiss
          </button>
        </div>
      )}

      {/* ── Emergency Siren Banner if Critical Incidents Exist ── */}
      {stats.critical_open > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-rose-500/10 border-2 border-rose-500 text-rose-900 flex items-center justify-between gap-4 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-rose-600/30">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-black text-sm text-rose-900">
                🚨 {stats.critical_open} {language === 'ta' ? 'அவசர கால கோரிக்கைகள் நிலுவையில் உள்ளன!' : 'CRITICAL EMERGENCY REQUESTS PENDING IMMEDIATE ACTION!'}
              </h3>
              <p className="text-xs text-rose-700">
                {language === 'ta'
                  ? 'பைப் வெடிப்பு, மின் விபத்து போன்ற அவசர பணிகளுக்கு உடனடி உதவி தேவை.'
                  : 'Requires priority dispatch and helpline team response within 15 minutes.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setStatusFilter('critical')}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-md shrink-0"
          >
            {language === 'ta' ? 'அவசரப் பணிகளைக் காண்க' : 'View Emergency Queue →'}
          </button>
        </div>
      )}

      {/* ── Main Helpline Navigation Tabs ── */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveHelplineTab('tickets')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
            activeHelplineTab === 'tickets' ? 'bg-cyan-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <PhoneCall className="w-4 h-4" />
          Support Tickets ({tickets.length})
        </button>
        <button
          onClick={() => setActiveHelplineTab('disputes')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
            activeHelplineTab === 'disputes' ? 'bg-cyan-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Scale className="w-4 h-4" />
          Service Disputes ({disputes.length})
        </button>
        <button
          onClick={() => setActiveHelplineTab('safety')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
            activeHelplineTab === 'safety' ? 'bg-cyan-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          User Safety Reports ({safetyReports.length})
        </button>
      </div>

      {/* ── TAB 1: Support Tickets ── */}
      {activeHelplineTab === 'tickets' && (
        <>
          {/* ── Key Metrics ── */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 block mb-1">Total Incidents</span>
          <h3 className="text-2xl font-black text-slate-900">{stats.total}</h3>
          <span className="text-[11px] text-slate-400 font-semibold block mt-1">Logged tickets</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-semibold text-amber-600 block mb-1">Open Queue</span>
          <h3 className="text-2xl font-black text-amber-600">{stats.open}</h3>
          <span className="text-[11px] text-amber-600 font-semibold block mt-1">Awaiting review</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-semibold text-blue-600 block mb-1">In Progress</span>
          <h3 className="text-2xl font-black text-blue-600">{stats.in_progress}</h3>
          <span className="text-[11px] text-blue-500 font-semibold block mt-1">Investigating</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-semibold text-emerald-600 block mb-1">Resolved</span>
          <h3 className="text-2xl font-black text-emerald-600">{stats.resolved}</h3>
          <span className="text-[11px] text-emerald-500 font-semibold block mt-1">Completed</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-semibold text-rose-600 block mb-1">Critical Priority</span>
          <h3 className="text-2xl font-black text-rose-600">{stats.critical_open}</h3>
          <span className="text-[11px] text-rose-500 font-semibold block mt-1">Active emergency</span>
        </div>
      </div>

      {/* ── Main Layout: Filter Tabs & Ticket Grid ── */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          {/* Tabs */}
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'all', label: language === 'ta' ? 'அனைத்தும்' : 'All Tickets' },
              { key: 'open', label: language === 'ta' ? 'திறந்தவை' : 'Open' },
              { key: 'in_progress', label: language === 'ta' ? 'செயலில் உள்ளவை' : 'In Progress' },
              { key: 'resolved', label: language === 'ta' ? 'தீர்க்கப்பட்டவை' : 'Resolved' },
              { key: 'critical', label: language === 'ta' ? '🚨 அவசரம்' : '🚨 Critical' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  statusFilter === tab.key
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Bar */}
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={language === 'ta' ? 'புகாரை தேடவும்...' : 'Search tickets or phone...'}
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 outline-none"
            />
          </div>
        </div>

        {/* Tickets List */}
        {loading ? (
          <div className="text-center py-12 text-slate-400 text-sm font-semibold">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
            Loading helpline records...
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="text-center py-12 text-slate-400 space-y-2">
            <div className="text-3xl">🎉</div>
            <p className="text-sm font-bold text-slate-700">No support tickets match the selected criteria.</p>
            <p className="text-xs text-slate-400">All registered complaints are addressed or cleared.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredTickets.map((t) => {
              const isCrit = t.priority === 'critical';
              const isResolved = t.status === 'resolved' || t.status === 'closed';

              return (
                <div
                  key={t.id}
                  className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                    isCrit && !isResolved
                      ? 'bg-rose-50/50 border-rose-300 shadow-sm'
                      : isResolved
                      ? 'bg-slate-50/60 border-slate-200 opacity-90'
                      : 'bg-white border-slate-200 hover:border-blue-300 shadow-sm'
                  }`}
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-bold text-slate-400">#{t.id.slice(0, 8)}</span>
                      <h4 className="text-sm font-extrabold text-slate-900">{t.subject}</h4>

                      {/* Priority Badge */}
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                        t.priority === 'critical'
                          ? 'bg-rose-100 text-rose-700 border border-rose-200'
                          : t.priority === 'high'
                          ? 'bg-amber-100 text-amber-700 border border-amber-200'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {t.priority}
                      </span>

                      {/* Status Badge */}
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                        t.status === 'resolved'
                          ? 'bg-emerald-100 text-emerald-700'
                          : t.status === 'in_progress'
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {t.status.replace('_', ' ')}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">{t.description}</p>

                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 pt-1">
                      {t.customer_name && (
                        <span>
                          Caller: <strong className="text-slate-700">{t.customer_name}</strong>
                          {t.customer_phone ? ` (${t.customer_phone})` : ''}
                        </span>
                      )}
                      <span>Created: <strong>{new Date(t.created_at).toLocaleString()}</strong></span>
                      {t.assigned_agent && (
                        <span>Assigned Officer: <strong className="text-blue-600">{t.assigned_agent}</strong></span>
                      )}
                    </div>

                    {t.resolution_notes && (
                      <div className="p-2.5 rounded-xl bg-blue-50/80 border border-blue-200 text-xs text-blue-900 mt-2">
                        <strong className="text-blue-800">Latest Helpline Response:</strong> {t.resolution_notes}
                      </div>
                    )}
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    <button
                      onClick={() => {
                        setSelectedTicket(t);
                        setNewStatus(t.status === 'open' ? 'in_progress' : 'resolved');
                        setResolutionNote(t.resolution_notes || '');
                      }}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{t.status === 'resolved' ? 'Update Response' : 'Take Action →'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  )}

      {/* ── TAB 2: Service Disputes ── */}
      {activeHelplineTab === 'disputes' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 block mb-1">Total Disputes</span>
              <h3 className="text-2xl font-black text-slate-900">{disputes.length}</h3>
              <span className="text-[11px] text-slate-400 font-semibold block mt-1">Escalated issues</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-amber-200 bg-amber-50/30 shadow-sm">
              <span className="text-xs font-semibold text-amber-700 block mb-1">Open Disputes</span>
              <h3 className="text-2xl font-black text-amber-700">
                {disputes.filter((d: any) => d.status === 'open').length}
              </h3>
              <span className="text-[11px] text-amber-600 font-semibold block mt-1">Pending investigation</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-emerald-200 bg-emerald-50/30 shadow-sm">
              <span className="text-xs font-semibold text-emerald-700 block mb-1">Resolved</span>
              <h3 className="text-2xl font-black text-emerald-700">
                {disputes.filter((d: any) => d.status === 'resolved').length}
              </h3>
              <span className="text-[11px] text-emerald-600 font-semibold block mt-1">Settled & refund processed</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 block mb-1">Dismissed</span>
              <h3 className="text-2xl font-black text-slate-700">
                {disputes.filter((d: any) => d.status === 'dismissed').length}
              </h3>
              <span className="text-[11px] text-slate-400 font-semibold block mt-1">Closed without action</span>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <Scale className="w-4 h-4 text-cyan-600" />
              Service Grievances & Mediation Log
            </h3>

            {disputes.length === 0 ? (
              <div className="text-center py-12 text-slate-400 space-y-2">
                <div className="text-3xl">⚖️</div>
                <p className="text-sm font-bold text-slate-700">No service disputes recorded.</p>
                <p className="text-xs text-slate-400">All bookings and engagements are running smoothly.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {disputes.map((d: any) => (
                  <div
                    key={d.id}
                    className="p-5 rounded-2xl border border-slate-200 hover:border-cyan-300 transition-all bg-white shadow-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-400">#{d.id.slice(0, 8)}</span>
                        <span className="font-bold text-sm text-slate-900">{d.service_category}</span>
                        <span className="text-xs text-slate-500 font-medium">• Reason: <strong>{d.reason}</strong></span>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                          d.status === 'resolved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : d.status === 'dismissed'
                            ? 'bg-slate-100 text-slate-700'
                            : 'bg-amber-100 text-amber-800 animate-pulse'
                        }`}
                      >
                        {d.status}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{d.description}</p>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
                      <div className="space-y-0.5">
                        <p>Raised By: <strong className="text-slate-800">{d.raised_by_name}</strong> | Booking Ref: <span className="font-mono">{d.booking_id.slice(0, 8)}</span></p>
                        {d.refund_amount > 0 && (
                          <p className="text-emerald-700 font-bold">Claimed Refund: ₹{d.refund_amount}</p>
                        )}
                        {d.resolution_action && (
                          <p className="text-blue-700">Resolution: {d.resolution_action}</p>
                        )}
                      </div>

                      {d.status === 'open' && (
                        <button
                          onClick={() => {
                            setSelectedDispute(d);
                            setDisputeResolutionStatus('resolved');
                            setDisputeResolutionAction('');
                            setDisputeRefundAmount(d.refund_amount?.toString() || '0');
                          }}
                          className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
                        >
                          <Scale className="w-3.5 h-3.5" />
                          Resolve Dispute →
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB 3: User Safety Reports ── */}
      {activeHelplineTab === 'safety' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 block mb-1">Total Safety Reports</span>
              <h3 className="text-2xl font-black text-slate-900">{safetyReports.length}</h3>
              <span className="text-[11px] text-slate-400 font-semibold block mt-1">Citizen & worker reports</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-rose-200 bg-rose-50/30 shadow-sm">
              <span className="text-xs font-semibold text-rose-700 block mb-1">Blocked Users</span>
              <h3 className="text-2xl font-black text-rose-700">
                {safetyReports.filter((r: any) => r.is_blocked).length}
              </h3>
              <span className="text-[11px] text-rose-600 font-semibold block mt-1">Immediate isolation active</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-amber-200 bg-amber-50/30 shadow-sm">
              <span className="text-xs font-semibold text-amber-700 block mb-1">Misbehavior / Unsafe</span>
              <h3 className="text-2xl font-black text-amber-700">
                {safetyReports.filter((r: any) => r.report_type === 'harassment' || r.report_type === 'unsafe_conduct').length}
              </h3>
              <span className="text-[11px] text-amber-600 font-semibold block mt-1">High priority review</span>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              Trust & Safety Reports
            </h3>

            {safetyReports.length === 0 ? (
              <div className="text-center py-12 text-slate-400 space-y-2">
                <div className="text-3xl">🛡️</div>
                <p className="text-sm font-bold text-slate-700">No safety complaints or violations reported.</p>
                <p className="text-xs text-slate-400">The platform community safety score is 100%.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {safetyReports.map((r: any) => (
                  <div
                    key={r.id}
                    className="p-5 rounded-2xl border border-slate-200 bg-white shadow-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-400">#{r.id.slice(0, 8)}</span>
                        <span className="font-bold text-sm text-slate-900 uppercase tracking-wide">
                          {r.report_type.replace('_', ' ')}
                        </span>
                      </div>
                      {r.is_blocked ? (
                        <span className="bg-rose-100 text-rose-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase">
                          User Blocked
                        </span>
                      ) : (
                        <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase">
                          Flagged
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{r.details}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Reporter</span>
                        <span className="font-bold text-slate-800">{r.reporter_name}</span> ({r.reporter_phone})
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Reported Party</span>
                        <span className="font-bold text-rose-700">{r.reported_user_name}</span> ({r.reported_user_phone})
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Action / Resolution Modal ── */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl relative animate-scaleUp">
            <button
              onClick={() => setSelectedTicket(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                🎧
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base">
                  Update Support Ticket #{selectedTicket.id.slice(0, 8)}
                </h3>
                <p className="text-xs text-slate-500">{selectedTicket.subject}</p>
              </div>
            </div>

            <form onSubmit={handleUpdateTicket} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Status Progression</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 outline-none focus:border-blue-600"
                >
                  <option value="in_progress">In Progress (Officer Assigned)</option>
                  <option value="resolved">Resolved (Issue Addressed)</option>
                  <option value="closed">Closed (Final Clearance)</option>
                  <option value="open">Open (Re-open for Review)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Official Communication / Resolution Notes
                </label>
                <textarea
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  rows={4}
                  placeholder="Explain actions taken (e.g. Dispatched emergency plumber Senthil Kumar; issue resolved on-site at 10:45 AM)."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 outline-none focus:border-blue-600"
                  required
                ></textarea>
                <p className="text-[11px] text-slate-400 mt-1">
                  Citizen will receive an instant in-app bilingual alert with this update.
                </p>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 disabled:opacity-50"
                >
                  {updating ? 'Saving...' : 'Send Response & Update →'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── New Ticket Modal (Caller Entry) ── */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl relative animate-scaleUp">
            <button
              onClick={() => setShowCreateModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-cyan-100 text-cyan-800 flex items-center justify-center font-bold">
                📞
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base">
                  Log Citizen Help Line Call
                </h3>
                <p className="text-xs text-slate-500">Record inbound complaint or urgent service inquiry</p>
              </div>
            </div>

            <form onSubmit={handleCreateCallerTicket} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Issue Subject</label>
                <input
                  type="text"
                  value={callerSubject}
                  onChange={(e) => setCallerSubject(e.target.value)}
                  placeholder="e.g. Electrical short circuit at Sai Baba Colony"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:border-cyan-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Priority Level</label>
                <select
                  value={callerPriority}
                  onChange={(e) => setCallerPriority(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 outline-none focus:border-cyan-600"
                >
                  <option value="medium">Medium - General Complaint / Query</option>
                  <option value="high">High - Delayed Worker / Service Problem</option>
                  <option value="critical">🚨 Critical - Safety Hazard / Pipe Burst / Emergency</option>
                  <option value="low">Low - General Feedback</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Detailed Description & Caller Info</label>
                <textarea
                  value={callerDescription}
                  onChange={(e) => setCallerDescription(e.target.value)}
                  rows={4}
                  placeholder="Record citizen's name, phone, address, and problem description..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 outline-none focus:border-cyan-600"
                  required
                ></textarea>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold shadow-md shadow-cyan-500/20 disabled:opacity-50"
                >
                  {creating ? 'Logging...' : 'Log Ticket to Queue →'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Dispute Resolution Modal ── */}
      {selectedDispute && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl relative animate-scaleUp">
            <button
              onClick={() => setSelectedDispute(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-cyan-100 text-cyan-800 flex items-center justify-center font-bold">
                ⚖️
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base">
                  Mediate Service Dispute #{selectedDispute.id.slice(0, 8)}
                </h3>
                <p className="text-xs text-slate-500">{selectedDispute.service_category} • {selectedDispute.reason}</p>
              </div>
            </div>

            <form onSubmit={handleResolveDispute} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Decision Outcome</label>
                <select
                  value={disputeResolutionStatus}
                  onChange={(e: any) => setDisputeResolutionStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 outline-none focus:border-cyan-600"
                >
                  <option value="resolved">Resolved (Issue Addressed & Compensated / Settled)</option>
                  <option value="dismissed">Dismissed (No Fault Found / Rejected)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Refund Amount (INR)</label>
                <input
                  type="number"
                  value={disputeRefundAmount}
                  onChange={(e) => setDisputeRefundAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:border-cyan-600 font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Resolution Action & Justification</label>
                <textarea
                  value={disputeResolutionAction}
                  onChange={(e) => setDisputeResolutionAction(e.target.value)}
                  rows={3}
                  placeholder="Record helpline officer's investigation outcome and mutual agreement..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 outline-none focus:border-cyan-600"
                  required
                ></textarea>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedDispute(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resolvingDispute}
                  className="flex-1 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold shadow-md shadow-cyan-500/20 disabled:opacity-50"
                >
                  {resolvingDispute ? 'Recording Decision...' : 'Finalize Resolution →'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default HelplineDashboard;
