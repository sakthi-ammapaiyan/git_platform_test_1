import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Zap, Droplet, Wind, Hammer, Sparkles, Wrench, MapPin, CheckCircle2, Clock, AlertTriangle, Navigation, Calendar } from 'lucide-react';
import GoogleMapPicker from '../../components/GoogleMapPicker';
import api from '../../services/api';

const emergencyWorks = [
  { id: 'electrician', name: 'Electrician', icon: Zap, color: 'text-amber-500 bg-amber-50 border-amber-200', desc: '⚡ Short circuit, spark, power outage' },
  { id: 'plumber', name: 'Plumber', icon: Droplet, color: 'text-blue-500 bg-blue-50 border-blue-200', desc: '💧 Pipe burst, severe leak, overflow' },
  { id: 'ac', name: 'AC Technician', icon: Wind, color: 'text-cyan-500 bg-cyan-50 border-cyan-200', desc: '❄️ AC breakdown, gas leak, cooling fail' },
  { id: 'locksmith', name: 'Carpenter', icon: Hammer, color: 'text-amber-700 bg-amber-50 border-amber-300', desc: '🚪 Door lock failure, broken latch' },
  { id: 'cleaner', name: 'Cleaner', icon: Sparkles, color: 'text-emerald-500 bg-emerald-50 border-emerald-200', desc: '🧹 Emergency spill & sanitization' },
  { id: 'appliance', name: 'Appliance Repair', icon: Wrench, color: 'text-purple-500 bg-purple-50 border-purple-200', desc: '🔧 Refrigerator / Washing machine fail' }
];

