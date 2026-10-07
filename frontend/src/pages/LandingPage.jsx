import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, Zap, Droplet, Paintbrush, Sparkles, Wind, Hammer, ShieldCheck, Clock, Star, ArrowRight, ShieldAlert } from 'lucide-react';
import api from '../services/api';

export default function LandingPage() {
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

          <p className="text-lg sm:text-xl text-slate-300 max-w-2xl mx-auto font-normal leading-relaxed">
            Book reliable workers for everyday, urgent and emergency home services. Connecting expert hands with homes that need them.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link to="/customer/services" className="btn-primary w-full sm:w-auto text-base px-8 py-3.5 shadow-lg shadow-blue-500/30">
              <Search className="w-5 h-5" /> Find a Service
            </Link>
            <Link to="/register?role=worker" className="btn-secondary w-full sm:w-auto text-base px-8 py-3.5 bg-white/10 hover:bg-white/20 text-white border border-white/20">
              Become a Worker <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Emergency Alert Banner */}
          <div className="pt-6">
            <Link
              to="/customer/emergency"
              className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-rose-600/90 hover:bg-rose-600 text-white font-bold text-sm shadow-xl shadow-rose-600/30 backdrop-blur-md transition group border border-rose-500/30"
            >
              <ShieldAlert className="w-5 h-5 animate-pulse" />
              <span>Need Immediate Help? Book <strong>Emergency Service</strong> Now</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
            </Link>
          </div>
        </div>
      </section>

      {/* Popular Services Grid */}
      <section id="services" className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">Popular Home Services</h2>
          <p className="text-slate-500 mt-2">Book vetted, top-rated experts in your neighborhood with upfront pricing.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((item) => {
            const IconComponent = item.icon;
            return (
              <Link
                key={item.id}
                to={`/customer/services?skill=${item.name}`}
                className="group bg-white/90 p-6 rounded-2xl border border-indigo-100/80 shadow-sm hover:shadow-xl hover:border-violet-300 hover:-translate-y-1 transition duration-300 flex flex-col justify-between"
              >
                <div>
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition ${
                    item.tone === 'amber' ? 'bg-amber-100 text-amber-600 group-hover:bg-amber-500' :
                    item.tone === 'cyan' ? 'bg-cyan-100 text-cyan-600 group-hover:bg-cyan-500' :
                    item.tone === 'violet' ? 'bg-violet-100 text-violet-600 group-hover:bg-violet-500' :
                    item.tone === 'emerald' ? 'bg-emerald-100 text-emerald-600 group-hover:bg-emerald-500' :
                    item.tone === 'sky' ? 'bg-sky-100 text-sky-600 group-hover:bg-sky-500' :
                    'bg-rose-100 text-rose-600 group-hover:bg-rose-500'
                  } group-hover:text-white`}>
                    <IconComponent className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-violet-600 transition">{item.name}</h3>
                  <p className="text-slate-500 text-sm mt-1 leading-relaxed">{item.desc}</p>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-400">Starting from</span>
                  <span className="text-base font-bold text-slate-900">₹{item.price}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="bg-white py-20 px-4 sm:px-6 lg:px-8 border-t border-slate-200">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-3 py-1 rounded-full">Platform Capabilities</span>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mt-2">Key Features Built For You</h2>
            <p className="text-slate-500 mt-2">Discover how TaskStream seamlessly connects homeowners with expert service providers.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-slate-50 p-8 rounded-3xl border border-slate-200/80 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                <Clock className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">30-Min Rapid Dispatch</h3>
              <p className="text-slate-500 text-xs leading-relaxed">Book nearby active workers who can respond and arrive at your doorstep in record time.</p>
              <Link to="/features" className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline pt-2">
                Explore Features <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="bg-slate-50 p-8 rounded-3xl border border-slate-200/80 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">AI Certificate Verification</h3>
              <p className="text-slate-500 text-xs leading-relaxed">Every worker undergoes identity checks, background verification, and AI certificate testing.</p>
              <Link to="/safety" className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:underline pt-2">
                View Safety Policy <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="bg-slate-50 p-8 rounded-3xl border border-slate-200/80 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center font-bold">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">24/7 Priority Emergency Service</h3>
              <p className="text-slate-500 text-xs leading-relaxed">Urgent plumbing leaks or electrical shorts? Book 24/7 high-priority emergency dispatch.</p>
              <Link to="/customer/emergency" className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline pt-2">
                Emergency Dispatch <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Safety & Trust Section */}
      <section id="safety" className="bg-slate-900 text-white py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">Trust & Protection</span>
            <h2 className="text-3xl font-extrabold text-white tracking-tight mt-3">100% Verified Home Safety</h2>
            <p className="text-slate-400 text-sm mt-2">We strictly verify every professional before they set foot in your home.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-slate-800/60 p-8 rounded-3xl border border-slate-700/60 space-y-3">
              <ShieldCheck className="w-10 h-10 text-emerald-400" />
              <h3 className="text-lg font-bold">Police Background Check</h3>
              <p className="text-slate-400 text-xs leading-relaxed">Every worker completes Aadhaar/PAN identity checks and local police record clearance.</p>
            </div>

            <div className="bg-slate-800/60 p-8 rounded-3xl border border-slate-700/60 space-y-3">
              <Zap className="w-10 h-10 text-blue-400" />
              <h3 className="text-lg font-bold">Escrow Payment Protection</h3>
              <p className="text-slate-400 text-xs leading-relaxed">Payments are held securely and released only after you approve the completed job.</p>
            </div>

            <div className="bg-slate-800/60 p-8 rounded-3xl border border-slate-700/60 space-y-3">
              <ShieldAlert className="w-10 h-10 text-rose-400" />
              <h3 className="text-lg font-bold">24/7 Safety Helpline</h3>
              <p className="text-slate-400 text-xs leading-relaxed">On-site assistance and priority safety monitoring available around the clock.</p>
            </div>
          </div>

          <div className="text-center pt-4">
            <Link to="/safety" className="btn-emerald inline-flex text-sm px-8 py-3">
              Read Full Safety Guidelines <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Support & Help Center Section */}
      <section id="support" className="bg-white py-20 px-4 sm:px-6 lg:px-8 border-t border-slate-200">
        <div className="max-w-5xl mx-auto bg-blue-50/70 p-10 rounded-3xl border border-blue-200/80 text-center space-y-6">
          <h2 className="text-3xl font-extrabold text-slate-900">Need Assistance or Have Questions?</h2>
          <p className="text-slate-600 text-sm max-w-xl mx-auto">
            Our 24/7 customer support desk is ready to help you with bookings, payments, and worker inquiries.
          </p>

          <div className="flex flex-col sm:flex-row justify-center gap-4 pt-2">
            <Link to="/support" className="btn-primary text-sm px-8 py-3">
              Visit Customer Support Center
            </Link>
            <a href="tel:18001234567" className="btn-emerald text-sm px-8 py-3">
              Call Helpline: +1 800-123-4567
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
