import React, { useState } from 'react';
import { CheckCircle2, XCircle, Clock, Calendar } from 'lucide-react';

const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function Availability() {
  const [isAvailable, setIsAvailable] = useState(true);
  const [workingDays, setWorkingDays] = useState(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
  const [saved, setSaved] = useState(false);

  const toggleDay = (day) => {
    if (workingDays.includes(day)) {
      setWorkingDays(workingDays.filter((d) => d !== day));
    } else {
      setWorkingDays([...workingDays, day]);
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Worker Availability & Working Hours</h1>
        <p className="text-sm text-slate-500">Manage your active status and set preferred working days.</p>
      </div>

      <form onSubmit={handleSave} className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
        {/* Toggle Status */}
        <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <div>
            <h3 className="text-base font-bold text-slate-900">Marketplace Status</h3>
            <p className="text-xs text-slate-500">Toggle whether you appear in active worker searches.</p>
          </div>
          <button
            type="button"
            onClick={() => setIsAvailable(!isAvailable)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              isAvailable ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-200 text-slate-600'
            }`}
          >
            {isAvailable ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
            {isAvailable ? 'Available for Jobs' : 'Unavailable (Offline)'}
          </button>
        </div>

        {/* Days Selector */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-3">Working Days Schedule</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {daysOfWeek.map((day) => {
              const active = workingDays.includes(day);
              return (
                <button
                  type="button"
                  key={day}
                  onClick={() => toggleDay(day)}
                  className={`p-3 rounded-xl border text-xs font-bold transition ${
                    active ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        {saved && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
            ✓ Availability preferences updated successfully!
          </div>
        )}

        <button type="submit" className="btn-primary w-full py-3">
          Save Availability Settings
        </button>
      </form>
    </div>
  );
}
