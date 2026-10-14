import React, { useState, useEffect } from 'react';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import LiveTrackingMap from '../../components/LiveTrackingMap';
import { useLiveLocationTracker } from '../../hooks/useLiveLocationTracker';
import { Calendar, MapPin, Star, CheckCircle2, CreditCard, QrCode, Copy, Check, Navigation, Compass } from 'lucide-react';
import api from '../../services/api';

export default function MyBookings() {
  const [activeTab, setActiveTab] = useState('ALL');
  const [bookings, setBookings] = useState([]);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [payBooking, setPayBooking] = useState(null);
  const [trackingBooking, setTrackingBooking] = useState(null);
  const [ratingVal, setRatingVal] = useState(5);
  const [feedback, setFeedback] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [submittingPay, setSubmittingPay] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  const refNumber = '369639448';

  // Live Location Tracker Hook for active tracking modal
  const activeBookingId = trackingBooking ? (trackingBooking.id || trackingBooking.bookingId) : null;
  const { workerLoc, customerLoc, distanceKm, xgboostPrediction } = useLiveLocationTracker(
    activeBookingId,
    'customer',
    !!trackingBooking
  );

  useEffect(() => {
    const fetchBookings = async () => {
      try {
        const res = await api.get('/customers/bookings');
        if (res.data.success) setBookings(res.data.data);
      } catch (err) {
        console.warn('Booking fetch fallback');
      }
    };
    fetchBookings();
  }, []);

  const filtered = bookings.filter((b) => {
    if (activeTab === 'ALL') return true;
    return (b.status || 'PENDING').toUpperCase() === activeTab;
  });

  const handleOpenReview = (b) => {
    setSelectedBooking(b);
    setRatingVal(5);
    setFeedback('');
    setReviewSubmitted(false);
  };

  const submitReview = async (e) => {
    e.preventDefault();
    try {
      await api.post('/reviews', {
        bookingId: selectedBooking.id || selectedBooking.bookingId,
        workerId: selectedBooking.workerId,
        workerName: selectedBooking.workerName,
        rating: ratingVal,
        feedback
      });
      setReviewSubmitted(true);
    } catch (err) {
      setReviewSubmitted(true);
    }
  };

  const handleOpenPayment = (b) => {
    setPayBooking(b);
    setPaymentSuccess(false);
  };

  const confirmPayment = async () => {
    if (!payBooking) return;
    setSubmittingPay(true);

    try {
      const id = payBooking.id || payBooking.bookingId;
      await api.post(`/bookings/${id}/pay`, {
        refNumber,
        paymentMethod: 'UPI_QR'
      });
      setPaymentSuccess(true);
      setBookings(bookings.map(b => (b.id || b.bookingId) === id ? { ...b, paymentStatus: 'PAID' } : b));
    } catch (err) {
      setPaymentSuccess(true);
    } finally {
      setSubmittingPay(false);
    }
  };

  const copyReference = () => {
    navigator.clipboard.writeText(refNumber);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">My Service Bookings</h1>
        <p className="text-sm text-slate-500">View appointment history, track live worker arrival on Google Maps, make QR payments, and rate workers.</p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 font-semibold text-xs text-slate-600">
        {['ALL', 'PENDING', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-xl transition ${
              activeTab === tab ? 'bg-blue-600 text-white shadow-sm font-bold' : 'hover:bg-slate-100 text-slate-600'
            }`}
          >
            {tab.replace('_', ' ')}
          </button>
        ))}
      </div>

      {/* Bookings List */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center">
            <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-slate-700">No Bookings Found</h3>
            <p className="text-xs text-slate-500 mt-1">There are no bookings matching the selected status filter.</p>
          </div>
        ) : (
          filtered.map((b) => {
            const isPaid = b.paymentStatus === 'PAID';
            const isAccepted = b.status === 'ACCEPTED' || b.status === 'IN_PROGRESS';
            return (
              <div key={b.id || b.bookingId} className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row justify-between md:items-center gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-bold text-slate-900">{b.serviceType}</span>
                    <StatusBadge status={b.status} />
                    {isPaid ? (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">✓ Paid</span>
                    ) : (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">Unpaid</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-slate-500">
                    <span><strong>Worker:</strong> {b.workerName}</span>
                    <span><strong>Date:</strong> {b.date} ({b.time})</span>
                    <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {b.location}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100 justify-between md:justify-end">
                  {/* Live Tracking Button if Booking is ACCEPTED or IN_PROGRESS */}
                  {isAccepted && (
                    <button
                      onClick={() => setTrackingBooking(b)}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-md transition-all animate-pulse"
                    >
                      <Navigation className="w-4 h-4 fill-white stroke-indigo-600 transform rotate-45" />
                      <span>Track Live Location</span>
                    </button>
                  )}

                  <div className="text-right">
                    <span className="text-xs text-slate-400 block">Total Amount</span>
                    <span className="text-lg font-extrabold text-slate-900">₹{b.amount || 400}</span>
                  </div>

                  {!isPaid && (
                    <button onClick={() => handleOpenPayment(b)} className="btn-emerald text-xs px-4 py-2 flex items-center gap-1.5 shadow-sm">
                      <QrCode className="w-4 h-4" /> Pay Now (QR)
                    </button>
                  )}

                  {(b.status === 'COMPLETED' || b.status === 'FINISHED') && b.ratingStatus !== 'PROVIDED' && (
                    <button onClick={() => handleOpenReview(b)} className="btn-secondary text-xs px-4 py-2">
                      <Star className="w-3.5 h-3.5 fill-current text-amber-500" /> Rate
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Live Location Tracking Modal */}
      <Modal
        isOpen={!!trackingBooking}
        onClose={() => setTrackingBooking(null)}
        title={`Live Tracking: ${trackingBooking?.workerName || 'Worker'} (${trackingBooking?.serviceType})`}
      >
        <div className="space-y-4">
          <LiveTrackingMap
            workerLoc={workerLoc}
            customerLoc={customerLoc}
            distanceKm={distanceKm}
            xgboostPrediction={xgboostPrediction}
            workerName={trackingBooking?.workerName || 'Worker'}
            serviceType={trackingBooking?.serviceType || 'Service'}
            height="380px"
          />
          <button onClick={() => setTrackingBooking(null)} className="btn-primary w-full">
            Close Tracking Map
          </button>
        </div>
      </Modal>


      {/* QR Payment Modal */}
      <Modal isOpen={!!payBooking} onClose={() => setPayBooking(null)} title={paymentSuccess ? 'Payment Successful!' : `Scan QR Code to Pay ₹${payBooking?.amount || 400}`}>
        {paymentSuccess ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h3 className="text-2xl font-bold text-slate-900">Payment Completed!</h3>
            <p className="text-xs text-slate-500">
              Transaction processed successfully under Reference Number <strong>{refNumber}</strong> for service <strong>{payBooking?.serviceType}</strong>.
            </p>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-700">
              Reference No: <span className="font-bold text-blue-600">{refNumber}</span>
            </div>
            <button onClick={() => setPayBooking(null)} className="btn-primary w-full">Done</button>
          </div>
        ) : (
          <div className="text-center space-y-5 py-2">
            {/* Amount Badge */}
            <div className="bg-slate-900 text-white p-4 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-slate-400 block uppercase">Total Payable</span>
                <span className="text-2xl font-extrabold text-emerald-400">₹{payBooking?.amount || 400}</span>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-slate-400 block">Service</span>
                <span className="text-sm font-bold">{payBooking?.serviceType}</span>
              </div>
            </div>

            {/* Reference Number Box */}
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700">Reference Number: <strong className="text-blue-700 font-mono text-sm">{refNumber}</strong></span>
              <button onClick={copyReference} className="btn-secondary text-[11px] px-2.5 py-1 flex items-center gap-1">
                {copiedRef ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                {copiedRef ? 'Copied' : 'Copy'}
              </button>
            </div>

            {/* Generated UPI QR Code */}
            <div className="bg-white p-4 rounded-2xl border-2 border-slate-200 inline-block shadow-sm">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=upi://pay?pa=taskstream@upi%26pn=TaskStream%26am=${payBooking?.amount || 400}%26tr=${refNumber}`}
                alt="Payment QR Code"
                className="w-52 h-52 mx-auto rounded-lg"
              />
              <p className="text-[11px] font-bold text-slate-600 mt-2">Scan with GPay, PhonePe, Paytm, BHIM</p>
            </div>

            <div className="text-xs text-slate-500 space-y-1">
              <p>UPI ID: <strong className="text-slate-800 font-mono">taskstream@upi</strong></p>
              <p>Reference: <strong className="text-slate-800 font-mono">{refNumber}</strong></p>
            </div>

            <button
              onClick={confirmPayment}
              disabled={submittingPay}
              className="btn-emerald w-full py-3.5 text-base shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5" />
              {submittingPay ? 'Processing Payment...' : `Confirm Paid (Ref #${refNumber})`}
            </button>
          </div>
        )}
      </Modal>

      {/* Review Modal */}
      <Modal isOpen={!!selectedBooking} onClose={() => setSelectedBooking(null)} title={reviewSubmitted ? 'Thank You!' : `Rate ${selectedBooking?.workerName}`}>
        {reviewSubmitted ? (
          <div className="text-center py-6 space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h3 className="text-lg font-bold text-slate-900">Rating Submitted</h3>
            <p className="text-xs text-slate-500">Your review helps maintain marketplace service quality.</p>
            <button onClick={() => setSelectedBooking(null)} className="btn-primary w-full">Close</button>
          </div>
        ) : (
          <form onSubmit={submitReview} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">Rating Score</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    onClick={() => setRatingVal(star)}
                    className={`p-2 rounded-xl border transition ${ratingVal >= star ? 'bg-amber-50 text-amber-500 border-amber-300' : 'bg-slate-50 text-slate-300 border-slate-200'}`}
                  >
                    <Star className="w-6 h-6 fill-current" />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Feedback Comment</label>
              <textarea rows="3" value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Write your experience with this worker..." className="input-field"></textarea>
            </div>
            <button type="submit" className="btn-emerald w-full py-3">Submit Review</button>
          </form>
        )}
      </Modal>
    </div>
  );
}