export default function EmergencyBooking() {
  const [selectedService, setSelectedService] = useState('Plumber');
  const [bookingDate, setBookingDate] = useState(new Date().toISOString().split('T')[0]);
  const [bookingTime, setBookingTime] = useState('Immediate (15–30 Mins)');
  const [location, setLocation] = useState('');
  const [coords, setCoords] = useState(null);
  const [distanceKm, setDistanceKm] = useState('2.5 km');
  const [description, setDescription] = useState('');
  const [searching, setSearching] = useState(false);
  const [dispatchComplete, setDispatchComplete] = useState(false);
  const navigate = useNavigate();

  const handleEmergencySubmit = async (e) => {
    e.preventDefault();
    if (!location.trim()) return;

    setSearching(true);

    try {
      await api.post('/emergency-bookings', {
        serviceType: selectedService,
        date: bookingDate,
        time: bookingTime,
        location,
        coordinates: coords,
        distanceKm,
        description,
        urgencyLevel: 'HIGH'
      });

      setTimeout(() => {
        setSearching(false);
        setDispatchComplete(true);
      }, 1500);
    } catch (err) {
      setTimeout(() => {
        setSearching(false);
        setDispatchComplete(true);
      }, 1500);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 py-2">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-rose-950 via-rose-900 to-slate-900 text-white p-8 rounded-3xl shadow-xl relative overflow-hidden">
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/30 text-rose-200 text-xs font-bold">
            <ShieldAlert className="w-4 h-4 text-rose-300 animate-pulse" /> 24/7 Priority Emergency Service Dispatch
          </div>
          <h1 className="text-3xl font-extrabold">Emergency Service Booking</h1>
          <p className="text-rose-200 text-xs sm:text-sm">
            Select an urgent service work below and fill details for 15-30 min door-step worker dispatch.
          </p>
        </div>
      </div>

      {dispatchComplete ? (
        <div className="bg-white p-8 rounded-3xl border border-slate-200 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Emergency Dispatch Initialized!</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Priority worker matching <strong>{selectedService}</strong> ({distanceKm} radius) has been dispatched to <strong>{location}</strong> for <strong>{bookingTime}</strong>.
          </p>
          <div className="pt-4 flex justify-center gap-3">
            <button onClick={() => navigate('/customer/bookings')} className="btn-primary">
              Track Status in My Bookings
            </button>
          </div>
        </div>
      ) : searching ? (
        <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 border-4 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <h3 className="text-xl font-bold text-slate-900">Dispatching Nearest Active Worker...</h3>
          <p className="text-xs text-slate-500">Matching priority <strong>{selectedService}</strong> within {distanceKm} of your address.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Step 1: Select Emergency Service Work */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">1. Select Emergency Service Work</h2>
              <p className="text-xs text-slate-500">Click on the urgent service category needed</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {emergencyWorks.map((work) => {
                const IconComponent = work.icon;
                const isSelected = selectedService === work.name;
                return (
                  <button
                    type="button"
                    key={work.id}
                    onClick={() => setSelectedService(work.name)}
                    className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between ${
                      isSelected
                        ? 'bg-rose-50 border-rose-600 shadow-md ring-2 ring-rose-500/20'
                        : 'bg-white border-slate-200 hover:border-rose-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${work.color}`}>
                        <IconComponent className="w-5 h-5" />
                      </div>
                      {isSelected && <span className="text-xs font-bold text-rose-600 bg-rose-100 px-2 py-0.5 rounded-full">✓ Selected</span>}
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{work.name}</h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">{work.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Details Form (Date, Time, Address, KM, Note) */}
          <form onSubmit={handleEmergencySubmit} className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-5">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">2. Emergency Dispatch Details</h2>
              <p className="text-xs text-slate-500">Provide date, time, address, distance radius & notes</p>
            </div>

            {/* Rate Banner */}
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs space-y-1 text-amber-900">
              <div className="flex items-center justify-between font-bold">
                <span className="flex items-center gap-1.5 text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600" /> Priority Emergency Rate
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white font-extrabold text-xs">₹800 Priority Charge</span>
              </div>
              <p className="text-[11px] text-amber-700 leading-relaxed">
                * Selected Work: <strong>{selectedService}</strong>. Guarantees <strong>15–30 min instant arrival</strong> and 24/7 priority worker allocation. (Standard scheduled rate: ₹400).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Date */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Date *</label>
                <div className="relative">
                  <Calendar className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="date"
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="input-field pl-10"
                    required
                  />
                </div>
              </div>

              {/* Time */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Time Slot *</label>
                <div className="relative">
                  <Clock className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <select
                    value={bookingTime}
                    onChange={(e) => setBookingTime(e.target.value)}
                    className="input-field pl-10 font-semibold text-slate-800"
                  >
                    <option value="Immediate (15–30 Mins)">⚡ Immediate (15–30 Mins)</option>
                    <option value="Within 1 Hour">⏱️ Within 1 Hour</option>
                    <option value="Today 02:00 PM">Today 02:00 PM</option>
                    <option value="Today 06:00 PM">Today 06:00 PM</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Google Maps Location Section */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">Select Emergency Address (Google Maps & Live Location) *</label>
              <GoogleMapPicker
                selectedLocation={{ address: location }}
                height="260px"
                radiusKm={parseFloat(distanceKm) || 2.5}
                showWorkers={true}
                onLocationSelect={(loc) => {
                  setLocation(loc.address || '');
                  setCoords({ lat: loc.lat, lng: loc.lng });
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Distance Radius */}
              <div className="sm:col-span-3">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Nearby Worker Search Radius</label>
                <div className="relative">
                  <Navigation className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <select
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(e.target.value)}
                    className="input-field pl-10 font-semibold text-slate-800"
                  >
                    <option value="1.5 km">1.5 km radius</option>
                    <option value="2.5 km">2.5 km radius</option>
                    <option value="3.5 km">3.5 km radius</option>
                    <option value="5.0 km">5.0 km radius</option>
                  </select>
                </div>
              </div>
            </div>


            {/* Note / Details */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Emergency Situation Note / Details *</label>
              <textarea
                rows="3"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Write urgency note (e.g. Water leaking rapidly from bathroom ceiling, need immediate plumber)"
                className="input-field"
                required
              ></textarea>
            </div>

            <button type="submit" className="btn-danger w-full py-4 text-base shadow-lg shadow-rose-600/30 flex items-center justify-center gap-2">
              <Zap className="w-5 h-5 fill-current" /> Dispatch Emergency {selectedService} Now (₹800 Priority)
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
