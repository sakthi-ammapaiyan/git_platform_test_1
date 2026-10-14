import React from 'react';
import { Zap, Clock, ShieldCheck, DollarSign, Star, Sliders, Smartphone, MapPin, CheckCircle2, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function FeaturesPage() {
  const featuresList = [
    {
      icon: Clock,
      title: '30-Minute Fast Arrival',
      desc: 'Active workers in your immediate neighborhood are matched instantly, ensuring rapid door-step service arrival.'
    },
    {
      icon: Sliders,
      title: 'Smart Category & Skill Filter',
      desc: 'Filter verified pros by skill (Electrician, Plumber, Painter, Cleaner), rating, price, and exact neighborhood location.'
    },
    {
      icon: ShieldCheck,
      title: 'AI Verification Badging',
      desc: 'Smart AI verification system checks worker certificates and trade credentials to ensure reliable skill expertise.'
    },
    {
      icon: Zap,
      title: '24/7 Emergency Dispatch',
      desc: 'High-priority emergency dispatch for midnight plumbing bursts, power outages, and lock emergencies.'
    },
    {
      icon: DollarSign,
      title: 'Transparent Upfront Pricing',
      desc: 'See fixed starting prices before booking. No unexpected surcharges, hidden fees, or bargaining required.'
    },
    {
      icon: Star,
      title: 'Verified Customer Reviews',
      desc: 'Authentic 5-star ratings and feedback from real homeowners to help you select top-performing experts.'
    }
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-12 py-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 to-blue-950 text-white p-10 rounded-3xl shadow-xl text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-blue-500/20 text-blue-300 border border-blue-400/30 flex items-center justify-center mx-auto">
          <Zap className="w-9 h-9 text-blue-400" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Platform Features & Innovations</h1>
        <p className="text-slate-300 text-sm max-w-xl mx-auto">
          Discover how TaskStream makes home service booking fast, transparent, and hassle-free.
        </p>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {featuresList.map((f, idx) => {
          const Icon = f.icon;
          return (
            <div key={idx} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl transition flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4 font-bold">
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-slate-900 text-base mb-2">{f.title}</h3>
                <p className="text-xs text-slate-500 leading-relaxed">{f.desc}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1 text-xs font-bold text-blue-600">
                <CheckCircle2 className="w-4 h-4" /> Active Feature
              </div>
            </div>
          );
        })}
      </div>

      {/* CTA */}
      <div className="bg-white p-8 rounded-3xl border border-slate-200 text-center space-y-4 shadow-sm">
        <h2 className="text-2xl font-extrabold text-slate-900">Ready to Book a Professional?</h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto">Explore available plumbers, electricians, painters, and cleaners near you now.</p>
        <Link to="/customer/services" className="btn-primary inline-flex text-sm px-8 py-3">
          Find Services Now <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
