import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../context/LanguageContext';
import {
  marketplaceService,
  ServiceItem,
  NearbyWorker,
  BookingRecord
} from '../services/marketplaceService';
import {
  Search,
  MapPin,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Star,
  CheckCircle2,
  Calendar,
  X,
  Phone,
  Flame,
  ChevronRight,
  Filter,
  Mic,
  MicOff,
  Bot,
  Sparkles,
  Heart,
  RefreshCw,
  Plus,
  Trash2,
  Pause,
  Play,
  Navigation,
  MessageSquare,
  CreditCard,
  Lock,
  ArrowLeft
} from 'lucide-react';
import { getApiBaseUrl } from '../services/api';

export const CustomerDashboard: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();

  // State
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [nearbyWorkers, setNearbyWorkers] = useState<NearbyWorker[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [favouriteWorkers, setFavouriteWorkers] = useState<any[]>([]);
  const [recurringSchedules, setRecurringSchedules] = useState<any[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'services' | 'nearby' | 'bookings' | 'favourites' | 'recurring' | 'addresses'>('services');

  // Booking Modal
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [selectedWorker, setSelectedWorker] = useState<NearbyWorker | null>(null);
  const [bookingAddress, setBookingAddress] = useState('Flat 302, Green Meadows Apartment, Gandhipuram');
  const [bookingDesc, setBookingDesc] = useState('');
  const [isEmergency, setIsEmergency] = useState(false);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Rating Modal
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewBookingId, setReviewBookingId] = useState<string | null>(null);
  const [ratingScore, setRatingScore] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  // Voice Search State
  const [isListening, setIsListening] = useState(false);
  const [voiceResult, setVoiceResult] = useState<any | null>(null);

  // Smart Assistant Modal
  const [showAssistant, setShowAssistant] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'bot'; text: string; action?: string }>>([
    {
      sender: 'bot',
      text: language === 'ta'
        ? 'வணக்கம்! நான் உங்கள் சக்தி சேவா ஸ்மார்ட் உதவியாளர். கட்டணங்கள், கூட்டுறவு விவரங்கள் அல்லது முன்பதிவு குறித்து என்னிடம் கேட்கலாம்.'
        : 'Hello! I am your Sakthi Seva Smart Assistant. Ask me about certified trades, transparent pricing, or booking guidance.'
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  // New Address Modal
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [newAddrLabel, setNewAddrLabel] = useState('Home');
  const [newAddrName, setNewAddrName] = useState('');
  const [newAddrPhone, setNewAddrPhone] = useState('');
  const [newAddrLine, setNewAddrLine] = useState('');
  const [newAddrLandmark, setNewAddrLandmark] = useState('');
  const [newAddrCity, setNewAddrCity] = useState('Coimbatore');

  // Recurring Schedule Modal
  const [showRecurringModal, setShowRecurringModal] = useState(false);
  const [recCategory, setRecCategory] = useState('Electrician');
  const [recFrequency, setRecFrequency] = useState('weekly');
  const [recTimeSlot, setRecTimeSlot] = useState('10:00 AM');
  const [recDayOfWeek, setRecDayOfWeek] = useState('Saturday');
  const [recAddress, setRecAddress] = useState('Flat 302, Green Meadows Apartment, Gandhipuram');

  // Live Location Tracker Modal
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [trackingWorkerName, setTrackingWorkerName] = useState('');
  const [liveLocationData, setLiveLocationData] = useState<any | null>(null);

  // Booking Selection State (Specific Worker, Date & Time)
  const [serviceDate, setServiceDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [serviceTime, setServiceTime] = useState<string>('10:00 AM');
  const [serviceWorkersList, setServiceWorkersList] = useState<NearbyWorker[]>([]);
  const [loadingServiceWorkers, setLoadingServiceWorkers] = useState<boolean>(false);

  // Booking History Status Filter & Detailed View Modal
  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>('all');
  const [selectedHistoryBooking, setSelectedHistoryBooking] = useState<BookingRecord | null>(null);

  // Worker Certificate Inspection Modal (Customer View)
  const [selectedWorkerCertData, setSelectedWorkerCertData] = useState<any | null>(null);
  const [loadingCerts, setLoadingCerts] = useState(false);

  // Stripe Payment State
  const [stripeModalBooking, setStripeModalBooking] = useState<BookingRecord | null>(null);
  const [stripeLoading, setStripeLoading] = useState(false);
  const [stripePaymentIntentId, setStripePaymentIntentId] = useState<string | null>(null);
  const [stripeSuccess, setStripeSuccess] = useState<any | null>(null);
  const [stripeError, setStripeError] = useState<string | null>(null);
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvc, setCardCvc] = useState('123');

  const openStripePaymentModal = async (booking: BookingRecord) => {
    setStripeModalBooking(booking);
    setStripeError(null);
    setStripeSuccess(null);
    setStripeLoading(true);
    setCardName(user?.full_name || 'Cardholder');
    try {
      const amount = booking.final_price || booking.total_amount || 500;
      const res = await marketplaceService.createStripePaymentIntent(booking.id, amount);
      setStripePaymentIntentId(res.payment_intent_id);
    } catch (err: any) {
      setStripeError(err?.response?.data?.detail || 'Failed to initialize Stripe PaymentIntent.');
    } finally {
      setStripeLoading(false);
    }
  };

  const handleConfirmStripePayment = async () => {
    if (!stripeModalBooking || !stripePaymentIntentId) return;
    setStripeLoading(true);
    setStripeError(null);
    try {
      const res = await marketplaceService.confirmStripePayment(
        stripeModalBooking.id,
        stripePaymentIntentId
      );
      setStripeSuccess(res);
      fetchBookings();
    } catch (err: any) {
      setStripeError(err?.response?.data?.detail || 'Stripe payment confirmation failed.');
    } finally {
      setStripeLoading(false);
    }
  };

  const handleViewWorkerCertificates = async (workerId: string, workerName?: string) => {
    if (!workerId) return;
    setLoadingCerts(true);
    try {
      const data = await marketplaceService.getWorkerApprovedCertificates(workerId);
      setSelectedWorkerCertData({
        ...data,
        worker_name: workerName || data.worker_name,
      });
    } catch (err: any) {
      alert(err.response?.data?.detail || 'No verified certificates available for this worker yet.');
    } finally {
      setLoadingCerts(false);
    }
  };

  const loadData = async (filter?: string) => {
    setLoading(true);
    try {
      const activeFilter = filter !== undefined ? filter : bookingStatusFilter;
      const [svc, wrk, bk, fav, rec, addrs] = await Promise.all([
        marketplaceService.getServices(),
        marketplaceService.findNearbyWorkers(),
        marketplaceService.getCustomerBookings(activeFilter !== 'all' ? activeFilter : undefined),
        marketplaceService.getFavouriteWorkers(),
        marketplaceService.getRecurringBookings(),
        marketplaceService.getCustomerAddresses()
      ]);
      setServices(svc);
      setNearbyWorkers(wrk);
      setBookings(bk);
      setFavouriteWorkers(fav);
      setRecurringSchedules(rec);
      setSavedAddresses(addrs);
      if (addrs && addrs.length > 0) {
        const def = addrs.find((a: any) => a.is_default) || addrs[0];
        setBookingAddress(def.address_line);
        setRecAddress(def.address_line);
      }
    } catch (e) {
      console.warn('Dashboard load note:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Voice Search Handler (Web Speech API)
  const startVoiceSearch = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      const manual = window.prompt(
        language === 'ta'
          ? 'உங்கள் குரல் தேடலை உள்ளிடவும் (எ.கா. எனக்கு எலக்ட்ரீஷியன் வேண்டும் காந்திபுரம் அவசரம்):'
          : 'Enter your voice query (e.g. Need urgent electrician in Gandhipuram):'
      );
      if (manual) processVoiceInput(manual);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = language === 'ta' ? 'ta-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setIsListening(true);
    recognition.start();

    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      setIsListening(false);
      await processVoiceInput(transcript);
    };

    recognition.onerror = () => {
      setIsListening(false);
      alert(language === 'ta' ? 'குரல் உள்ளீட்டை பெற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.' : 'Voice recognition failed. Please try typing.');
    };

    recognition.onend = () => {
      setIsListening(false);
    };
  };

  const processVoiceInput = async (transcript: string) => {
    const result = await marketplaceService.interpretVoiceIntent(transcript, language);
    setVoiceResult(result);
  };

  // Assistant Chat Handler
  const handleSendChatMessage = async (msgText?: string) => {
    const textToSend = msgText || chatInput;
    if (!textToSend.trim()) return;

    const newMsgs = [...chatMessages, { sender: 'user' as const, text: textToSend }];
    setChatMessages(newMsgs);
    setChatInput('');
    setChatLoading(true);

    try {
      const resp = await marketplaceService.askSmartAssistant(textToSend, language);
      setChatMessages([
        ...newMsgs,
        {
          sender: 'bot' as const,
          text: resp.reply,
          action: resp.should_escalate_to_helpline ? 'open_helpline_ticket' : undefined
        }
      ]);
    } catch {
      setChatMessages([
        ...newMsgs,
        { sender: 'bot' as const, text: 'I am here to assist you with services, rates, and cooperative support.' }
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleOpenBooking = async (service?: ServiceItem, worker?: NearbyWorker, emergency = false, prefAddress?: string) => {
    setSelectedService(service || null);
    setSelectedWorker(worker || null);
    setIsEmergency(emergency);
    if (prefAddress) setBookingAddress(prefAddress);
    setBookingDesc(emergency ? 'URGENT: Emergency service dispatch needed immediately!' : '');
    setServiceDate(new Date().toISOString().split('T')[0]);
    setServiceTime('10:00 AM');
    setShowBookingModal(true);

    const cat = service?.category || worker?.service_categories?.[0];
    if (cat) {
      setLoadingServiceWorkers(true);
      try {
        const list = await marketplaceService.getWorkersByCategory(cat);
        setServiceWorkersList(list);
        if (worker) {
          setSelectedWorker(worker);
        } else if (list.length > 0) {
          setSelectedWorker(list[0]);
        }
      } catch (e) {
        console.warn('Failed to load workers by category:', e);
      } finally {
        setLoadingServiceWorkers(false);
      }
    }
  };

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bookingSubmitting) return; // Prevent duplicate clicks

    // 1. Strict Validation of all required fields
    if (!user || !user.uid) {
      alert(language === 'ta' ? 'முன்பதிவு செய்ய வாடிக்கையாளராக உள்நுழையவும்.' : 'Please sign in as a customer to place a booking.');
      return;
    }

    if (!selectedWorker) {
      alert(language === 'ta' ? 'பணியாளரைத் தேர்ந்தெடுக்கவும்.' : 'Please select a verified worker to continue.');
      return;
    }

    if (!selectedService && (!selectedWorker.service_categories || selectedWorker.service_categories.length === 0)) {
      alert(language === 'ta' ? 'சேவைத் துறையைத் தேர்ந்தெடுக்கவும்.' : 'Please select a service trade to continue.');
      return;
    }

    if (!serviceDate) {
      alert(language === 'ta' ? 'சேவை தேதியைத் தேர்ந்தெடுக்கவும்.' : 'Please select a service date.');
      return;
    }

    if (!serviceTime) {
      alert(language === 'ta' ? 'விரும்பிய நேரத்தைத் தேர்ந்தெடுக்கவும்.' : 'Please select a requested service time.');
      return;
    }

    if (!bookingAddress || !bookingAddress.trim()) {
      alert(language === 'ta' ? 'சேவை முகவரியை உள்ளிடவும்.' : 'Please enter your service address/location.');
      return;
    }

    setBookingSubmitting(true);
    try {
      const category = selectedService?.category || selectedWorker?.service_categories?.[0] || 'General';
      const targetWorkerId = selectedWorker?.user_id || selectedWorker?.worker_id || selectedWorker?.worker_profile_id;

      const created = await marketplaceService.createBooking({
        service_category: category,
        description: bookingDesc || (isEmergency ? 'Emergency dispatch request' : 'Standard service request'),
        address: bookingAddress.trim(),
        worker_id: targetWorkerId,
        service_date: serviceDate,
        service_time: serviceTime,
        is_emergency: isEmergency,
        total_amount: isEmergency ? 800 : (selectedService?.base_price || 450)
      });

      if (!created || !created.id) {
        throw new Error('Database insertion could not be verified. Please check connection and try again.');
      }

      setShowBookingModal(false);
      setVoiceResult(null);
      setNotice(
        selectedWorker
          ? (language === 'ta'
              ? `✅ முன்பதிவு வைக்கப்பட்டது! கோரிக்கை பணியாளர் ${selectedWorker.full_name} (${category})-க்கு அனுப்பப்பட்டது.`
              : `✅ Booking placed! Request assigned specifically to ${selectedWorker.full_name} (${category}).`)
          : (language === 'ta' ? '✅ சேவை முன்பதிவு வெற்றிகரமாக முடிந்தது!' : '✅ Service booking successfully placed!')
      );
      await loadData();
      setActiveTab('bookings');
      setTimeout(() => setNotice(null), 6000);
    } catch (err: any) {
      console.error('[CustomerDashboard] Booking submission error:', err);
      const isNetwork = err?.message?.toLowerCase().includes('network') || err?.code === 'ERR_NETWORK';
      const userMsg = isNetwork
        ? (language === 'ta'
            ? 'சேவையக இணைப்பு தோல்வியடைந்தது. பின்தள சேவையகம் (Backend API) இயங்குகிறதா என்பதை உறுதிப்படுத்தவும்.'
            : 'Unable to connect to the Sakthi Seva backend server. Please verify the API backend service is online and try again.')
        : (err?.response?.data?.detail || err?.message || 'Booking failed. Please try again.');
      alert(`Booking failed: ${userMsg}`);
    } finally {
      setBookingSubmitting(false); // ALWAYS reset loading state
    }
  };

  const handleViewBookingDetails = async (b: BookingRecord) => {
    setSelectedHistoryBooking(b);
    try {
      const detailed = await marketplaceService.getCustomerBookingDetails(b.id);
      if (detailed) {
        setSelectedHistoryBooking(detailed);
      }
    } catch {
      // maintain b
    }
  };

  const handleCancelBooking = async (id: string) => {
    if (!window.confirm(language === 'ta' ? 'இந்த பதிவை ரத்து செய்ய விரும்புகிறீர்களா?' : 'Are you sure you want to cancel this booking?')) {
      return;
    }
    await marketplaceService.cancelBooking(id);
    setNotice(language === 'ta' ? 'முன்பதிவு ரத்து செய்யப்பட்டது.' : 'Booking cancelled successfully.');
    await loadData();
    setTimeout(() => setNotice(null), 4000);
  };

  const handleTrackLiveLocation = async (workerId: string, workerName: string) => {
    setTrackingWorkerName(workerName);
    setShowTrackingModal(true);
    const loc = await marketplaceService.getWorkerLiveLocation(workerId);
    setLiveLocationData(loc);
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddrLine.trim()) return;
    await marketplaceService.addCustomerAddress({
      label: newAddrLabel,
      recipient_name: newAddrName || user?.full_name,
      phone_number: newAddrPhone || user?.phone_number,
      address_line: newAddrLine,
      landmark: newAddrLandmark,
      city: newAddrCity,
      district: 'Coimbatore',
      is_default: savedAddresses.length === 0
    });
    setShowAddressModal(false);
    setNewAddrLine('');
    setNewAddrLandmark('');
    await loadData();
    setNotice(language === 'ta' ? 'புதிய முகவரி சேர்க்கப்பட்டது!' : 'New address saved successfully!');
    setTimeout(() => setNotice(null), 4000);
  };

  const handleSetDefaultAddress = async (id: string) => {
    await marketplaceService.setDefaultCustomerAddress(id);
    await loadData();
  };

  const handleDeleteAddress = async (id: string) => {
    await marketplaceService.deleteCustomerAddress(id);
    await loadData();
  };

  const handleCreateRecurring = async (e: React.FormEvent) => {
    e.preventDefault();
    await marketplaceService.createRecurringBooking({
      service_category: recCategory,
      address: recAddress,
      frequency: recFrequency,
      preferred_time_slot: recTimeSlot,
      day_of_week: recDayOfWeek,
      start_date: new Date().toISOString().split('T')[0]
    });
    setShowRecurringModal(false);
    await loadData();
    setNotice(language === 'ta' ? 'தொடர் முன்பதிவு திட்டம் வெற்றிகரமாக துவங்கியது!' : 'Recurring schedule successfully established!');
    setTimeout(() => setNotice(null), 4000);
  };

  const handleToggleRecurringPause = async (id: string, isPaused: boolean) => {
    if (isPaused) {
      await marketplaceService.resumeRecurringBooking(id);
    } else {
      await marketplaceService.pauseRecurringBooking(id);
    }
    await loadData();
  };

  const handleCancelRecurring = async (id: string) => {
    if (!window.confirm('Cancel this recurring schedule?')) return;
    await marketplaceService.cancelRecurringBooking(id);
    await loadData();
  };

  // Filtered Services
  const filteredServices = services.filter((s) => {
    const matchesCat = selectedCategory === 'all' || s.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch =
      s.name_en.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.name_ta && s.name_ta.includes(searchQuery)) ||
      s.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 relative">
      {/* ── Top Hero Card ── */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/20 backdrop-blur-md mb-4 border border-white/20">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-300" />
            {language === 'ta' ? 'தமிழ்நாடு கூட்டுறவு தொழிலாளர் இணையம்' : 'Tamil Nadu Labour Cooperative Federation'}
          </span>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight mb-2">
            {language === 'ta' ? `வணக்கம், ${user?.full_name || 'நுகர்வோர்'}!` : `Welcome, ${user?.full_name || 'Customer'}!`}
          </h1>
          <p className="text-blue-100 text-xs sm:text-sm font-medium leading-relaxed">
            {language === 'ta'
              ? 'சரிபார்க்கப்பட்ட உள்ளூர் கைவினைஞர்களை உடனே முன்பதிவு செய்யுங்கள். வெளிப்படையான கூட்டுறவு கட்டணங்கள் மற்றும் உத்தரவாதமான தரம்.'
              : 'Directly access certified local cooperative artisans with zero surge pricing, verified credentials, and comprehensive escrow guarantees.'}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={() => handleOpenBooking(undefined, undefined, true)}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-lg transition-all animate-pulse"
            >
              <Flame className="w-4 h-4" />
              {language === 'ta' ? '24/7 அவசர சேவை கோரிக்கை' : '24/7 Emergency Priority Booking'}
            </button>
            <button
              onClick={() => setActiveTab('favourites')}
              className="bg-white/10 hover:bg-white/20 text-white font-semibold px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 border border-white/20 transition-all"
            >
              <Heart className="w-4 h-4 text-rose-300" />
              {language === 'ta' ? 'விருப்பமான பணியாளர்கள்' : 'Favourite Workers'} ({favouriteWorkers.length})
            </button>
            <button
              onClick={() => setShowAssistant(true)}
              className="bg-blue-500 hover:bg-blue-600 text-white font-semibold px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-md transition-all"
            >
              <Bot className="w-4 h-4 text-blue-200" />
              {language === 'ta' ? 'AI ஸ்மார்ட் உதவியாளர்' : 'Smart AI Assistant'}
            </button>
          </div>
        </div>
      </div>

      {/* Notice Banner */}
      {notice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-2xl flex items-center justify-between text-xs font-semibold shadow-sm animate-fadeIn">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-emerald-600 hover:text-emerald-900 text-xs">✕</button>
        </div>
      )}

      {/* Voice Result Confirmation Banner */}
      {voiceResult && (
        <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-blue-100 border-2 border-blue-400 p-4 sm:p-5 rounded-2xl shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-fadeIn">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="bg-blue-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                🎤 Voice Booking Interpreted
              </span>
              <span className="text-xs font-bold text-slate-800">
                "{voiceResult.original_transcript}"
              </span>
            </div>
            <p className="text-xs text-blue-900 font-semibold">
              {language === 'ta' ? voiceResult.confirmation_message?.ta : voiceResult.confirmation_message?.en}
            </p>
            <div className="text-[11px] text-slate-600 flex gap-3 pt-1">
              <span>Trade: <b>{voiceResult.intent?.service_category}</b></span>
              <span>Area: <b>{voiceResult.intent?.extracted_location}</b></span>
              <span>Est. Base: <b>₹{voiceResult.intent?.estimated_base_price_inr}</b></span>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => handleOpenBooking({ name_en: voiceResult.intent?.service_category, category: voiceResult.intent?.service_category, base_price: voiceResult.intent?.estimated_base_price_inr || 400 }, undefined, voiceResult.intent?.is_emergency, voiceResult.intent?.extracted_location)}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-md flex-1 sm:flex-initial"
            >
              {language === 'ta' ? 'முன்பதிவை உறுதி செய்' : 'Confirm & Place Booking'}
            </button>
            <button
              onClick={() => setVoiceResult(null)}
              className="text-slate-500 hover:text-slate-700 text-xs font-bold px-3 py-2"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* ── Navigation Tabs ── */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveTab('services')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'services' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {language === 'ta' ? 'சேவை அட்டவணை' : 'Available Services'} ({services.length})
        </button>
        <button
          onClick={() => setActiveTab('nearby')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'nearby' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {language === 'ta' ? 'அருகிலுள்ள பணியாளர்கள் (AI)' : 'Nearby Workers (AI Match)'} ({nearbyWorkers.length})
        </button>
        <button
          onClick={() => setActiveTab('bookings')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'bookings' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {language === 'ta' ? 'என் முன்பதிவுகள்' : 'My Bookings & Tracker'} ({bookings.length})
        </button>
        <button
          onClick={() => setActiveTab('favourites')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'favourites' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {language === 'ta' ? 'விருப்பமான பணியாளர்கள்' : 'Favourite Workers'} ({favouriteWorkers.length})
        </button>
        <button
          onClick={() => setActiveTab('recurring')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'recurring' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {language === 'ta' ? 'தொடர் முன்பதிவுகள்' : 'Recurring Schedules'} ({recurringSchedules.length})
        </button>
        <button
          onClick={() => setActiveTab('addresses')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'addresses' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {language === 'ta' ? 'முகவரிகள்' : 'Delivery Addresses'} ({savedAddresses.length})
        </button>
      </div>

      {/* ── TAB 1: Services Directory ── */}
      {activeTab === 'services' && (
        <div className="space-y-6">
          {/* Search Bar with Voice Mic */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={language === 'ta' ? 'சேவைகளைத் தேடுங்கள் (எ.கா. வயரிங், பிளம்பிங்)...' : 'Search services or click mic to speak...'}
                className="w-full pl-10 pr-12 py-2.5 rounded-xl border border-slate-200 bg-white text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={startVoiceSearch}
                title={language === 'ta' ? 'குரல் மூலம் தேட அழுத்தவும்' : 'Click to Speak (Voice Search)'}
                className={`absolute right-2 top-1.5 p-1.5 rounded-lg transition-all ${
                  isListening ? 'bg-rose-600 text-white animate-bounce' : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            </div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="py-2.5 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none"
            >
              <option value="all">{language === 'ta' ? 'அனைத்து பிரிவுகளும்' : 'All Categories'}</option>
              <option value="Driver">Driver (ஓட்டுநர்)</option>
              <option value="Electrician">Electrician</option>
              <option value="Plumber">Plumber</option>
              <option value="Carpenter">Carpenter</option>
              <option value="Appliance Repair">Appliance Repair</option>
              <option value="Painter">Painter</option>
              <option value="Mason">Mason</option>
            </select>
          </div>

          {/* Services Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredServices.map((svc) => (
              <div
                key={svc.id || svc.name_en}
                className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">{svc.icon || '⚡'}</span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                      {svc.category}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">
                      {language === 'ta' && svc.name_ta ? svc.name_ta : svc.name_en}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                      {language === 'ta' && svc.description_ta ? svc.description_ta : svc.description_en || 'Certified, punctual service with upfront transparent billing.'}
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 font-semibold block">{language === 'ta' ? 'ஆரம்ப கட்டணம்' : 'Base Price'}</span>
                    <span className="text-base font-black text-slate-900">₹{svc.base_price}</span>
                  </div>
                  <button
                    onClick={() => handleOpenBooking(svc)}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition-all shadow-sm"
                  >
                    {language === 'ta' ? 'முன்பதிவு செய்' : 'Book Now'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── TAB 2: Nearby Workers ── */}
      {activeTab === 'nearby' && (
        <div className="space-y-4">
          <p className="text-xs text-slate-500 font-medium">
            {language === 'ta'
              ? 'உங்கள் பகுதிக்கு அருகில் கிடைக்கும் தகுதியான கூட்டுறவு பணியாளர்கள் (AI பொருத்தக் குறியீட்டுடன்):'
              : 'Verified guild artisans currently available within your radius, ranked by XGBoost proximity & skill ratings:'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {nearbyWorkers.map((w) => (
              <div key={w.worker_profile_id || w.user_id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-sm">
                      {w.full_name ? w.full_name[0] : 'W'}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h4 className="font-bold text-slate-900 text-xs sm:text-sm">{w.full_name}</h4>
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          ✓ Verified
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">{w.service_categories.join(', ')}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
                    <span className="flex items-center gap-1 text-amber-500">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      {w.average_rating || 5.0}
                    </span>
                    <span>{w.experience_years} yrs exp</span>
                    <span>{w.distance_km || 2.4} km away</span>
                  </div>

                  {/* View Certificate Action */}
                  <button
                    type="button"
                    onClick={() => handleViewWorkerCertificates(w.user_id, w.full_name)}
                    className="w-full py-1.5 px-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-all"
                  >
                    <span>📜</span> View Verified Certificate
                  </button>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-2">
                  <button
                    onClick={() => handleOpenBooking(undefined, w)}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2 rounded-xl transition-all"
                  >
                    {language === 'ta' ? 'அழைக்கவும்' : 'Book Worker'}
                  </button>
                  <button
                    onClick={async () => {
                      await marketplaceService.addFavouriteWorker(w.user_id, 'Added from nearby list');
                      await loadData();
                      setNotice(`${w.full_name} added to your favourites!`);
                      setTimeout(() => setNotice(null), 3000);
                    }}
                    title="Save to Favourites"
                    className="p-2 bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 rounded-xl transition-all"
                  >
                    <Heart className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── TAB 3: My Bookings & Tracker ── */}
      {activeTab === 'bookings' && (
        <div className="space-y-5">
          {/* Status Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500 mr-1">Filter:</span>
              {[
                { id: 'all', label: language === 'ta' ? 'அனைத்தும்' : 'All Bookings' },
                { id: 'pending', label: language === 'ta' ? 'நிலுவையில்' : 'Pending' },
                { id: 'accepted', label: language === 'ta' ? 'ஏற்றுக்கொள்ளப்பட்டது' : 'Accepted' },
                { id: 'in_progress', label: language === 'ta' ? 'செயலில் உள்ளது' : 'In Progress' },
                { id: 'completed', label: language === 'ta' ? 'முடிவடைந்தது' : 'Completed' },
                { id: 'cancelled', label: language === 'ta' ? 'ரத்து செய்யப்பட்டது' : 'Cancelled' },
                { id: 'rejected', label: language === 'ta' ? 'நிராகரிக்கப்பட்டது' : 'Rejected' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => {
                    setBookingStatusFilter(f.id);
                    loadData(f.id);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    bookingStatusFilter === f.id
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => loadData()}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {bookings.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
              <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-600 font-semibold text-sm">No bookings found for the selected status.</p>
              <button
                onClick={() => {
                  setBookingStatusFilter('all');
                  loadData('all');
                }}
                className="mt-3 text-xs text-blue-600 underline font-bold"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {bookings.map((b) => {
                const isRejected = b.status === 'rejected';
                const isCancelled = b.status === 'cancelled';
                const isCompleted = b.status === 'completed';
                const isAccepted = b.status === 'accepted';
                const isEnRoute = b.status === 'en_route';
                const isArrived = b.status === 'arrived';
                const isInProgress = b.status === 'in_progress';
                const isRescheduled = b.status === 'rescheduled';

                return (
                  <div
                    key={b.id}
                    className={`bg-white rounded-2xl p-5 border shadow-sm transition-all space-y-4 ${
                      isCompleted
                        ? 'border-emerald-200 bg-emerald-50/10'
                        : isRejected
                        ? 'border-rose-200 bg-rose-50/20'
                        : isCancelled
                        ? 'border-slate-200 bg-slate-50/40'
                        : 'border-blue-200 hover:border-blue-300'
                    }`}
                  >
                    {/* Header Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-slate-900 text-base">{b.service_category}</span>
                        {b.is_emergency && (
                          <span className="bg-rose-100 text-rose-700 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                            🚨 Emergency 24/7
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                            isCompleted
                              ? 'bg-emerald-100 text-emerald-800'
                              : isRejected
                              ? 'bg-rose-100 text-rose-800'
                              : isCancelled
                              ? 'bg-slate-100 text-slate-700'
                              : isRescheduled
                              ? 'bg-orange-100 text-orange-800'
                              : isInProgress
                              ? 'bg-purple-100 text-purple-800 animate-pulse'
                              : isArrived
                              ? 'bg-indigo-100 text-indigo-800 animate-pulse'
                              : isEnRoute
                              ? 'bg-amber-100 text-amber-800 animate-pulse'
                              : isAccepted
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          {b.status === 'en_route' ? '🚗 Worker On The Way' : b.status === 'arrived' ? '📍 Worker Arrived' : b.status === 'rescheduled' ? '📅 Rescheduled' : b.status}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-slate-400">
                          #{b.id.slice(0, 8)}
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 font-semibold block">Total Service Amount</span>
                        <span className="text-base font-black text-slate-900">₹{b.total_amount || 450}</span>
                        <span className={`text-[10px] font-bold block ${b.payment_status === 'paid' ? 'text-emerald-600' : 'text-amber-600'}`}>
                          ● {b.payment_status === 'paid' ? 'Payment Settled' : 'Payment Pending'}
                        </span>
                      </div>
                    </div>

                    {/* Middle Details Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      {/* Left: Worker & Address Details */}
                      <div className="space-y-2">
                        <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Assigned Worker</span>
                          <div className="flex items-center gap-3">
                            {b.worker_photo_url ? (
                              <img
                                src={b.worker_photo_url}
                                alt={b.worker_name || 'Worker'}
                                className="w-10 h-10 rounded-full object-cover border border-slate-200 shadow-sm shrink-0"
                                onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-800 font-extrabold flex items-center justify-center shrink-0 text-xs">
                                {b.worker_name ? b.worker_name[0] : 'W'}
                              </div>
                            )}
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-slate-900 text-sm">
                                  {b.worker_name || `Assigning verified ${b.service_category} worker...`}
                                </span>
                              </div>
                              <p className="text-[11px] text-blue-700 font-semibold">
                                {b.worker_profession || b.service_category}
                              </p>
                            </div>
                          </div>
                          {b.worker_id && (
                            <p className="text-[10px] text-slate-500 font-mono">
                              Worker ID: <strong className="text-slate-700">{b.worker_id}</strong>
                            </p>
                          )}
                          {b.worker_phone && (
                            <p className="text-[11px] text-slate-600">
                              Phone: <strong className="text-slate-800">{b.worker_phone}</strong>
                            </p>
                          )}
                        </div>

                        <div className="flex items-start gap-2 text-slate-600 pt-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span>{b.address}</span>
                        </div>
                        {b.description && (
                          <div className="text-slate-500 text-[11px] bg-white p-2 rounded-lg border border-slate-100">
                            <strong>Note:</strong> {b.description}
                          </div>
                        )}
                      </div>

                      {/* Right: Automatic IST Timestamps */}
                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-1.5 text-[11px]">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                          Automatic IST Timestamps
                        </span>
                        <div className="flex justify-between text-slate-600">
                          <span>Booking Created:</span>
                          <strong className="text-slate-800">{marketplaceService.formatToIST(b.created_at)}</strong>
                        </div>
                        {b.scheduled_at && (
                          <div className="flex justify-between text-slate-600">
                            <span>Scheduled Service Time:</span>
                            <strong className="text-blue-700">{marketplaceService.formatToIST(b.scheduled_at)}</strong>
                          </div>
                        )}
                        {b.accepted_at && (
                          <div className="flex justify-between text-slate-600">
                            <span>Worker Accepted:</span>
                            <strong className="text-emerald-700">{marketplaceService.formatToIST(b.accepted_at)}</strong>
                          </div>
                        )}
                        {b.started_at && (
                          <div className="flex justify-between text-slate-600">
                            <span>Service Started:</span>
                            <strong className="text-purple-700">{marketplaceService.formatToIST(b.started_at)}</strong>
                          </div>
                        )}
                        {b.completed_at && (
                          <div className="flex justify-between text-slate-600">
                            <span>Service Completed:</span>
                            <strong className="text-emerald-700">{marketplaceService.formatToIST(b.completed_at)}</strong>
                          </div>
                        )}
                        {b.rejected_at && (
                          <div className="flex justify-between text-rose-600">
                            <span>Worker Rejected:</span>
                            <strong>{marketplaceService.formatToIST(b.rejected_at)}</strong>
                          </div>
                        )}
                        {b.cancelled_at && (
                          <div className="flex justify-between text-slate-500">
                            <span>Cancelled At:</span>
                            <strong>{marketplaceService.formatToIST(b.cancelled_at)}</strong>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Explanations if rejected or cancelled */}
                    {isRejected && b.rejection_reason && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                        <strong>Rejection Reason:</strong> {b.rejection_reason} —{' '}
                        <button
                          onClick={() => handleOpenBooking(undefined, undefined, false, b.address)}
                          className="font-bold underline text-rose-700 hover:text-rose-900 ml-1"
                        >
                          Select another available worker →
                        </button>
                      </div>
                    )}

                    {isCancelled && b.cancellation_reason && (
                      <div className="p-3 rounded-xl bg-slate-100 text-xs text-slate-700">
                        <strong>Cancellation Details:</strong> {b.cancellation_reason}
                      </div>
                    )}

                    {/* Action Buttons Footer */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                      <button
                        onClick={() => handleViewBookingDetails(b)}
                        className="text-xs font-bold text-blue-600 hover:text-blue-800 bg-blue-50 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all"
                      >
                        <FileText className="w-3.5 h-3.5" /> View Details & Audit Timeline
                      </button>

                      <div className="flex items-center gap-2">
                        {/* Live Tracking Button for Active Jobs */}
                        {(isAccepted || isInProgress) && b.worker_id && (
                          <button
                            onClick={() => handleTrackLiveLocation(b.worker_id!, b.worker_name || 'Assigned Worker')}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm transition-all"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            Live Track ETA
                          </button>
                        )}

                        {/* Stripe Payment Button for Pending Payment */}
                        {b.payment_status !== 'paid' && (
                          <button
                            onClick={() => openStripePaymentModal(b)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm transition-all"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Pay ₹{b.final_price || b.total_amount || 500} (Stripe)
                          </button>
                        )}

                        {isCompleted && (
                          <>
                            <a
                              href={`${getApiBaseUrl()}/payments/invoices/${b.id}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 px-3.5 py-2 rounded-xl border border-slate-200 transition-all"
                            >
                              Invoice / Receipt
                            </a>
                            <button
                              onClick={() => {
                                setReviewBookingId(b.id);
                                setShowReviewModal(true);
                              }}
                              className="bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-all"
                            >
                              Rate Service
                            </button>
                          </>
                        )}

                        {(b.status === 'pending' || b.status === 'requested') && (
                          <button
                            onClick={() => handleCancelBooking(b.id)}
                            className="text-xs font-semibold text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 px-3.5 py-2 rounded-xl transition-all"
                          >
                            Cancel Booking
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 4: Favourite Workers ── */}
      {activeTab === 'favourites' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Your Trusted Cooperative Technicians</h3>
            <span className="text-xs text-slate-500">{favouriteWorkers.length} saved</span>
          </div>

          {favouriteWorkers.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center border border-slate-200">
              <Heart className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-slate-600 font-semibold text-xs">You haven't saved any favourite workers yet.</p>
              <button onClick={() => setActiveTab('nearby')} className="mt-3 text-xs text-blue-600 font-bold">
                Find Nearby Workers
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {favouriteWorkers.map((f) => (
                <div key={f.worker_id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{f.full_name}</h4>
                      <p className="text-xs text-slate-500">{f.service_categories.join(', ')}</p>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      f.is_available ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {f.is_available ? 'Online' : 'Offline'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100 italic">
                    "{f.notes || 'Reliable service provider'}"
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-xs font-semibold text-amber-500 flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-current" /> {f.rating}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenBooking(undefined, { worker_profile_id: f.worker_id, user_id: f.worker_id, full_name: f.full_name, phone_number: f.phone_number, service_categories: f.service_categories, experience_years: 5, average_rating: f.rating, total_jobs_completed: f.jobs_completed, distance_km: 1.5, matching_score: 0.95, is_available: f.is_available })}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-sm"
                      >
                        Quick Rebook
                      </button>
                      <button
                        onClick={async () => {
                          await marketplaceService.removeFavouriteWorker(f.worker_id);
                          await loadData();
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-600"
                        title="Remove"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 5: Recurring Service Schedules ── */}
      {activeTab === 'recurring' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Automated Recurring Bookings</h3>
              <p className="text-xs text-slate-500">Scheduled home maintenance without manual booking hassle</p>
            </div>
            <button
              onClick={() => setShowRecurringModal(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" /> Set Up Recurring
            </button>
          </div>

          {recurringSchedules.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center border border-slate-200">
              <RefreshCw className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-slate-600 font-semibold text-xs">No active recurring schedules configured.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recurringSchedules.map((s) => (
                <div key={s.id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">{s.service_category}</span>
                      <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                        {s.frequency}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        s.is_paused ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {s.is_paused ? 'Paused' : 'Active'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{s.address}</p>
                    <p className="text-[11px] text-slate-400">
                      Slot: <b>{s.preferred_time_slot}</b> {s.day_of_week ? `every ${s.day_of_week}` : ''} | Started: {s.start_date}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleRecurringPause(s.id, s.is_paused)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                    >
                      {s.is_paused ? <Play className="w-3.5 h-3.5 text-emerald-600" /> : <Pause className="w-3.5 h-3.5 text-amber-600" />}
                      {s.is_paused ? 'Resume' : 'Pause'}
                    </button>
                    <button
                      onClick={() => handleCancelRecurring(s.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                      title="Cancel Schedule"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 6: Multiple Addresses ── */}
      {activeTab === 'addresses' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Saved Family & Delivery Addresses</h3>
              <p className="text-xs text-slate-500">Quickly select addresses for your home, office, or parents</p>
            </div>
            <button
              onClick={() => setShowAddressModal(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" /> Add Address
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedAddresses.map((a) => (
              <div key={a.id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs uppercase px-2 py-0.5 rounded-md bg-slate-100">
                      {a.label}
                    </span>
                    {a.is_default && (
                      <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                        Default
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-slate-800 text-xs pt-1">{a.recipient_name} ({a.phone_number})</h4>
                  <p className="text-xs text-slate-600">{a.address_line}</p>
                  {a.landmark && <p className="text-[11px] text-slate-400">Near: {a.landmark}</p>}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  {!a.is_default ? (
                    <button
                      onClick={() => handleSetDefaultAddress(a.id)}
                      className="text-xs text-blue-600 hover:text-blue-800 font-bold"
                    >
                      Set as Default
                    </button>
                  ) : <span className="text-[11px] text-slate-400 font-semibold">Active Default</span>}
                  <button
                    onClick={() => handleDeleteAddress(a.id)}
                    className="p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── MODAL 1: Standard Service Booking with Worker Selection ── */}
      {showBookingModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-100 flex flex-col max-h-[92vh] overflow-hidden animate-fadeIn">
            {/* Modal Header: Title, Back button, and Close (X) button */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0 bg-white">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowBookingModal(false)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl transition-all"
                  title="Go Back"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{language === 'ta' ? 'பின்செல்' : 'Back'}</span>
                </button>
                <div>
                  <h3 className="font-black text-slate-900 text-sm sm:text-base leading-tight">
                    {isEmergency
                      ? (language === 'ta' ? '🚨 அவசர சேவை கோரிக்கை' : '🚨 24/7 Priority Emergency Booking')
                      : (language === 'ta' ? 'சேவை முன்பதிவு & பணியாளர் தேர்வு' : 'Schedule Service & Select Worker')}
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate max-w-xs sm:max-w-md">
                    {selectedService ? selectedService.name_en : selectedWorker?.service_categories?.join(', ') || 'General Artisan'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBookingModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body: Scrollable Form Content */}
            <form id="service-booking-form" onSubmit={handleCreateBooking} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {/* Step 1: Worker Selection Card List */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                    {language === 'ta' ? '1. பணியாளரைத் தேர்ந்தெடுக்கவும் (Verified Artisans)' : '1. Select Verified Worker (Assigned by Database ID)'}
                  </label>
                  {selectedWorker && (
                    <span className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">
                      ✓ {selectedWorker.full_name} selected
                    </span>
                  )}
                </div>

                {loadingServiceWorkers ? (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500 font-semibold">
                    <RefreshCw className="w-4 h-4 animate-spin inline mr-1 text-blue-600" /> Finding verified guild workers...
                  </div>
                ) : serviceWorkersList.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {serviceWorkersList.map((w) => {
                      const isChosen = (selectedWorker?.user_id || selectedWorker?.worker_id) === (w.user_id || w.worker_id);
                      return (
                        <div
                          key={w.user_id || w.worker_id}
                          onClick={() => setSelectedWorker(w)}
                          className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                            isChosen
                              ? 'border-blue-600 bg-blue-50/50 shadow-sm ring-2 ring-blue-500/20'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-800 font-extrabold flex items-center justify-center shrink-0">
                              {w.full_name ? w.full_name[0] : 'W'}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="font-extrabold text-slate-900 text-xs sm:text-sm">{w.full_name}</h4>
                                <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                                  ID: #{(w.user_id || w.worker_id || '').slice(0, 8)}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500">
                                {w.service_categories?.join(', ')} • {w.experience_years} yrs exp • {w.service_area || 'Coimbatore'}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-xs font-bold text-amber-500 flex items-center justify-end gap-1">
                              <Star className="w-3 h-3 fill-current" /> {w.average_rating || 4.9}
                            </span>
                            <span className="text-[10px] font-bold text-emerald-600 block mt-0.5">
                              ● Available
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>No eligible worker is currently available for this service. Please try another time.</span>
                  </div>
                )}
              </div>

              {/* Step 2: Date & Requested Time Slot */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    {language === 'ta' ? '2. சேவை தேதி' : '2. Service Date'}
                  </label>
                  <input
                    type="date"
                    value={serviceDate}
                    onChange={(e) => setServiceDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    {language === 'ta' ? '3. விரும்பிய நேரம்' : '3. Requested Service Time'}
                  </label>
                  <select
                    value={serviceTime}
                    onChange={(e) => setServiceTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="08:00 AM">08:00 AM (Early Morning)</option>
                    <option value="10:00 AM">10:00 AM (Morning Slot)</option>
                    <option value="12:00 PM">12:00 PM (Noon)</option>
                    <option value="02:00 PM">02:00 PM (Afternoon)</option>
                    <option value="04:00 PM">04:00 PM (Evening)</option>
                    <option value="06:30 PM">06:30 PM (Late Evening)</option>
                  </select>
                </div>
              </div>

              {/* Step 3: Service Address */}
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  {language === 'ta' ? '4. சேவை முகவரி' : '4. Service Location / Address'}
                </label>
                {savedAddresses.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {savedAddresses.map((addr) => (
                      <button
                        type="button"
                        key={addr.id}
                        onClick={() => setBookingAddress(addr.address_line)}
                        className={`text-[11px] px-2.5 py-1 rounded-lg border transition-all ${
                          bookingAddress === addr.address_line ? 'bg-blue-600 text-white border-blue-600 font-bold' : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {addr.label}
                      </button>
                    ))}
                  </div>
                )}
                <input
                  type="text"
                  value={bookingAddress}
                  onChange={(e) => setBookingAddress(e.target.value)}
                  placeholder="Enter full address, street, landmark, city..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              {/* Step 4: Notes / Issue Details */}
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  {language === 'ta' ? '5. பணி விபரம் / குறிப்புகள்' : '5. Service Description / Work Notes'}
                </label>
                <textarea
                  rows={2}
                  value={bookingDesc}
                  onChange={(e) => setBookingDesc(e.target.value)}
                  placeholder="Describe the job requirements or specific directions..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              {/* Pricing & Worker Confirmation Notice */}
              <div className="bg-blue-50 p-3.5 rounded-2xl border border-blue-100 flex items-center justify-between text-xs font-semibold text-blue-900">
                <div>
                  <span className="block text-[10px] text-blue-700 uppercase font-bold">Standard Cooperative Rate:</span>
                  <span className="text-base font-black text-slate-900">
                    ₹{isEmergency ? 800 : (selectedService?.base_price || 450)}
                  </span>
                </div>
                {selectedWorker && (
                  <div className="text-right text-[11px] text-blue-800">
                    <span>Will be assigned to:</span>
                    <strong className="block text-slate-900">{selectedWorker.full_name}</strong>
                  </div>
                )}
              </div>
            </form>

            {/* Modal Sticky Footer: Back Option & Complete Booking Controls (Always Visible) */}
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 shrink-0 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowBookingModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 bg-white transition-all flex items-center gap-1.5 shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{language === 'ta' ? 'பின்செல்' : 'Back'}</span>
              </button>

              <button
                type="submit"
                form="service-booking-form"
                disabled={bookingSubmitting || (!selectedWorker && serviceWorkersList.length === 0)}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-extrabold py-3 px-4 rounded-xl text-xs sm:text-sm transition-all shadow-md shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {bookingSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                    <span>Assigning & Notifying Worker...</span>
                  </>
                ) : selectedWorker ? (
                  <span>Book Now with {selectedWorker.full_name} →</span>
                ) : serviceWorkersList.length > 0 ? (
                  <span>Confirm & Auto-Dispatch Eligible Worker →</span>
                ) : (
                  <span>No Eligible Worker Available</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: Booking History Details & Audit Timeline ── */}
      {selectedHistoryBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl border border-slate-100 space-y-5 animate-scaleUp my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-extrabold text-slate-900 text-base">
                  Booking #{selectedHistoryBooking.id.slice(0, 8)} Details
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedHistoryBooking.service_category} • {selectedHistoryBooking.status.toUpperCase()}
                </p>
              </div>
              <button
                onClick={() => setSelectedHistoryBooking(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Complete Data Breakdown */}
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Customer ID</span>
                  <span className="font-mono text-slate-700 text-[11px]">{selectedHistoryBooking.customer_id}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Assigned Worker ID</span>
                  <span className="font-mono text-slate-700 text-[11px]">
                    {selectedHistoryBooking.worker_id || 'Pending assignment'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Customer Name</span>
                  <span className="font-bold text-slate-800">{selectedHistoryBooking.customer_name || user?.full_name}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Worker Name</span>
                  <span className="font-bold text-slate-800">{selectedHistoryBooking.worker_name || 'Unassigned'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Total Amount</span>
                  <span className="font-black text-slate-900 text-sm">₹{selectedHistoryBooking.total_amount || 450}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Payment Status</span>
                  <span className="font-bold text-emerald-600">{selectedHistoryBooking.payment_status}</span>
                </div>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1">Service Address</span>
                <p className="text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  {selectedHistoryBooking.address}
                </p>
              </div>

              {selectedHistoryBooking.description && (
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1">Service Description</span>
                  <p className="text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    {selectedHistoryBooking.description}
                  </p>
                </div>
              )}

              {/* Status Change History Timeline */}
              <div>
                <span className="text-[11px] font-bold text-slate-800 block mb-2">
                  Status Change History & Server Timestamps (IST):
                </span>
                <div className="space-y-2 border-l-2 border-blue-500 pl-4 ml-2">
                  <div className="relative">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600 absolute -left-[21px] top-1"></span>
                    <p className="font-bold text-slate-800">Booking Created</p>
                    <span className="text-[11px] text-slate-500">
                      {marketplaceService.formatToIST(selectedHistoryBooking.created_at)}
                    </span>
                  </div>

                  {selectedHistoryBooking.scheduled_at && (
                    <div className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 absolute -left-[21px] top-1"></span>
                      <p className="font-bold text-slate-800">Scheduled Service Date & Time</p>
                      <span className="text-[11px] text-slate-500">
                        {marketplaceService.formatToIST(selectedHistoryBooking.scheduled_at)}
                      </span>
                    </div>
                  )}

                  {selectedHistoryBooking.worker_notified_at && (
                    <div className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 absolute -left-[21px] top-1"></span>
                      <p className="font-bold text-slate-800">Worker Dispatched & Notified</p>
                      <span className="text-[11px] text-slate-500">
                        {marketplaceService.formatToIST(selectedHistoryBooking.worker_notified_at)}
                      </span>
                    </div>
                  )}

                  {selectedHistoryBooking.accepted_at && (
                    <div className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 absolute -left-[21px] top-1"></span>
                      <p className="font-bold text-slate-800">Worker Accepted Request</p>
                      <span className="text-[11px] text-slate-500">
                        {marketplaceService.formatToIST(selectedHistoryBooking.accepted_at)}
                      </span>
                    </div>
                  )}

                  {selectedHistoryBooking.started_at && (
                    <div className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-purple-500 absolute -left-[21px] top-1"></span>
                      <p className="font-bold text-slate-800">Service Started On-Site</p>
                      <span className="text-[11px] text-slate-500">
                        {marketplaceService.formatToIST(selectedHistoryBooking.started_at)}
                      </span>
                    </div>
                  )}

                  {selectedHistoryBooking.completed_at && (
                    <div className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 absolute -left-[21px] top-1"></span>
                      <p className="font-bold text-slate-800">Service Completed & Settled</p>
                      <span className="text-[11px] text-slate-500">
                        {marketplaceService.formatToIST(selectedHistoryBooking.completed_at)}
                      </span>
                    </div>
                  )}

                  {selectedHistoryBooking.rejected_at && (
                    <div className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-600 absolute -left-[21px] top-1"></span>
                      <p className="font-bold text-rose-700">Request Declined by Worker</p>
                      <span className="text-[11px] text-slate-500">
                        {marketplaceService.formatToIST(selectedHistoryBooking.rejected_at)}
                      </span>
                      {selectedHistoryBooking.rejection_reason && (
                        <p className="text-[11px] text-rose-600 mt-0.5">
                          Reason: {selectedHistoryBooking.rejection_reason}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setSelectedHistoryBooking(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 2: Smart Assistant Chatbot Widget ── */}
      {showAssistant && (
        <div className="fixed bottom-6 right-6 z-50 w-96 max-w-[calc(100vw-2rem)] bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col h-[520px] animate-fadeIn">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-700 to-indigo-700 p-4 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div>
                <h4 className="font-bold text-xs">Sakthi Seva Smart Assistant</h4>
                <p className="text-[10px] text-blue-200">24/7 Bilingual Cooperative AI</p>
              </div>
            </div>
            <button onClick={() => setShowAssistant(false)} className="text-white/80 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 text-xs">
            {chatMessages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
                <div className={`p-3 rounded-2xl max-w-[85%] ${
                  m.sender === 'user'
                    ? 'bg-blue-600 text-white rounded-br-none'
                    : 'bg-slate-100 text-slate-800 rounded-bl-none'
                }`}>
                  {m.text}
                </div>
                {m.action === 'open_helpline_ticket' && (
                  <button
                    onClick={() => {
                      alert('Redirecting to 24/7 Priority Support Ticket triage...');
                      setShowAssistant(false);
                    }}
                    className="mt-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] px-3 py-1.5 rounded-xl shadow-md"
                  >
                    🚨 Open Priority Helpline Ticket Now
                  </button>
                )}
              </div>
            ))}
            {chatLoading && (
              <div className="text-slate-400 text-[11px] italic">Assistant is typing...</div>
            )}
          </div>

          {/* Quick suggestions */}
          <div className="p-2 border-t border-slate-100 bg-slate-50 flex gap-1.5 overflow-x-auto scrollbar-none">
            <button
              onClick={() => handleSendChatMessage('What are the prices?')}
              className="text-[10px] bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-600 whitespace-nowrap hover:bg-blue-50"
            >
              💵 Base Prices
            </button>
            <button
              onClick={() => handleSendChatMessage('How does the cooperative work?')}
              className="text-[10px] bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-600 whitespace-nowrap hover:bg-blue-50"
            >
              🏛️ Cooperative Model
            </button>
            <button
              onClick={() => handleSendChatMessage('I have an emergency leak')}
              className="text-[10px] bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-600 whitespace-nowrap hover:bg-blue-50"
            >
              🚨 Emergency Help
            </button>
          </div>

          {/* Chat Input */}
          <div className="p-3 border-t border-slate-100 flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendChatMessage()}
              placeholder={language === 'ta' ? 'கேள்வியை உள்ளிடவும்...' : 'Type your question...'}
              className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button
              onClick={() => handleSendChatMessage()}
              className="bg-blue-600 hover:bg-blue-700 text-white p-2 rounded-xl text-xs font-bold"
            >
              Send
            </button>
          </div>
        </div>
      )}

      {/* ── MODAL 3: Live Location Tracking Modal ── */}
      {showTrackingModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Navigation className="w-5 h-5 text-indigo-600 animate-pulse" />
                <h3 className="font-bold text-slate-900 text-sm">Live Location Tracking</h3>
              </div>
              <button onClick={() => setShowTrackingModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="bg-indigo-50 border border-indigo-200 p-4 rounded-2xl text-center space-y-1">
                <span className="text-[10px] text-indigo-600 font-bold uppercase tracking-wider block">Estimated Doorstep Arrival</span>
                <span className="text-3xl font-black text-indigo-900">
                  {liveLocationData?.estimated_arrival_minutes || 12} MINS
                </span>
                <p className="text-xs text-indigo-700 font-medium">Worker: <b>{trackingWorkerName}</b> is in transit</p>
              </div>

              {/* Simulated Map View */}
              <div className="h-44 bg-slate-100 rounded-2xl border border-slate-200 flex flex-col items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-50 to-indigo-50 opacity-80" />
                <div className="relative z-10 text-center space-y-1">
                  <MapPin className="w-8 h-8 text-rose-600 mx-auto animate-bounce" />
                  <span className="text-xs font-bold text-slate-800 block">GPS Active: ({liveLocationData?.latitude || 11.0195}, {liveLocationData?.longitude || 76.9635})</span>
                  <span className="text-[11px] text-slate-500 font-medium">Heading towards Coimbatore City Hub</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowTrackingModal(false)}
              className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-xs"
            >
              Close Tracker
            </button>
          </div>
        </div>
      )}

      {/* ── MODAL 4: Add New Address ── */}
      {showAddressModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Add New Delivery Address</h3>
              <button onClick={() => setShowAddressModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddAddress} className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Address Label</label>
                <div className="flex gap-2">
                  {['Home', 'Office', 'Parents', 'Other'].map((l) => (
                    <button
                      type="button"
                      key={l}
                      onClick={() => setNewAddrLabel(l)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                        newAddrLabel === l ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Recipient Name</label>
                <input
                  type="text"
                  value={newAddrName}
                  onChange={(e) => setNewAddrName(e.target.value)}
                  placeholder="e.g. Ramesh Kumar"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Full Address Line</label>
                <textarea
                  rows={2}
                  value={newAddrLine}
                  onChange={(e) => setNewAddrLine(e.target.value)}
                  placeholder="Door number, street name, locality..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Landmark</label>
                <input
                  type="text"
                  value={newAddrLandmark}
                  onChange={(e) => setNewAddrLandmark(e.target.value)}
                  placeholder="Near Crosscut Signal..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-xs shadow-md"
              >
                Save Delivery Address
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL 5: Create Recurring Schedule ── */}
      {showRecurringModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Create Automated Recurring Schedule</h3>
              <button onClick={() => setShowRecurringModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRecurring} className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Service Trade</label>
                <select
                  value={recCategory}
                  onChange={(e) => setRecCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-semibold"
                >
                  <option value="Electrician">Electrician (Periodic Wiring Check)</option>
                  <option value="Plumber">Plumber (Water & Leak Inspection)</option>
                  <option value="Carpenter">Carpenter (Furniture Maintenance)</option>
                  <option value="Appliance Repair">Appliance Repair (Filter/AC Cleaning)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">Frequency</label>
                  <select
                    value={recFrequency}
                    onChange={(e) => setRecFrequency(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-semibold"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="bi_weekly">Bi-Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">Preferred Time</label>
                  <input
                    type="text"
                    value={recTimeSlot}
                    onChange={(e) => setRecTimeSlot(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Day of Week</label>
                <select
                  value={recDayOfWeek}
                  onChange={(e) => setRecDayOfWeek(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-semibold"
                >
                  {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Service Address</label>
                <input
                  type="text"
                  value={recAddress}
                  onChange={(e) => setRecAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-xs shadow-md"
              >
                Establish Recurring Schedule
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Customer-Facing Worker Certificate Inspection Modal (Read-Only) */}
      {selectedWorkerCertData && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-100 text-emerald-800 rounded-2xl text-xl font-bold">
                  📜
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-extrabold text-base text-slate-900">
                      {selectedWorkerCertData.worker_name}
                    </h3>
                    {selectedWorkerCertData.has_verified_badge && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        ✓ Verified
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {selectedWorkerCertData.profession || 'Cooperative Service Artisan'} • Approved Trade Credentials
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWorkerCertData(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg p-1"
              >
                ✕
              </button>
            </div>

            {selectedWorkerCertData.certificates && selectedWorkerCertData.certificates.length > 0 ? (
              <div className="space-y-3">
                {selectedWorkerCertData.certificates.map((cert: any) => (
                  <div
                    key={cert.id}
                    className="p-4 bg-slate-50/70 border border-slate-200/80 rounded-2xl space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-extrabold text-sm text-slate-900">{cert.certificate_name}</h4>
                        <span className="text-xs font-bold text-emerald-700 block">
                          Trade: {cert.skill_name}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        ✓ Verified
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                      <div>
                        <span className="text-slate-400 block text-[10px]">Certificate ID</span>
                        <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-800 font-bold">
                          {cert.certificate_id}
                        </code>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Issuing Organization</span>
                        <span className="font-semibold text-slate-800">{cert.issuing_organization}</span>
                      </div>
                      {cert.verification_date && (
                        <div>
                          <span className="text-slate-400 block text-[10px]">Verification Date</span>
                          <span className="font-semibold text-emerald-700">
                            {new Date(cert.verification_date).toLocaleDateString()}
                          </span>
                        </div>
                      )}
                      <div>
                        <span className="text-slate-400 block text-[10px]">Verification Status</span>
                        <span className="font-bold text-emerald-600">Approved by Admin</span>
                      </div>
                    </div>

                    {cert.document_url && (
                      <div className="pt-2 border-t border-slate-200/60 flex justify-end">
                        <a
                          href={cert.document_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-bold text-blue-600 hover:text-blue-700 underline flex items-center gap-1"
                        >
                          📄 View Official Certificate Document
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-2">
                <p className="text-xs text-slate-600 font-semibold">
                  Worker KYC is approved and active in the cooperative registry.
                </p>
                <p className="text-[11px] text-slate-400">
                  Detailed certificate records are currently being digitalized by the administration.
                </p>
              </div>
            )}

            <div className="p-3 bg-emerald-50/60 border border-emerald-200/60 rounded-xl text-[11px] text-emerald-800 flex items-center gap-2">
              <span className="text-base">🛡️</span>
              <span>
                <strong>Read-Only Verification:</strong> Credentials are verified by the Sakthi Seva Labour Cooperative Federation. Customers cannot modify verification status.
              </span>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedWorkerCertData(null)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Stripe Card Payment Modal ── */}
      {stripeModalBooking && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white px-6 py-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center border border-white/20">
                  <CreditCard className="w-5 h-5 text-indigo-400" />
                </div>
                <div>
                  <h3 className="font-bold text-sm tracking-wide">Stripe Secure Checkout</h3>
                  <p className="text-[11px] text-slate-300">Sakthi Seva Cooperative Payment Gateway</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setStripeModalBooking(null);
                  setStripeSuccess(null);
                  setStripeError(null);
                }}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {stripeSuccess ? (
                /* Success State */
                <div className="text-center py-6 space-y-4">
                  <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                    <CheckCircle2 className="w-10 h-10" />
                  </div>
                  <div>
                    <h4 className="text-lg font-bold text-slate-900">Payment Successful!</h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Your payment of ₹{stripeSuccess.amount} via Stripe card was captured.
                    </p>
                  </div>

                  <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 text-left space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Receipt No:</span>
                      <span className="font-mono font-bold text-slate-800">{stripeSuccess.receipt_number}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Invoice No:</span>
                      <span className="font-mono font-bold text-slate-800">{stripeSuccess.invoice_number}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Payment ID:</span>
                      <span className="font-mono text-slate-700">{stripeSuccess.payment_intent_id || stripeSuccess.payment_id}</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-slate-200">
                      <span className="text-slate-500">Worker Payout:</span>
                      <span className="font-bold text-emerald-600">₹{stripeSuccess.worker_payout}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setStripeModalBooking(null);
                      setStripeSuccess(null);
                    }}
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 rounded-xl text-xs shadow-md transition-all"
                  >
                    Done
                  </button>
                </div>
              ) : (
                /* Payment Form */
                <>
                  {/* Service & Amount Summary */}
                  <div className="p-4 bg-indigo-50/60 border border-indigo-100 rounded-2xl space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Service:</span>
                      <span className="font-bold text-slate-800">{stripeModalBooking.service_category || 'Cooperative Gig Service'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Worker:</span>
                      <span className="font-semibold text-slate-700">{stripeModalBooking.worker_name || 'Assigned Professional'}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-indigo-100 text-sm font-bold">
                      <span className="text-slate-800">Total Payable:</span>
                      <span className="text-emerald-700">₹{stripeModalBooking.final_price || stripeModalBooking.total_amount || 500}</span>
                    </div>
                  </div>

                  {stripeError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{stripeError}</span>
                    </div>
                  )}

                  {/* Card Details Form */}
                  <div className="space-y-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                        Cardholder Name
                      </label>
                      <input
                        type="text"
                        value={cardName}
                        onChange={(e) => setCardName(e.target.value)}
                        placeholder="Name on Card"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                          Card Number
                        </label>
                        <span className="text-[10px] text-indigo-600 font-semibold flex items-center gap-1">
                          Visa · Mastercard · RuPay
                        </span>
                      </div>
                      <div className="relative">
                        <input
                          type="text"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          placeholder="4242 4242 4242 4242"
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <CreditCard className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                          Expiry
                        </label>
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="MM/YY"
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                          CVC / CVV
                        </label>
                        <input
                          type="password"
                          value={cardCvc}
                          onChange={(e) => setCardCvc(e.target.value)}
                          placeholder="123"
                          maxLength={4}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Security Badge */}
                  <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500 pt-1">
                    <Lock className="w-3.5 h-3.5 text-emerald-600" />
                    <span>256-Bit SSL Encrypted · PCI-DSS Level 1 Powered by Stripe</span>
                  </div>

                  {/* Pay Button */}
                  <button
                    type="button"
                    disabled={stripeLoading}
                    onClick={handleConfirmStripePayment}
                    className="w-full bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 disabled:opacity-50 text-white font-bold py-3.5 rounded-xl text-xs shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 transition-all"
                  >
                    {stripeLoading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Processing with Stripe...</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>Pay ₹{stripeModalBooking.final_price || stripeModalBooking.total_amount || 500} via Stripe</span>
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Smart Assistant Launcher Button */}
      {!showAssistant && (
        <button
          onClick={() => setShowAssistant(true)}
          className="fixed bottom-6 right-6 z-40 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold px-4 py-3 rounded-full shadow-2xl flex items-center gap-2 text-xs border border-white/20 transition-all hover:scale-105"
        >
          <Sparkles className="w-4 h-4 text-amber-300 animate-spin" style={{ animationDuration: '6s' }} />
          <span>{language === 'ta' ? 'ஸ்மார்ட் உதவியாளர்' : 'Sakthi Assistant'}</span>
        </button>
      )}
    </div>
  );
};

export default CustomerDashboard;
