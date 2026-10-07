import React, { useState, useEffect } from 'react';
import Modal from '../../components/Modal';
import { Sliders, Plus, Check } from 'lucide-react';
import api from '../../services/api';

export default function ManageServices() {
  const [services, setServices] = useState([
    { id: 's1', name: 'Electrician', category: 'Electrical', basePrice: 400, icon: 'Zap' },
    { id: 's2', name: 'Plumber', category: 'Plumbing', basePrice: 350, icon: 'Droplet' },
    { id: 's3', name: 'Painter', category: 'Home Decor', basePrice: 500, icon: 'Paintbrush' },
    { id: 's4', name: 'Cleaner', category: 'Sanitization', basePrice: 300, icon: 'Sparkles' }
  ]);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [basePrice, setBasePrice] = useState('400');

  useEffect(() => {
    const fetchServices = async () => {
      try {
        const res = await api.get('/services');
        if (res.data.success && res.data.data.length > 0) {
          setServices(res.data.data);
        }
      } catch (err) {
        console.warn('Services fetch fallback');
      }
    };
    fetchServices();
  }, []);

  const handleAddService = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/services', { name, category, basePrice: Number(basePrice) });
      if (res.data.success) {
        setServices([...services, res.data.data]);
      } else {
        setServices([...services, { id: `s_${Date.now()}`, name, category, basePrice: Number(basePrice) }]);
      }
    } catch (e) {
      setServices([...services, { id: `s_${Date.now()}`, name, category, basePrice: Number(basePrice) }]);
    }
    setModalOpen(false);
    setName('');
    setCategory('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Manage Service Catalog</h1>
          <p className="text-sm text-slate-500">Configure marketplace service categories, base rates, and offerings.</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="btn-primary text-xs self-start sm:self-auto">
          <Plus className="w-4 h-4" /> Add New Service
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {services.map((s) => (
          <div key={s.id} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider">{s.category}</span>
                <h3 className="text-lg font-bold text-slate-900">{s.name}</h3>
              </div>
            </div>
            <div className="pt-3 border-t border-slate-100 flex justify-between items-center text-sm font-semibold">
              <span className="text-slate-500">Base Price:</span>
              <span className="text-slate-900 font-bold">₹{s.basePrice}</span>
            </div>
          </div>
        ))}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add New Marketplace Service">
        <form onSubmit={handleAddService} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Service Name *</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Appliance Repair" className="input-field" required />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Category *</label>
            <input type="text" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Home Appliances" className="input-field" required />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Starting Base Price (₹) *</label>
            <input type="number" value={basePrice} onChange={(e) => setBasePrice(e.target.value)} className="input-field" required />
          </div>
          <button type="submit" className="btn-primary w-full py-3">Create Service</button>
        </form>
      </Modal>
    </div>
  );
}
