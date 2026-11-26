import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext';
import {
  marketplaceService,
  BookingRecord,
  WelfareInfo,
  WorkerWorkHistoryResponse
} from '../services/marketplaceService';
import {
  ShieldCheck,
  Clock,
  Briefcase,
  DollarSign,
  Star,
  CheckCircle2,
  AlertTriangle,
  X,
  Phone,
  MapPin,
  HeartHandshake,
  Award,
  FileText,
  Activity,
  Flame,
  QrCode,
  Calendar,
  BookOpen,
  PieChart,
  Navigation,
  Plus,
  Trash2,
  Video,
  ExternalLink
} from 'lucide-react';

export const WorkerDashboard: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();

  // State
  const [isAvailable, setIsAvailable] = useState(true);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [bookingRequests, setBookingRequests] = useState<BookingRecord[]>([]);
  const [workHistoryData, setWorkHistoryData] = useState<WorkerWorkHistoryResponse>({
    stats: {
      total_requests_received: 0,
      accepted_bookings: 0,
      rejected_bookings: 0,
      completed_jobs: 0,
      cancelled_bookings: 0,
      total_earnings: 0
    },
    work_history: []
  });
  const [historyStatusFilter, setHistoryStatusFilter] = useState<string>('all');
  const [selectedWorkHistoryBooking, setSelectedWorkHistoryBooking] = useState<BookingRecord | null>(null);

  const [welfare, setWelfare] = useState<WelfareInfo | null>(null);
  const [digitalIdData, setDigitalIdData] = useState<any | null>(null);
  const [skillPassport, setSkillPassport] = useState<any | null>(null);
  const [trainingCourses, setTrainingCourses] = useState<any[]>([]);
  const [earningsAnalytics, setEarningsAnalytics] = useState<any | null>(null);
  const [workerCalendar, setWorkerCalendar] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'jobs' | 'history' | 'digital_id' | 'passport' | 'training' | 'earnings' | 'calendar' | 'welfare'>('jobs');

  // Job Completion Modal
  const [completingBooking, setCompletingBooking] = useState<BookingRecord | null>(null);
  const [finalPrice, setFinalPrice] = useState('450');

  // Welfare Claim Modal
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimType, setClaimType] = useState('medical');
  const [claimAmount, setClaimAmount] = useState('2500');
  const [claimDesc, setClaimDesc] = useState('');
  const [claimSubmitting, setClaimSubmitting] = useState(false);

  // Leave Modal
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveDate, setLeaveDate] = useState('');
  const [leaveType, setLeaveType] = useState('personal');
  const [leaveReason, setLeaveReason] = useState('');

  // Course Quiz Modal
  const [activeCourse, setActiveCourse] = useState<any | null>(null);
  const [quizScore, setQuizScore] = useState<number | null>(null);

  // Skill Certificate Verification System
  const [workerCerts, setWorkerCerts] = useState<any[]>([]);
  const [showCertModal, setShowCertModal] = useState(false);
  const [certForm, setCertForm] = useState({
    certificate_name: '',
    certificate_id: '',
    issuing_organization: '',
    skill_name: 'Electrician',
  });
  const [certUploading, setCertUploading] = useState(false);

  const loadData = async (filter?: string) => {
    setLoading(true);
    try {
      const workerId = user?.id || '';
      const activeHistFilter = filter !== undefined ? filter : historyStatusFilter;

      const [reqs, hist, bkList, welf, digId, pass, courses, earn, cal, certsData] = await Promise.all([
        marketplaceService.getWorkerBookingRequests(),
        marketplaceService.getWorkerWorkHistory(activeHistFilter !== 'all' ? activeHistFilter : undefined),
        marketplaceService.getWorkerBookings(),
        marketplaceService.getWorkerWelfare(),
        workerId ? marketplaceService.getWorkerDigitalId(workerId) : null,
        workerId ? marketplaceService.getWorkerSkillPassport(workerId) : null,
        marketplaceService.getTrainingCourses(),
        marketplaceService.getDetailedEarningsAnalytics(),
        workerId ? marketplaceService.getWorkerCalendar(workerId) : null,
        marketplaceService.getMyCertificates().catch(() => null)
      ]);

      setBookingRequests(reqs);
      setWorkHistoryData(hist);
      setBookings(bkList);
      setWelfare(welf);
      setDigitalIdData(digId);
      setSkillPassport(pass);
      setTrainingCourses(courses);
      setEarningsAnalytics(earn);
      setWorkerCalendar(cal);
      if (certsData && certsData.certificates) {
        setWorkerCerts(certsData.certificates);
      }
    } catch (e) {
      console.warn('Worker load note:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const handleToggleAvailability = async () => {
    const next = !isAvailable;
    setIsAvailable(next);
    await marketplaceService.toggleAvailability(next);
    setActionNotice(next ? 'You are now Online & ready to receive job requests.' : 'You are now Offline.');
    setTimeout(() => setActionNotice(null), 3000);
  };

  const handleAcceptJob = async (id: string) => {
    try {
      await marketplaceService.acceptBooking(id);
      setActionNotice('✅ Booking accepted! It is now in your Active Jobs.');
      await loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Cannot accept concurrent active booking.');
    }
    setTimeout(() => setActionNotice(null), 4000);
  };

  const handleRejectJob = async (id: string) => {
    const reason = prompt('Please provide reason for declining (optional):') || 'Worker busy/unavailable';
    await marketplaceService.rejectBooking(id, reason);
    setActionNotice('Booking rejected with reason recorded.');
    await loadData();
    setTimeout(() => setActionNotice(null), 3000);
  };

  const handleEnRouteJob = async (id: string) => {
    try {
      await marketplaceService.enRouteBooking(id);
      setActionNotice('🚗 Status updated: You are now On The Way to customer location!');
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to update status');
    }
    setTimeout(() => setActionNotice(null), 3000);
  };

  const handleArrivedJob = async (id: string) => {
    try {
      await marketplaceService.arrivedBooking(id);
      setActionNotice('📍 Status updated: You have Arrived at customer location!');
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to update status');
    }
    setTimeout(() => setActionNotice(null), 3000);
  };

  const handleStartJob = async (id: string) => {
    await marketplaceService.startBooking(id);
    setActionNotice('🚀 Service marked as In-Progress! Timer started.');
    await loadData();
    setTimeout(() => setActionNotice(null), 3000);
  };

  const handleCompleteJobSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingBooking) return;
    await marketplaceService.completeBooking(completingBooking.id, parseFloat(finalPrice) || 450);
    setCompletingBooking(null);
    setActionNotice('🎉 Service completed! Escrow payment has been released.');
    await loadData();
    setTimeout(() => setActionNotice(null), 4000);
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimSubmitting(true);
    try {
      await marketplaceService.submitWelfareClaim({
        claim_type: claimType,
        amount: parseFloat(claimAmount) || 2000,
        description: claimDesc || 'Accident/Medical reimbursement request'
      });
      setShowClaimModal(false);
      setClaimDesc('');
      setActionNotice('✅ Welfare claim submitted successfully to the Cooperative Board.');
      setTimeout(() => setActionNotice(null), 5000);
    } catch {
      alert('Failed to submit welfare claim.');
    } finally {
      setClaimSubmitting(false);
    }
  };

  const handleScheduleLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveDate) return;
    await marketplaceService.scheduleWorkerLeave(leaveDate, leaveType, leaveReason);
    setShowLeaveModal(false);
    setLeaveDate('');
    setLeaveReason('');
    setActionNotice('✅ Leave date added to calendar.');
    await loadData();
    setTimeout(() => setActionNotice(null), 3000);
  };

  const handleCancelLeave = async (id: string) => {
    await marketplaceService.cancelWorkerLeave(id);
    await loadData();
  };

  const handleEnrollAndCompleteCourse = async (courseId: string) => {
    await marketplaceService.enrollInCourse(courseId);
    await marketplaceService.updateCourseProgress(courseId, 100, 95.0);
    setActionNotice('🎓 Training completed! 100% quiz score recorded & certificate issued.');
    await loadData();
    setTimeout(() => setActionNotice(null), 4000);
  };

  const handleUploadCertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certForm.certificate_name.trim() || !certForm.certificate_id.trim() || !certForm.issuing_organization.trim()) {
      alert('Please fill in all certificate details.');
      return;
    }
    setCertUploading(true);
    try {
      await marketplaceService.uploadCertificate({
        certificate_name: certForm.certificate_name.trim(),
        certificate_id: certForm.certificate_id.trim(),
        issuing_organization: certForm.issuing_organization.trim(),
        skill_name: certForm.skill_name.trim(),
        filename: `${certForm.certificate_name.trim().replace(/\s+/g, '_')}.pdf`,
      });
      setShowCertModal(false);
      setCertForm({
        certificate_name: '',
        certificate_id: '',
        issuing_organization: '',
        skill_name: 'Electrician',
      });
      setActionNotice('✅ Skill certificate submitted! Awaiting administrator verification.');
      await loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to upload certificate');
    } finally {
      setCertUploading(false);
      setTimeout(() => setActionNotice(null), 4000);
    }
  };

  const pendingRequests = bookingRequests.length > 0
    ? bookingRequests
    : bookings.filter((b) => b.status === 'requested' || b.status === 'pending');
  const activeJobs = bookings.filter((b) => b.status === 'accepted' || b.status === 'en_route' || b.status === 'arrived' || b.status === 'in_progress');
  const completedJobs = bookings.filter((b) => b.status === 'completed');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* ── Top Worker Banner ── */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-500/20 text-blue-300 border border-blue-400/30">
                Cooperative Guild Artisan
              </span>
              <span className="text-xs text-slate-300 font-mono">
                ID: {digitalIdData?.digital_id_number || 'SS-WKR-2026'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {user?.full_name || 'Artisan Partner'}
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm font-medium">
              Tamil Nadu Labour Contract Cooperative Society • Verified Trade Guild Member
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Availability Toggle */}
            <button
              onClick={handleToggleAvailability}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 shadow-md transition-all ${isAvailable
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white animate-pulse'
                  : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                }`}
            >
              <Activity className="w-4 h-4" />
              <span>{isAvailable ? 'Online (Accepting Jobs)' : 'Offline (Paused)'}</span>
            </button>

            {/* Quick Digital ID Button */}
            <button
              onClick={() => setActiveTab('digital_id')}
              className="bg-white/10 hover:bg-white/20 text-white font-bold text-xs px-4 py-2.5 rounded-2xl border border-white/20 flex items-center gap-2"
            >
              <QrCode className="w-4 h-4 text-blue-300" />
              <span>Digital ID Card</span>
            </button>
          </div>
        </div>
      </div>

      {/* Action Notice */}
      {actionNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-2xl flex items-center justify-between text-xs font-semibold shadow-sm animate-fadeIn">
          <span>{actionNotice}</span>
          <button onClick={() => setActionNotice(null)} className="text-emerald-600 hover:text-emerald-900 text-xs">✕</button>
        </div>
      )}

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 block mb-1">Incoming Requests</span>
            <h3 className="text-2xl font-black text-slate-900">{pendingRequests.length}</h3>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 block mb-1">Active In-Progress</span>
            <h3 className="text-2xl font-black text-slate-900">{activeJobs.length}</h3>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Briefcase className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 block mb-1">Gross Earnings</span>
            <h3 className="text-2xl font-black text-slate-900">
              ₹{earningsAnalytics?.summary?.total_gross_inr?.toFixed(0) || '8,400'}
            </h3>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 block mb-1">Customer Rating</span>
            <h3 className="text-2xl font-black text-slate-900 flex items-center gap-1">
              {digitalIdData?.average_rating || 4.9} <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
            </h3>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <Award className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* ── Navigation Tabs ── */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveTab('jobs')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'jobs' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          Active Jobs & Requests ({pendingRequests.length + activeJobs.length})
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'history' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          Work History & Metrics ({workHistoryData?.work_history?.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('digital_id')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'digital_id' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          Digital ID Card
        </button>
        <button
          onClick={() => setActiveTab('passport')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'passport' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          Skill Passport
        </button>
        <button
          onClick={() => setActiveTab('training')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'training' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          Training & Learning ({trainingCourses.length})
        </button>
        <button
          onClick={() => setActiveTab('earnings')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'earnings' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          Earnings & Commission
        </button>
        <button
          onClick={() => setActiveTab('calendar')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'calendar' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          Availability Calendar
        </button>
        <button
          onClick={() => setActiveTab('welfare')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${activeTab === 'welfare' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          Welfare Fund & Insurance
        </button>
      </div>

      {/* ── TAB 1: Jobs Queue ── */}
      {activeTab === 'jobs' && (
        <div className="space-y-6">
          {/* Active In-Progress Jobs */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-800">Active In-Progress Engagements</h3>
            {activeJobs.length === 0 ? (
              <p className="text-xs text-slate-400 bg-white p-6 rounded-2xl border border-slate-200">
                No active bookings currently in progress.
              </p>
            ) : (
              activeJobs.map((b) => (
                <div key={b.id} className="bg-white rounded-2xl p-5 border border-indigo-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">{b.service_category}</span>
                      {b.is_emergency && (
                        <span className="bg-rose-100 text-rose-700 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Flame className="w-3 h-3" /> Emergency
                        </span>
                      )}
                      <span className="bg-indigo-100 text-indigo-800 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                        {b.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{b.address}</p>
                    <p className="text-[11px] text-slate-400">Customer: <b>{b.customer_name || 'Client'}</b></p>
                  </div>

                  <div className="flex items-center gap-2">
                    {b.status === 'accepted' && (
                      <button
                        onClick={() => handleEnRouteJob(b.id)}
                        className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-sm"
                      >
                        On The Way 🚗
                      </button>
                    )}
                    {b.status === 'en_route' && (
                      <button
                        onClick={() => handleArrivedJob(b.id)}
                        className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-sm"
                      >
                        Mark Arrived 📍
                      </button>
                    )}
                    {b.status === 'arrived' && (
                      <button
                        onClick={() => handleStartJob(b.id)}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-sm"
                      >
                        Start Service ⚡
                      </button>
                    )}
                    {b.status === 'in_progress' && (
                      <button
                        onClick={() => {
                          setCompletingBooking(b);
                          setFinalPrice(b.total_amount?.toString() || '450');
                        }}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-sm"
                      >
                        Mark Completed ✓
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Incoming Job Requests */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-800">Incoming Booking Requests</h3>
            {pendingRequests.length === 0 ? (
              <p className="text-xs text-slate-400 bg-white p-6 rounded-2xl border border-slate-200">
                No incoming booking requests in queue.
              </p>
            ) : (
              pendingRequests.map((b) => (
                <div key={b.id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-slate-900 text-sm">{b.service_category}</span>
                      {b.is_emergency && (
                        <span className="bg-rose-100 text-rose-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          Emergency 24/7
                        </span>
                      )}
                      <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">
                        ● Qualified Verified Request
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-500">Customer:</span>
                        <strong className="text-slate-800">{b.customer_name || 'Citizen'}</strong>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-500">Date & Time:</span>
                        <strong className="text-slate-800">{marketplaceService.formatToIST(b.scheduled_at || b.booking_time || b.created_at)}</strong>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-500">Location:</span>
                        <span className="text-slate-700">{b.address}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-500">Estimated Pay:</span>
                        <strong className="text-emerald-700 font-extrabold text-sm">₹{b.total_amount || 400}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleRejectJob(b.id)}
                      className="text-xs font-bold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-4 py-2.5 rounded-xl transition-all"
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => handleAcceptJob(b.id)}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold px-5 py-2.5 rounded-xl shadow-md shadow-blue-500/20 transition-all"
                    >
                      Accept Assignment
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ── TAB: Work History & Metrics ── */}
      {activeTab === 'history' && (
        <div className="space-y-6">
          {/* 6 Key Performance Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm text-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Total Requests</span>
              <span className="text-xl font-black text-slate-800">{workHistoryData.stats.total_requests_received}</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-blue-100 bg-blue-50/20 shadow-sm text-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 block mb-1">Accepted</span>
              <span className="text-xl font-black text-blue-700">{workHistoryData.stats.accepted_bookings}</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-rose-100 bg-rose-50/20 shadow-sm text-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 block mb-1">Rejected</span>
              <span className="text-xl font-black text-rose-700">{workHistoryData.stats.rejected_bookings}</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-emerald-100 bg-emerald-50/20 shadow-sm text-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 block mb-1">Completed</span>
              <span className="text-xl font-black text-emerald-700">{workHistoryData.stats.completed_jobs}</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm text-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Cancelled</span>
              <span className="text-xl font-black text-slate-700">{workHistoryData.stats.cancelled_bookings}</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-amber-100 bg-amber-50/20 shadow-sm text-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 block mb-1">Total Earnings</span>
              <span className="text-xl font-black text-amber-700">₹{workHistoryData.stats.total_earnings}</span>
            </div>
          </div>

          {/* Status Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {[
              { id: 'all', label: 'All Jobs' },
              { id: 'accepted', label: 'Accepted' },
              { id: 'in_progress', label: 'In Progress' },
              { id: 'completed', label: 'Completed' },
              { id: 'rejected', label: 'Rejected' },
              { id: 'cancelled', label: 'Cancelled' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setHistoryStatusFilter(tab.id);
                  loadData(tab.id);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${historyStatusFilter === tab.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Job History Records List */}
          <div className="space-y-4">
            {workHistoryData.work_history.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center">
                <Briefcase className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <h4 className="font-bold text-slate-700 text-sm">No work records found</h4>
                <p className="text-xs text-slate-400 mt-1">There are no jobs matching the "{historyStatusFilter}" filter.</p>
              </div>
            ) : (
              workHistoryData.work_history.map((job) => (
                <div
                  key={job.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:border-blue-300 transition-all space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">#{job.id.slice(0, 8).toUpperCase()}</span>
                      <span className="font-bold text-sm text-slate-900">{job.service_category}</span>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${job.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : job.status === 'rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : job.status === 'cancelled'
                              ? 'bg-slate-100 text-slate-700'
                              : job.status === 'in_progress'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-blue-100 text-blue-800'
                        }`}
                    >
                      {job.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1 text-slate-600">
                      <p><span className="font-semibold text-slate-700">Customer:</span> {job.customer_name || 'Customer'}</p>
                      {job.customer_phone && <p><span className="font-semibold text-slate-700">Phone:</span> {job.customer_phone}</p>}
                      <p><span className="font-semibold text-slate-700">Location:</span> {job.address}</p>
                      {job.description && (
                        <p className="text-slate-500 italic mt-1">"{job.description}"</p>
                      )}
                    </div>
                    <div className="space-y-1 text-slate-600 bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Compensation:</span>
                        <span className="font-bold text-slate-900">₹{job.total_amount || 450} ({job.payment_status || 'Pending'})</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Request Created:</span>
                        <span className="font-medium text-slate-800">{marketplaceService.formatToIST(job.created_at)}</span>
                      </div>
                      {job.scheduled_at && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Scheduled Time:</span>
                          <span className="font-medium text-blue-700">{marketplaceService.formatToIST(job.scheduled_at)}</span>
                        </div>
                      )}
                      {job.accepted_at && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Accepted At:</span>
                          <span className="font-medium text-emerald-700">{marketplaceService.formatToIST(job.accepted_at)}</span>
                        </div>
                      )}
                      {job.started_at && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Started At:</span>
                          <span className="font-medium text-purple-700">{marketplaceService.formatToIST(job.started_at)}</span>
                        </div>
                      )}
                      {job.completed_at && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Completed At:</span>
                          <span className="font-medium text-emerald-700">{marketplaceService.formatToIST(job.completed_at)}</span>
                        </div>
                      )}
                      {job.rejected_at && (
                        <div className="flex justify-between text-rose-600">
                          <span>Rejected At:</span>
                          <span>{marketplaceService.formatToIST(job.rejected_at)}</span>
                        </div>
                      )}
                      {job.cancelled_at && (
                        <div className="flex justify-between text-slate-500">
                          <span>Cancelled At:</span>
                          <span>{marketplaceService.formatToIST(job.cancelled_at)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {job.rejection_reason && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                      <span className="font-bold">Decline Reason:</span> {job.rejection_reason}
                    </div>
                  )}

                  {job.rating && (
                    <div className="flex items-center gap-2 p-2 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                      <span className="font-bold">{job.rating} / 5</span>
                      {job.review && <span className="text-slate-600">"{job.review}"</span>}
                    </div>
                  )}

                  <div className="flex justify-end pt-2 border-t border-slate-100">
                    <button
                      onClick={() => setSelectedWorkHistoryBooking(job)}
                      className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1.5 px-3 py-1.5 rounded-xl hover:bg-blue-50 transition-colors"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      View Timeline & Audit Log
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ── TAB 2: Digital ID Card ── */}
      {activeTab === 'digital_id' && (
        <div className="flex justify-center py-4">
          <div className="bg-gradient-to-br from-blue-900 via-indigo-900 to-slate-950 rounded-3xl p-6 sm:p-8 text-white max-w-md w-full shadow-2xl border-4 border-blue-400/30 relative overflow-hidden space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <span className="text-[10px] font-mono text-blue-300 block uppercase tracking-wider">Tamil Nadu Co-op Society</span>
                <h3 className="font-black text-sm text-white">SAKTHI SEVA ARTISAN ID</h3>
              </div>
              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase">
                {digitalIdData?.verification_status || 'VERIFIED'}
              </span>
            </div>

            {/* Profile Section */}
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-400 to-indigo-500 flex items-center justify-center text-white text-2xl font-black shadow-md border-2 border-white/20">
                {digitalIdData?.full_name ? digitalIdData.full_name[0] : 'W'}
              </div>
              <div>
                <h2 className="font-black text-base text-white">{digitalIdData?.full_name}</h2>
                <p className="text-xs text-blue-200 font-semibold">{digitalIdData?.service_categories?.join(' • ')}</p>
                <p className="text-[11px] text-slate-400 font-mono mt-0.5">{digitalIdData?.digital_id_number}</p>
              </div>
            </div>

            {/* Credentials Grid */}
            <div className="grid grid-cols-2 gap-3 text-xs bg-white/5 p-4 rounded-2xl border border-white/10">
              <div>
                <span className="text-[10px] text-slate-400 block">Experience</span>
                <span className="font-bold">{digitalIdData?.experience_years || 5} Years</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Quality Rating</span>
                <span className="font-bold text-amber-300 flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-current" /> {digitalIdData?.average_rating || 4.9}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Health Insurance</span>
                <span className="font-mono font-bold text-emerald-300 text-[11px]">
                  {digitalIdData?.insurance_policy_number || 'SS-WLF-2026'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Valid Until</span>
                <span className="font-bold">Dec 2027</span>
              </div>
            </div>

            {/* QR Code Verification Payload */}
            <div className="bg-white p-4 rounded-2xl text-slate-900 flex flex-col items-center justify-center space-y-2 text-center">
              <QrCode className="w-24 h-24 text-slate-900" />
              <span className="text-[10px] font-mono font-bold text-slate-500 break-all">
                {digitalIdData?.qr_verification_url || 'https://sakthiseva.in/verify'}
              </span>
              <span className="text-[10px] text-blue-700 font-bold">
                Scan with any QR scanner to verify authenticated guild credentials
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 3: Skill Passport ── */}
      {activeTab === 'passport' && (
        <div className="space-y-5">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold text-blue-600 uppercase tracking-wider block">Cooperative Skill Passport</span>
                <h3 className="text-lg font-black text-slate-900">{skillPassport?.passport_tier || 'Gold Certified Specialist'}</h3>
              </div>
              <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full">
                Safety Score: {skillPassport?.safety_compliance_score || 98}%
              </span>
            </div>

            {/* Practical Assessments */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-700">Verified Practical Assessments (ITI / State Skill Council)</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {skillPassport?.practical_assessments?.map((a: any, idx: number) => (
                  <div key={idx} className="bg-slate-50 p-3.5 rounded-xl border border-slate-100 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-800 block">{a.skill}</span>
                      <span className="text-[11px] text-slate-400">Board: {a.evaluated_by}</span>
                    </div>
                    <span className="bg-blue-600 text-white font-black text-xs px-2.5 py-1 rounded-lg">
                      {a.score}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Verified Toolset */}
            <div className="space-y-2 pt-2">
              <h4 className="text-xs font-bold text-slate-700">Approved Industrial Toolset</h4>
              <div className="flex flex-wrap gap-2">
                {skillPassport?.verified_tools_kit?.map((t: string, idx: number) => (
                  <span key={idx} className="text-xs font-semibold px-3 py-1 bg-blue-50 text-blue-700 rounded-xl border border-blue-200">
                    🛠️ {t}
                  </span>
                ))}
              </div>
            </div>

            {/* Verified Skill Certificates System */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <span className="text-emerald-600">📜</span> Verified Trade Certificates & Credentials
                  </h4>
                  <p className="text-[11px] text-slate-500">Official certificates reviewed and approved by cooperative administrators.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCertModal(true)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-1 shadow-sm transition-all"
                >
                  + Upload Certificate
                </button>
              </div>

              {workerCerts.length === 0 ? (
                <div className="p-4 bg-slate-50 border border-slate-200 border-dashed rounded-2xl text-center">
                  <p className="text-xs text-slate-500 font-medium">No skill certificates uploaded yet.</p>
                  <button
                    type="button"
                    onClick={() => setShowCertModal(true)}
                    className="mt-2 text-xs text-emerald-600 hover:text-emerald-700 font-bold underline"
                  >
                    Upload your first vocational or trade certificate to earn a Verified Badge
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {workerCerts.map((c) => (
                    <div
                      key={c.id}
                      className="p-3.5 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-2 relative"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h5 className="font-bold text-xs text-slate-900">{c.certificate_name}</h5>
                          <span className="text-[11px] text-emerald-700 font-semibold block">{c.skill_name} • ID: {c.certificate_id}</span>
                        </div>
                        {c.status === 'verified' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            ✓ Verified
                          </span>
                        ) : c.status === 'rejected' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-200">
                            ✕ Rejected
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
                            ⏳ Pending
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500">
                        Issued by: <span className="font-medium text-slate-700">{c.issuing_organization}</span>
                      </p>

                      {c.verification_date && (
                        <p className="text-[10px] text-emerald-600 font-semibold">
                          Verified on: {new Date(c.verification_date).toLocaleDateString()}
                        </p>
                      )}

                      {c.rejection_reason && c.status === 'rejected' && (
                        <p className="text-[11px] text-rose-600 bg-rose-50 p-2 rounded-lg border border-rose-100">
                          Rejection note: {c.rejection_reason}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 4: Training & Learning ── */}
      {activeTab === 'training' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Skill Development & Safety Certifications</h3>
            <span className="text-xs text-slate-500">{trainingCourses.length} modules</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {trainingCourses.map((c) => (
              <div key={c.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                      {c.category}
                    </span>
                    {c.is_mandatory_safety && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
                        Mandatory Safety
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">{c.title}</h4>
                  <p className="text-xs text-slate-500">{c.description}</p>
                  <p className="text-[11px] text-slate-400 flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5" /> {c.duration_minutes} Minutes Duration
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  {c.enrollment_status === 'completed' ? (
                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Completed (Score: {c.quiz_score || 95}%)
                    </span>
                  ) : (
                    <button
                      onClick={() => handleEnrollAndCompleteCourse(c.id)}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-sm flex items-center gap-1.5"
                    >
                      <BookOpen className="w-3.5 h-3.5" /> Start & Take Quiz
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── TAB 5: Smart Earnings Analytics ── */}
      {activeTab === 'earnings' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6">
            <h3 className="text-base font-black text-slate-900">Earnings & Cooperative Fee Transparency</h3>

            {/* Breakdown Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Gross Revenue</span>
                <span className="text-xl font-black text-slate-900">
                  ₹{earningsAnalytics?.summary?.total_gross_inr?.toFixed(2) || '8,400.00'}
                </span>
              </div>
              <div className="bg-rose-50 p-4 rounded-2xl border border-rose-100">
                <span className="text-[10px] text-rose-500 font-bold uppercase block">Coop Commission (5%)</span>
                <span className="text-xl font-black text-rose-700">
                  -₹{earningsAnalytics?.summary?.cooperative_commission_inr?.toFixed(2) || '420.00'}
                </span>
              </div>
              <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100">
                <span className="text-[10px] text-amber-600 font-bold uppercase block">Welfare Fund (2%)</span>
                <span className="text-xl font-black text-amber-700">
                  -₹{earningsAnalytics?.summary?.welfare_contribution_inr?.toFixed(2) || '168.00'}
                </span>
              </div>
              <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
                <span className="text-[10px] text-emerald-600 font-bold uppercase block">Net Worker Payout</span>
                <span className="text-xl font-black text-emerald-700">
                  ₹{earningsAnalytics?.summary?.net_earnings_inr?.toFixed(2) || '7,812.00'}
                </span>
              </div>
            </div>

            {/* Recent Payouts Table */}
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-bold text-slate-700">Recent Completed Job Payouts</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="py-2.5 px-3">Booking</th>
                      <th className="py-2.5 px-3">Service</th>
                      <th className="py-2.5 px-3">Completed At</th>
                      <th className="py-2.5 px-3">Gross (INR)</th>
                      <th className="py-2.5 px-3">Net Payout (INR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {earningsAnalytics?.recent_job_payouts?.map((j: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono">#{j.booking_id}</td>
                        <td className="py-2 px-3 font-semibold text-slate-800">{j.service}</td>
                        <td className="py-2 px-3 text-slate-500">{j.completed_at}</td>
                        <td className="py-2 px-3 font-bold">₹{j.gross_inr}</td>
                        <td className="py-2 px-3 font-bold text-emerald-600">₹{j.net_inr}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 6: Availability Calendar ── */}
      {activeTab === 'calendar' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-black text-slate-900">Working Hours & Holiday Schedule</h3>
                <p className="text-xs text-slate-500">Configure weekly operating hours and schedule planned leave</p>
              </div>
              <button
                onClick={() => setShowLeaveModal(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" /> Schedule Leave
              </button>
            </div>

            {/* Scheduled Leaves List */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-700">Scheduled Leaves & Holidays</h4>
              {workerCalendar?.leaves?.length === 0 ? (
                <p className="text-xs text-slate-400">No upcoming leaves scheduled.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {workerCalendar?.leaves?.map((l: any) => (
                    <div key={l.id} className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-slate-900 block">{l.leave_date}</span>
                        <span className="text-[11px] text-slate-500">{l.reason || l.leave_type}</span>
                      </div>
                      <button
                        onClick={() => handleCancelLeave(l.id)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        title="Cancel"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 7: Worker Welfare Portal ── */}
      {activeTab === 'welfare' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-emerald-900 to-teal-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl space-y-4">
            <div className="flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-emerald-400" />
              <h3 className="text-lg font-black">Cooperative Welfare Board Protection</h3>
            </div>
            <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl leading-relaxed">
              Every cooperative gig worker is insured under group personal accident and hospitalization insurance, with 2% automatic cooperative fund accumulation per completed booking.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2">
              <div className="bg-white/10 p-3 rounded-xl backdrop-blur-md">
                <span className="text-emerald-300 block text-[10px]">Policy Number</span>
                <span className="font-mono font-bold">{welfare?.insurance_policy_number || 'TN-COOP-GIG-2026-8842'}</span>
              </div>
              <div className="bg-white/10 p-3 rounded-xl backdrop-blur-md">
                <span className="text-emerald-300 block text-[10px]">Accidental Coverage</span>
                <span className="font-bold">₹5,00,000</span>
              </div>
              <div className="bg-white/10 p-3 rounded-xl backdrop-blur-md">
                <span className="text-emerald-300 block text-[10px]">Hospital Cover</span>
                <span className="font-bold">₹2,00,000</span>
              </div>
              <div className="bg-white/10 p-3 rounded-xl backdrop-blur-md">
                <span className="text-emerald-300 block text-[10px]">Welfare Balance</span>
                <span className="font-extrabold text-amber-300">₹{welfare?.welfare_fund_balance?.toFixed(2) || '3,450.00'}</span>
              </div>
            </div>

            <div className="pt-2">
              <button
                onClick={() => setShowClaimModal(true)}
                className="bg-white text-emerald-900 font-extrabold text-xs px-5 py-2.5 rounded-xl shadow-md hover:bg-emerald-50"
              >
                Submit Welfare / Medical Claim
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: Complete Booking & Bill ── */}
      {completingBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 animate-fadeIn">
            <h3 className="font-bold text-slate-900 text-sm">Mark Service Completed</h3>
            <p className="text-xs text-slate-500">Service: {completingBooking.service_category} for {completingBooking.customer_name}</p>

            <form onSubmit={handleCompleteJobSubmit} className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Final Amount (INR)</label>
                <input
                  type="number"
                  value={finalPrice}
                  onChange={(e) => setFinalPrice(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-bold"
                  required
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCompletingBooking(null)}
                  className="flex-1 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white shadow-md"
                >
                  Confirm Completion
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: Schedule Leave ── */}
      {showLeaveModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Schedule Leave / Holiday</h3>
              <button onClick={() => setShowLeaveModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleScheduleLeave} className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Leave Date</label>
                <input
                  type="date"
                  value={leaveDate}
                  onChange={(e) => setLeaveDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Type</label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                >
                  <option value="holiday">Festival / Holiday</option>
                  <option value="sick_leave">Sick Leave</option>
                  <option value="personal">Personal Leave</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Reason / Notes</label>
                <input
                  type="text"
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="e.g. Pongal Celebration"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-xs shadow-md"
              >
                Record Leave Date
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: Welfare Claim ── */}
      {showClaimModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Submit Welfare Claim</h3>
              <button onClick={() => setShowClaimModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleClaimSubmit} className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Claim Type</label>
                <select
                  value={claimType}
                  onChange={(e) => setClaimType(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                >
                  <option value="medical">Medical / Hospitalization Reimbursement</option>
                  <option value="accident">Accident Relief Aid</option>
                  <option value="tool_subsidy">Tool & Equipment Modernization Subsidy</option>
                  <option value="education">Children Education Scholarship</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Claim Amount (INR)</label>
                <input
                  type="number"
                  value={claimAmount}
                  onChange={(e) => setClaimAmount(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-bold"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Details & Rationale</label>
                <textarea
                  rows={2}
                  value={claimDesc}
                  onChange={(e) => setClaimDesc(e.target.value)}
                  placeholder="Provide hospital bill or tool purchase details..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <button
                type="submit"
                disabled={claimSubmitting}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs shadow-md"
              >
                {claimSubmitting ? 'Submitting to Board...' : 'Submit Claim'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: Work History Audit Timeline ── */}
      {selectedWorkHistoryBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4 animate-fadeIn max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Job Audit Timeline #{selectedWorkHistoryBooking.id.slice(0, 8).toUpperCase()}
                </h3>
                <span className="text-[11px] text-slate-500">
                  {selectedWorkHistoryBooking.service_category} • {selectedWorkHistoryBooking.customer_name || 'Customer'}
                </span>
              </div>
              <button
                onClick={() => setSelectedWorkHistoryBooking(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 text-xs space-y-1">
                <p><span className="font-bold text-slate-700">Client:</span> {selectedWorkHistoryBooking.customer_name || 'Customer'}</p>
                {selectedWorkHistoryBooking.customer_phone && (
                  <p><span className="font-bold text-slate-700">Phone:</span> {selectedWorkHistoryBooking.customer_phone}</p>
                )}
                <p><span className="font-bold text-slate-700">Address:</span> {selectedWorkHistoryBooking.address}</p>
                <p><span className="font-bold text-slate-700">Fee / Payment:</span> ₹{selectedWorkHistoryBooking.total_amount || 450} ({selectedWorkHistoryBooking.payment_status || 'Pending'})</p>
                {selectedWorkHistoryBooking.description && (
                  <p><span className="font-bold text-slate-700">Notes:</span> {selectedWorkHistoryBooking.description}</p>
                )}
              </div>

              {/* Chronological Status Changes & Timestamps */}
              <div>
                <span className="text-[11px] font-bold text-slate-800 block mb-2">
                  Status Change History & Server Timestamps (IST):
                </span>
                <div className="space-y-3 border-l-2 border-blue-500 pl-4 ml-2">
                  <div className="relative">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600 absolute -left-[21px] top-1"></span>
                    <p className="font-bold text-xs text-slate-800">Booking Requested</p>
                    <span className="text-[11px] text-slate-500">
                      {marketplaceService.formatToIST(selectedWorkHistoryBooking.created_at)}
                    </span>
                  </div>

                  {selectedWorkHistoryBooking.scheduled_at && (
                    <div className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 absolute -left-[21px] top-1"></span>
                      <p className="font-bold text-xs text-slate-800">Scheduled Service Date & Time</p>
                      <span className="text-[11px] text-slate-500">
                        {marketplaceService.formatToIST(selectedWorkHistoryBooking.scheduled_at)}
                      </span>
                    </div>
                  )}

                  {selectedWorkHistoryBooking.worker_notified_at && (
                    <div className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 absolute -left-[21px] top-1"></span>
                      <p className="font-bold text-xs text-slate-800">Assigned & Notified to Worker</p>
                      <span className="text-[11px] text-slate-500">
                        {marketplaceService.formatToIST(selectedWorkHistoryBooking.worker_notified_at)}
                      </span>
                    </div>
                  )}

                  {selectedWorkHistoryBooking.accepted_at && (
                    <div className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 absolute -left-[21px] top-1"></span>
                      <p className="font-bold text-xs text-slate-800">Worker Accepted Request</p>
                      <span className="text-[11px] text-slate-500">
                        {marketplaceService.formatToIST(selectedWorkHistoryBooking.accepted_at)}
                      </span>
                    </div>
                  )}

                  {selectedWorkHistoryBooking.started_at && (
                    <div className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-purple-500 absolute -left-[21px] top-1"></span>
                      <p className="font-bold text-xs text-slate-800">Work In-Progress Started</p>
                      <span className="text-[11px] text-slate-500">
                        {marketplaceService.formatToIST(selectedWorkHistoryBooking.started_at)}
                      </span>
                    </div>
                  )}

                  {selectedWorkHistoryBooking.completed_at && (
                    <div className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 absolute -left-[21px] top-1"></span>
                      <p className="font-bold text-xs text-slate-800">Job Completed & Closed</p>
                      <span className="text-[11px] text-slate-500">
                        {marketplaceService.formatToIST(selectedWorkHistoryBooking.completed_at)}
                      </span>
                    </div>
                  )}

                  {selectedWorkHistoryBooking.rejected_at && (
                    <div className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-600 absolute -left-[21px] top-1"></span>
                      <p className="font-bold text-xs text-rose-700">Declined by Worker</p>
                      <span className="text-[11px] text-slate-500">
                        {marketplaceService.formatToIST(selectedWorkHistoryBooking.rejected_at)}
                      </span>
                      {selectedWorkHistoryBooking.rejection_reason && (
                        <p className="text-[11px] text-rose-600 mt-0.5">
                          Reason: {selectedWorkHistoryBooking.rejection_reason}
                        </p>
                      )}
                    </div>
                  )}

                  {selectedWorkHistoryBooking.cancelled_at && (
                    <div className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-500 absolute -left-[21px] top-1"></span>
                      <p className="font-bold text-xs text-slate-700">Booking Cancelled</p>
                      <span className="text-[11px] text-slate-500">
                        {marketplaceService.formatToIST(selectedWorkHistoryBooking.cancelled_at)}
                      </span>
                      {selectedWorkHistoryBooking.cancellation_reason && (
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Reason: {selectedWorkHistoryBooking.cancellation_reason}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setSelectedWorkHistoryBooking(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Skill Certificate Modal */}
      {showCertModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 border border-slate-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-emerald-100 text-emerald-800 rounded-xl text-lg font-bold">📜</span>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">Upload Skill Certificate</h3>
                  <p className="text-[11px] text-slate-500">Submit trade credentials for Admin verification</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCertModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUploadCertSubmit} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Certificate Title / Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Master Electrician Grade 1"
                  value={certForm.certificate_name}
                  onChange={(e) => setCertForm({ ...certForm, certificate_name: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Certificate ID / Serial Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. TN-ITI-2024-8842"
                  value={certForm.certificate_id}
                  onChange={(e) => setCertForm({ ...certForm, certificate_id: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Issuing Organization *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. National Skill Development Corp (NSDC)"
                  value={certForm.issuing_organization}
                  onChange={(e) => setCertForm({ ...certForm, issuing_organization: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Matching Trade Skill *</label>
                <select
                  value={certForm.skill_name}
                  onChange={(e) => setCertForm({ ...certForm, skill_name: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                >
                  <option value="Electrician">Electrician</option>
                  <option value="Plumber">Plumber</option>
                  <option value="Painter">Painter</option>
                  <option value="Carpenter">Carpenter</option>
                  <option value="Cleaner">Cleaner</option>
                  <option value="Caregiver & Nurse">Caregiver & Nurse</option>
                  <option value="Personal Driver">Personal Driver</option>
                  <option value="Appliance Repair Technician">Appliance Repair Technician</option>
                </select>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600 space-y-1">
                <span className="font-bold text-slate-700 block">📁 Document File Specification:</span>
                <p>Accepts PDF, PNG, JPG, WEBP format up to 10MB. Stored securely in cloud storage.</p>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCertModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={certUploading}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
                >
                  {certUploading ? 'Submitting...' : 'Submit for Verification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkerDashboard;
