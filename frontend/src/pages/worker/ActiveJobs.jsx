import React, { useState, useEffect } from 'react';
import StatusBadge from '../../components/StatusBadge';
import LiveTrackingMap from '../../components/LiveTrackingMap';
import Modal from '../../components/Modal';
import { useLiveLocationTracker } from '../../hooks/useLiveLocationTracker';
import { Briefcase, MapPin, CheckCircle2, Play, Navigation, Compass } from 'lucide-react';
import api from '../../services/api';

export default function ActiveJobs() {
  const [jobs, setJobs] = useState([]);
  const [navigatingJob, setNavigatingJob] = useState(null);

  const activeBookingId = navigatingJob ? (navigatingJob.id || navigatingJob.bookingId) : null;
  const { workerLoc, customerLoc, distanceKm, xgboostPrediction } = useLiveLocationTracker(
    activeBookingId,
    'worker',
    !!navigatingJob
  );

  useEffect(() => {
    const fetchActiveJobs = async () => {
      try {
        const res = await api.get('/worker/active-jobs');
        if (res.data.success) setJobs(res.data.data);
      } catch (err) {
        console.warn('Fetch active jobs fallback');
      }
    };
    fetchActiveJobs();
  }, []);

  const handleMarkCompleted = async (id) => {
    try {
      await api.put(`/bookings/${id}/complete`);
      setJobs(jobs.filter((j) => (j.id || j.bookingId) !== id));
      if (navigatingJob && (navigatingJob.id || navigatingJob.bookingId) === id) {
        setNavigatingJob(null);
      }
    } catch (e) {
      setJobs(jobs.filter((j) => (j.id || j.bookingId) !== id));
      if (navigatingJob && (navigatingJob.id || navigatingJob.bookingId) === id) {
        setNavigatingJob(null);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Active & In-Progress Jobs</h1>
        <p className="text-sm text-slate-500">Track jobs you've accepted, stream live GPS updates, and mark work as completed.</p>
      </div>

      <div className="space-y-4">
        {jobs.length === 0 ? (
          <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center">
            <Briefcase className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-slate-700">No Active Jobs</h3>
            <p className="text-xs text-slate-500 mt-1">Accept incoming booking requests to begin working on jobs.</p>
          </div>
        ) : (
          jobs.map((j) => (
            <div key={j.id || j.bookingId} className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <span className="text-lg font-bold text-slate-900">{j.serviceType}</span>
                  <StatusBadge status={j.status} />
                </div>
                <div className="text-xs text-slate-500 space-y-1">
                  <p><strong>Customer:</strong> {j.customerName} ({j.customerMobile})</p>
                  <p className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-slate-400" /> {j.location}</p>
                  <p><strong>Scheduled:</strong> {j.date} • {j.time}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 justify-end">
                <button
                  onClick={() => setNavigatingJob(j)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-md transition-all animate-pulse"
                >
                  <Navigation className="w-4 h-4 fill-white stroke-emerald-600 transform rotate-45" />
                  <span>Live Navigation & GPS</span>
                </button>

                <span className="text-base font-extrabold text-slate-900 mr-2">₹{j.amount}</span>
                <button onClick={() => handleMarkCompleted(j.id || j.bookingId)} className="btn-emerald text-xs px-4 py-2">
                  <CheckCircle2 className="w-4 h-4" /> Mark Completed
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Worker Live Navigation & GPS Stream Modal */}
      <Modal
        isOpen={!!navigatingJob}
        onClose={() => setNavigatingJob(null)}
        title={`Live Navigation to Customer: ${navigatingJob?.customerName}`}
      >
        <div className="space-y-4">
          <LiveTrackingMap
            workerLoc={workerLoc}
            customerLoc={customerLoc}
            distanceKm={distanceKm}
            xgboostPrediction={xgboostPrediction}
            workerName="You (Worker)"
            serviceType={navigatingJob?.serviceType || 'Service'}
            height="380px"
          />
          <button onClick={() => setNavigatingJob(null)} className="btn-primary w-full">
            Close Navigation Map
          </button>
        </div>
      </Modal>
    </div>
  );
}

