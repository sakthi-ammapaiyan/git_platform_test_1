import React, { useState } from 'react';
import { Headset, Phone, Mail, MessageSquare, ShieldAlert, CheckCircle2, ChevronDown, ChevronUp, Send } from 'lucide-react';

export default function SupportPage() {
  const [openFaq, setOpenFaq] = useState(null);
  const [ticketSent, setTicketSent] = useState(false);
  const [ticketForm, setTicketForm] = useState({ name: '', contact: '', category: 'General', message: '' });

  const faqs = [
    {
      q: 'How do I book a service worker on TaskStream?',
      a: 'Go to Find Services, select your required category (Electrician, Plumber, Painter, etc.), choose a top-rated worker or fill in your task details, select a date & time slot, and click Confirm Booking.'
    },
    {
      q: 'What is Emergency Booking and how fast is dispatch?',
      a: 'Emergency Booking provides 24/7 priority dispatch for urgent situations like short circuits, pipe bursts, or lock failures. An active worker within 3km is matched immediately for 30-minute arrival.'
    },
    {
      q: 'How are workers verified on TaskStream?',
      a: 'All service professionals undergo 3-tier verification: Government Identity (Aadhaar/PAN) check, background police verification, and AI certificate verification.'
    },
    {
      q: 'When do I pay for the service?',
      a: 'You pay only after the worker completes the task. You can complete payments online or in cash directly via your customer dashboard.'
    },
    {
      q: 'Can I cancel or reschedule my booking?',
      a: 'Yes! You can manage, reschedule, or cancel pending bookings anytime from your My Bookings dashboard.'
    }
  ];

  const handleTicketSubmit = (e) => {
    e.preventDefault();
    setTicketSent(true);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-12 py-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-950 text-white p-10 rounded-3xl shadow-xl text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-blue-500/20 text-blue-300 border border-blue-400/30 flex items-center justify-center mx-auto">
          <Headset className="w-8 h-8" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Customer Support & Help Center</h1>
        <p className="text-blue-200 text-sm max-w-xl mx-auto">
          We are here to assist you 24/7. Get quick answers, contact our helpline, or submit a support request.
        </p>
      </div>

      {/* Quick Contact Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto font-bold">
            <Phone className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-slate-900 text-base">24/7 Emergency Helpline</h3>
          <p className="text-xs text-slate-500">Toll-free priority assistance for urgent booking issues.</p>
          <a href="tel:18001234567" className="btn-emerald inline-flex text-xs px-4 py-2 mt-2">
            Call +1 800-123-4567
          </a>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto font-bold">
            <MessageSquare className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-slate-900 text-base">Live Chat Support</h3>
          <p className="text-xs text-slate-500">Chat with a customer service agent online right now.</p>
          <button className="btn-primary text-xs px-4 py-2 mt-2">
            Start Live Chat
          </button>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto font-bold">
            <Mail className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-slate-900 text-base">Email Desk</h3>
          <p className="text-xs text-slate-500">Send an inquiry and receive a response within 2 hours.</p>
          <a href="mailto:support@taskstream.com" className="btn-secondary text-xs px-4 py-2 mt-2">
            support@taskstream.com
          </a>
        </div>
      </div>

      {/* FAQ Section */}
      <div className="bg-white p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Frequently Asked Questions</h2>
          <p className="text-xs text-slate-500">Quick answers to common questions about services, payments, and safety.</p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx} className="border border-slate-200 rounded-2xl overflow-hidden transition">
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full p-4 text-left font-bold text-slate-800 text-sm flex justify-between items-center bg-slate-50 hover:bg-slate-100 transition"
                >
                  <span>{faq.q}</span>
                  {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </button>
                {isOpen && (
                  <div className="p-4 bg-white text-xs text-slate-600 leading-relaxed border-t border-slate-100">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Submit Support Ticket Form */}
      <div className="bg-white p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Submit a Support Ticket</h2>
          <p className="text-xs text-slate-500">Need help with an ongoing order or have feedback? Write to us.</p>
        </div>

        {ticketSent ? (
          <div className="p-8 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h3 className="text-lg font-bold text-slate-900">Support Ticket Received!</h3>
            <p className="text-xs text-slate-600">Ticket ID: <strong>#TK-{Math.floor(100000 + Math.random() * 900000)}</strong>. Our team will contact you shortly.</p>
            <button onClick={() => setTicketSent(false)} className="btn-secondary text-xs px-4 py-2 mt-2">Submit Another Query</button>
          </div>
        ) : (
          <form onSubmit={handleTicketSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Your Name *</label>
                <input
                  type="text"
                  required
                  value={ticketForm.name}
                  onChange={(e) => setTicketForm({ ...ticketForm, name: e.target.value })}
                  placeholder="Full Name"
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mobile / Email *</label>
                <input
                  type="text"
                  required
                  value={ticketForm.contact}
                  onChange={(e) => setTicketForm({ ...ticketForm, contact: e.target.value })}
                  placeholder="Phone number or email"
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Category *</label>
              <select
                value={ticketForm.category}
                onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}
                className="input-field font-semibold text-slate-700"
              >
                <option value="General">General Inquiry</option>
                <option value="Booking">Booking & Scheduling</option>
                <option value="Payment">Payment & Invoice Issue</option>
                <option value="Emergency">Emergency Issue</option>
                <option value="Complaint">Worker Conduct Complaint</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Message Details *</label>
              <textarea
                rows="4"
                required
                value={ticketForm.message}
                onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })}
                placeholder="Describe your query or issue in detail..."
                className="input-field"
              ></textarea>
            </div>

            <button type="submit" className="btn-primary w-full py-3 flex items-center justify-center gap-2">
              <Send className="w-4 h-4" /> Submit Support Request
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
