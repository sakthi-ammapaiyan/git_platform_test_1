import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, Zap, Droplet, Paintbrush, Sparkles, Wind, Hammer, ShieldCheck, Clock, Star, ArrowRight, ShieldAlert, MapPin, DollarSign, RotateCcw, MessageSquare, PhoneCall, CheckCircle2, UserCheck, Award, Lock, HelpCircle } from 'lucide-react';
import api from '../services/api';

export default function LandingPage() {
  const [activeTab, setActiveTab] = useState('features'); // 'features', 'safety', 'support'
  const [activeColorTheme, setActiveColorTheme] = useState('blue'); // 'blue', 'green', 'purple', 'orange', 'pink'
  const [selectedCardId, setSelectedCardId] = useState('f1');
  const [services, setServices] = useState([
    { id: 's1', name: 'Electrician', icon: Zap, price: 400, desc: 'Wiring, switchboards & repairs', tone: 'amber' },
    { id: 's2', name: 'Plumber', icon: Droplet, price: 350, desc: 'Leaks, tap repair & fitting', tone: 'cyan' },
    { id: 's3', name: 'Painter', icon: Paintbrush, price: 500, desc: 'Wall painting & touchups', tone: 'violet' },
    { id: 's4', name: 'Cleaner', icon: Sparkles, price: 300, desc: 'Deep cleaning & sanitization', tone: 'emerald' },
    { id: 's5', name: 'AC Technician', icon: Wind, price: 450, desc: 'Servicing & gas charging', tone: 'sky' },
    { id: 's6', name: 'Carpenter', icon: Hammer, price: 400, desc: 'Furniture & woodwork', tone: 'rose' }
  ]);

  const [workers, setWorkers] = useState([]);

  useEffect(() => {
    const loadWorkers = async () => {
      try {
        const res = await api.get('/customers/recommendations');
        if (res.data.success && res.data.data.length > 0) {
          setWorkers(res.data.data);
        }
      } catch (err) {
        console.warn('Backend fallback recommendations');
      }
    };
    loadWorkers();
  }, []);

  const featureCards = [
    { id: 'f1', icon: Clock, title: '30-Min Rapid Dispatch', desc: 'Active workers in your immediate neighborhood matched instantly for fast doorstep arrival.' },
    { id: 'f2', icon: ShieldCheck, title: 'AI Trade & Skill Badging', desc: 'AI-assisted verification checks ITI diplomas and trade experience to guarantee expertise.' },
    { id: 'f3', icon: Zap, title: '24/7 Priority Emergency', desc: 'High-priority team dispatched around the clock for electrical shorts, pipe bursts, and lockouts.' },
    { id: 'f4', icon: MapPin, title: 'Live GPS Worker Tracking', desc: 'Watch your allocated technician approach on the map with real-time ETA and proximity alerts.' },
    { id: 'f5', icon: DollarSign, title: 'Transparent Upfront Rates', desc: 'Fixed rates with zero surge pricing. Payments held in escrow until job approval.' },
    { id: 'f6', icon: RotateCcw, title: 'Free 30-Day Work Warranty', desc: 'Every completed service includes a 30-day warranty with free senior rework.' }
  ];

  const safetyCards = [
    { id: 'sa1', icon: UserCheck, title: 'Police Background Clearance', desc: 'Mandatory criminal record verification and physical address check for all technicians.' },
    { id: 'sa2', icon: Award, title: 'Biometric Govt ID Verification', desc: 'Dual Aadhaar and PAN biometric verification ensuring verified identities on-site.' },
    { id: 'sa3', icon: Lock, title: 'Safe OTP Job-Start Code', desc: 'Workers cannot begin or finish jobs without entering your confidential one-time code.' },
    { id: 'sa4', icon: ShieldAlert, title: '24/7 Safety Helpline & SOS', desc: 'Instant one-tap panic button and dedicated dispute response desk for complete security.' },
    { id: 'sa5', icon: Sparkles, title: 'Hygiene & Sanitized Tools', desc: 'Technicians follow strict sanitization protocols and wear protective footwear covers.' },
    { id: 'sa6', icon: ShieldCheck, title: '₹50,000 Property Cover', desc: 'Platform-backed damage insurance covering household appliances during service.' }
  ];

  const supportCards = [
    { id: 'su1', icon: PhoneCall, title: '24/7 Helpline: 1800-123-4567', desc: 'Instant toll-free connection to human customer support supervisors.', action: 'Call Helpline' },
    { id: 'su2', icon: MessageSquare, title: 'Instant Live Chat Desk', desc: 'Chat live with an agent directly in your browser with sub-60 second response times.', action: 'Start Live Chat' },
    { id: 'su3', icon: Clock, title: '2-Hour Ticket Resolution', desc: 'Submit inquiries for rescheduling or billing with live progress tracking.', action: 'Submit Ticket' },
    { id: 'su4', icon: HelpCircle, title: 'Customer Protection Desk', desc: 'Neutral arbitrator for work quality disputes or immediate payment hold releases.', action: 'Contact Officer' }
  ];

  const getThemeHex = (theme) => {
    switch (theme) {
      case 'green':
      case 'emerald':
        return '#059669';
      case 'purple':
        return '#7c3aed';
      case 'orange':
      case 'amber':
        return '#ea580c';
      case 'pink':
      case 'rose':
        return '#ec4899';
      default:
        return '#2563eb';
    }
  };

  const getColorClasses = (isSelected, isDark = false) => {
    if (!isSelected) {
      return isDark
        ? 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:border-slate-500'
        : 'bg-slate-50 border-slate-200/80 text-slate-600 hover:border-slate-300 hover:bg-white';
    }

    switch (activeColorTheme) {
      case 'green':
      case 'emerald':
        return isDark
          ? 'bg-emerald-950/70 border-emerald-500 text-white shadow-lg shadow-emerald-500/20 scale-[1.02]'
          : 'bg-emerald-50/90 border-emerald-600 text-slate-900 shadow-lg shadow-emerald-600/15 scale-[1.02]';
      case 'purple':
        return isDark
          ? 'bg-purple-950/70 border-purple-500 text-white shadow-lg shadow-purple-500/20 scale-[1.02]'
          : 'bg-purple-50/90 border-purple-600 text-slate-900 shadow-lg shadow-purple-600/15 scale-[1.02]';
      case 'orange':
      case 'amber':
        return isDark
          ? 'bg-orange-950/70 border-orange-500 text-white shadow-lg shadow-orange-500/20 scale-[1.02]'
          : 'bg-orange-50/90 border-orange-600 text-slate-900 shadow-lg shadow-orange-600/15 scale-[1.02]';
      case 'pink':
      case 'rose':
        return isDark
          ? 'bg-pink-950/70 border-pink-500 text-white shadow-lg shadow-pink-500/20 scale-[1.02]'
          : 'bg-pink-50/90 border-pink-600 text-slate-900 shadow-lg shadow-pink-600/15 scale-[1.02]';
      default: // blue
        return isDark
          ? 'bg-blue-950/70 border-blue-500 text-white shadow-lg shadow-blue-500/20 scale-[1.02]'
          : 'bg-blue-50/90 border-blue-600 text-slate-900 shadow-lg shadow-blue-600/15 scale-[1.02]';
    }
  };

  const getAccentBadge = () => {
    switch (activeColorTheme) {
      case 'green':
      case 'emerald': return 'bg-emerald-600 text-white';
      case 'purple': return 'bg-purple-600 text-white';
      case 'orange':
      case 'amber': return 'bg-orange-600 text-white';
      case 'pink':
      case 'rose': return 'bg-pink-600 text-white';
      default: return 'bg-blue-600 text-white';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-blue-900 via-slate-900 to-slate-900 text-white py-24 px-4 sm:px-6 lg:px-8">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:16px_16px]"></div>
        
        <div className="relative max-w-5xl mx-auto text-center space-y-8">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-400/20 text-blue-300 text-xs font-semibold backdrop-blur-md">
            <ShieldCheck className="w-4 h-4 text-blue-400" /> Trusted Local Marketplace Platform
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-tight">
            Find Trusted Local <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">Service Professionals</span>
          </h1>
          <p className="max-w-2xl mx-auto text-slate-300 text-base sm:text-lg">
            Book certified electricians, plumbers, carpenters, and cleaners in minutes. Guaranteed transparent pricing, rapid response, and safe escrow payments.
          </p>

          <div className="flex flex-col sm:flex-row justify-center gap-4 pt-4">
            <Link to="/customer/services" className="btn-primary flex items-center justify-center gap-2 text-base px-8 py-3.5 shadow-xl shadow-blue-600/20">
              <Search className="w-5 h-5" /> Book a Service Now
            </Link>
            <Link to="/register" className="btn-secondary flex items-center justify-center gap-2 text-base px-8 py-3.5">
              Join as a Professional
            </Link>
          </div>
        </div>
      </section>

      {/* Categories Toolbar */}
      <section className="max-w-7xl mx-auto py-16 px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-end mb-8">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Popular Home Services</h2>
            <p className="text-slate-500 text-sm mt-1">Select a category to find verified local technicians</p>
          </div>
          <Link to="/customer/services" className="text-sm font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1">
            View All Services <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {services.map((s) => {
            const Icon = s.icon;
            return (
              <Link
                key={s.id}
                to={`/customer/services?category=${encodeURIComponent(s.name)}`}
                className="bg-white p-5 rounded-2xl border border-slate-200/80 hover:border-blue-500/50 hover:shadow-xl transition-all group flex flex-col justify-between"
              >
                <div>
                  <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700 group-hover:scale-110 transition-transform mb-4">
                    <Icon className="w-6 h-6 text-blue-600" />
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm group-hover:text-blue-600 transition-colors">{s.name}</h3>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{s.desc}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center text-xs font-semibold text-slate-600">
                  <span>From</span>
                  <span className="text-blue-600">₹{s.price}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Interactive Category & Color Theme Switcher Toolbar */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-4">
        <div className="p-4 sm:p-6 bg-white rounded-3xl border border-blue-200 shadow-sm flex flex-wrap justify-between items-center gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1">Explore Marketplace Hub:</span>
            <a
              href="#features"
              onClick={() => setActiveTab('features')}
              className={`px-4 py-2.5 rounded-full text-xs font-bold transition-all duration-300 flex items-center gap-1.5 ${
                activeTab === 'features' ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" /> Features (6)
            </a>
            <a
              href="#safety"
              onClick={() => setActiveTab('safety')}
              className={`px-4 py-2.5 rounded-full text-xs font-bold transition-all duration-300 flex items-center gap-1.5 ${
                activeTab === 'safety' ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Safety & Trust (6)
            </a>
            <a
              href="#support"
              onClick={() => setActiveTab('support')}
              className={`px-4 py-2.5 rounded-full text-xs font-bold transition-all duration-300 flex items-center gap-1.5 ${
                activeTab === 'support' ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <PhoneCall className="w-3.5 h-3.5" /> Support & Help (24/7)
            </a>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">🎨 Click to change card color theme:</span>
            {[
              { id: 'blue', name: 'Blue', color: '#2563eb', bg: 'bg-blue-600' },
              { id: 'green', name: 'Green', color: '#059669', bg: 'bg-emerald-600' },
              { id: 'purple', name: 'Purple', color: '#7c3aed', bg: 'bg-purple-600' },
              { id: 'orange', name: 'Orange', color: '#ea580c', bg: 'bg-orange-600' },
              { id: 'pink', name: 'Pink', color: '#ec4899', bg: 'bg-pink-600' }
            ].map(c => (
              <button
                key={c.id}
                onClick={() => setActiveColorTheme(c.id)}
                className={`w-6 h-6 rounded-full ${c.bg} transition-all duration-200 cursor-pointer ${
                  activeColorTheme === c.id ? 'scale-125' : 'hover:scale-110'
                }`}
                style={activeColorTheme === c.id ? { boxShadow: `0 0 0 2.5px #ffffff, 0 0 0 5px ${c.color}` } : {}}
                title={c.name}
              />
            ))}
            <span className="text-xs text-slate-400 ml-1">(or tap any card)</span>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="bg-white py-16 px-4 sm:px-6 lg:px-8 border-t border-slate-200">
        <div className="max-w-7xl mx-auto space-y-10">
          <div
            className="w-full h-1.5 rounded-full transition-all duration-300"
            style={{ backgroundColor: getThemeHex(activeColorTheme), boxShadow: `0 2px 10px ${getThemeHex(activeColorTheme)}55` }}
          />
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
              ⚡ Platform Innovations
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mt-3">Advanced Platform Features</h2>
            <p className="text-slate-500 text-sm mt-2">
              Tap any feature card below to highlight and switch its active accent color!
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featureCards.map((f) => {
              const Icon = f.icon;
              const isSelected = selectedCardId === f.id;
              return (
                <div
                  key={f.id}
                  onClick={() => setSelectedCardId(isSelected ? null : f.id)}
                  className={`p-6 rounded-3xl border transition-all cursor-pointer space-y-3 ${getColorClasses(isSelected)}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-2xl bg-white/80 shadow-sm flex items-center justify-center font-bold">
                      <Icon className="w-6 h-6 text-blue-600" />
                    </div>
                    {isSelected && (
                      <span className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${getAccentBadge()}`}>
                        Active Highlight
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{f.title}</h3>
                  <p className="text-slate-500 text-xs leading-relaxed">{f.desc}</p>
                  <div className="pt-2 flex items-center gap-1 text-xs font-bold text-blue-600">
                    <CheckCircle2 className="w-4 h-4" /> Tap to toggle color
                  </div>
                </div>
              );
            })}
          </div>

          <div className="text-center pt-2">
            <Link to="/features" className="btn-primary inline-flex items-center gap-1.5 text-sm px-8 py-3">
              Explore All Platform Features <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Safety & Trust Section */}
      <section id="safety" className="bg-slate-900 text-white py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-10">
          <div
            className="w-full h-1.5 rounded-full transition-all duration-300"
            style={{ backgroundColor: getThemeHex(activeColorTheme), boxShadow: `0 2px 10px ${getThemeHex(activeColorTheme)}55` }}
          />
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
              🛡️ Trust & Protection
            </span>
            <h2 className="text-3xl font-extrabold text-white tracking-tight mt-3">100% Verified Home Safety</h2>
            <p className="text-slate-400 text-sm mt-2">
              Every professional undergoes strict vetting before arriving at your door. Click any card to highlight:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {safetyCards.map((s) => {
              const Icon = s.icon;
              const isSelected = selectedCardId === s.id;
              return (
                <div
                  key={s.id}
                  onClick={() => setSelectedCardId(isSelected ? null : s.id)}
                  className={`p-6 rounded-3xl border transition-all cursor-pointer space-y-3 ${getColorClasses(isSelected, true)}`}
                >
                  <div className="flex items-center justify-between">
                    <Icon className="w-9 h-9 text-emerald-400" />
                    {isSelected && (
                      <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-500 text-white">
                        ✓ Verified Protocol
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-white">{s.title}</h3>
                  <p className="text-slate-400 text-xs leading-relaxed">{s.desc}</p>
                  <div className="pt-2 text-xs font-semibold text-emerald-400 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Tap to toggle color
                  </div>
                </div>
              );
            })}
          </div>

          <div className="text-center pt-2">
            <Link to="/safety" className="btn-emerald inline-flex items-center gap-1.5 text-sm px-8 py-3">
              Read Complete Safety Guidelines <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Support & Help Center Section */}
      <section id="support" className="bg-white py-16 px-4 sm:px-6 lg:px-8 border-t border-slate-200">
        <div className="max-w-7xl mx-auto space-y-10">
          <div
            className="w-full h-1.5 rounded-full transition-all duration-300"
            style={{ backgroundColor: getThemeHex(activeColorTheme), boxShadow: `0 2px 10px ${getThemeHex(activeColorTheme)}55` }}
          />
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-600 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
              🎧 24/7 Dedicated Support
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mt-3">Customer Support & Help Center</h2>
            <p className="text-slate-500 text-sm mt-2">
              Reach our care supervisors 24/7. Click any support channel below to highlight with color:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {supportCards.map((sc) => {
              const Icon = sc.icon;
              const isSelected = selectedCardId === sc.id;
              return (
                <div
                  key={sc.id}
                  onClick={() => setSelectedCardId(isSelected ? null : sc.id)}
                  className={`p-6 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between ${getColorClasses(isSelected)}`}
                >
                  <div className="space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center font-bold">
                      <Icon className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{sc.title}</h3>
                    <p className="text-slate-500 text-xs leading-relaxed">{sc.desc}</p>
                  </div>
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-purple-600">{sc.action} →</span>
                    {isSelected && <span className="text-[10px] font-bold text-emerald-600">✓ Selected</span>}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="max-w-4xl mx-auto bg-gradient-to-r from-blue-50 to-purple-50 p-8 rounded-3xl border border-blue-200/80 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-slate-900">Need Immediate On-Site Assistance?</h3>
            <p className="text-slate-600 text-xs sm:text-sm max-w-lg mx-auto">
              Our priority support desk is standing by to resolve booking changes, payment adjustments, or emergency dispatches.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4 pt-2">
              <Link to="/support" className="btn-primary text-sm px-6 py-2.5">
                Visit Help Center
              </Link>
              <a href="tel:18001234567" className="btn-emerald text-sm px-6 py-2.5">
                Call Helpline: 1800-123-4567
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
