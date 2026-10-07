import React from 'react';
import { ShieldCheck, UserCheck, ShieldAlert, Award, FileCheck2, Lock, Sparkles, CheckCircle2, PhoneCall } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function SafetyPage() {
  const safetyPillars = [
    {
      icon: UserCheck,
      title: '100% Background Check & Police Clearance',
      desc: 'Every service professional undergoes mandatory government ID verification (Aadhaar/PAN), address verification, and criminal background checks before activation.'
    },
    {
      icon: Award,
      title: 'AI Certificate & Skill Verification',
      desc: 'Our proprietary AI verification system scans trade credentials, ITI diplomas, and experience certificates to guarantee true professional expertise.'
    },
    {
      icon: ShieldAlert,
      title: '24/7 Priority Emergency Protection',
      desc: 'For urgent electrical shorts or plumbing bursts, our priority emergency dispatch team provides live GPS monitoring and fast response.'
    },
    {
      icon: Lock,
      title: 'Secure Escrow Payment Protection',
      desc: 'Your payment remains locked securely until the worker finishes the task to your 100% satisfaction.'
    },
    {
      icon: Sparkles,
      title: 'Sanitization & Health Safety Standards',
      desc: 'All workers follow strict hygiene protocols, mask compliance, and sanitized tool guidelines for complete home safety.'
    },
    {
      icon: FileCheck2,
      title: 'Standardized Pricing & Warranty',
      desc: 'No hidden charges or price surge. Every job includes upfront fixed rates and a 30-day service warranty.'
    }
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-12 py-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-900 to-slate-900 text-white p-10 rounded-3xl shadow-xl text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex items-center justify-center mx-auto">
          <ShieldCheck className="w-9 h-9" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Trust & Safety Guidelines</h1>
        <p className="text-emerald-200 text-sm max-w-xl mx-auto">
          Your peace of mind is our highest priority. Discover how TaskStream protects your home, family, and payments.
        </p>
      </div>

      {/* Safety Pillars Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {safetyPillars.map((p, idx) => {
          const Icon = p.icon;
          return (
            <div key={idx} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between hover:shadow-lg transition">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4 font-bold">
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-slate-900 text-base mb-2">{p.title}</h3>
                <p className="text-xs text-slate-500 leading-relaxed">{p.desc}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs font-bold text-emerald-600">
                <CheckCircle2 className="w-4 h-4" /> Verified Safety Guarantee
              </div>
            </div>
          );
        })}
      </div>

      {/* Emergency Assistance Banner */}
      <div className="bg-rose-900 text-white p-8 rounded-3xl shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/30 text-rose-200 text-xs font-bold">
            <ShieldAlert className="w-4 h-4 text-rose-300" /> Need Emergency Safety Assistance?
          </div>
          <h2 className="text-2xl font-extrabold">Instant SOS & Urgent Safety Line</h2>
          <p className="text-rose-200 text-xs max-w-md">Our safety desk responds immediately to urgent on-site disputes or security concerns.</p>
        </div>

        <div className="flex gap-3">
          <Link to="/customer/emergency" className="btn-danger text-sm px-6 py-3 shadow-lg shadow-rose-600/30">
            <PhoneCall className="w-4 h-4" /> Emergency Dispatch
          </Link>
        </div>
      </div>
    </div>
  );
}
