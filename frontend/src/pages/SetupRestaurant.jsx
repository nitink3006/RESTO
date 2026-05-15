import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';

export default function SetupRestaurant() {
  const { restaurant, setRestaurant, fetchUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: '', description: '', cuisine: '',
    address: { street: '', city: '', state: '', pincode: '' },
    contact: { phone: '', email: '' },
    gstNumber: '', fssaiNumber: ''
  });

  useEffect(() => {
    if (restaurant?._id) {
      navigate('/dashboard', { replace: true });
    }
  }, [restaurant, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const data = { ...form, cuisine: form.cuisine.split(',').map(c => c.trim()).filter(Boolean) };
    const result = await api.createRestaurant(data);
    setLoading(false);
    if (result.success) {
      setRestaurant(result.data);
      await fetchUser();
      toast.success('Restaurant created! 🎉');
      navigate('/dashboard');
    } else {
      toast.error(result.message || 'Failed to create restaurant');
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ width: '100%', maxWidth: 600, background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)', borderRadius: 24, padding: 40 }} className="animate-slideUp">
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: '3rem', marginBottom: 12 }}>🏪</div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-heading)', marginBottom: 8 }}>Setup Your Restaurant</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Step {step} of 2 — {step === 1 ? 'Basic Info' : 'Location & Contact'}</p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 16 }}>
            <div style={{ width: 60, height: 4, borderRadius: 2, background: 'var(--accent)' }} />
            <div style={{ width: 60, height: 4, borderRadius: 2, background: step >= 2 ? 'var(--accent)' : 'var(--bg-elevated)' }} />
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="input-group">
                <label>Restaurant Name *</label>
                <input className="input" placeholder="The Spice Kitchen" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
              </div>
              <div className="input-group">
                <label>Description</label>
                <textarea className="input textarea" placeholder="A brief description of your restaurant..." value={form.description} onChange={e => setForm({...form, description: e.target.value})} style={{ minHeight: 80 }} />
              </div>
              <div className="input-group">
                <label>Cuisine Types (comma separated)</label>
                <input className="input" placeholder="Indian, Chinese, Italian" value={form.cuisine} onChange={e => setForm({...form, cuisine: e.target.value})} />
              </div>
              <button type="button" className="btn btn-primary btn-lg" style={{ width: '100%' }} onClick={() => { if (form.name) setStep(2); else toast.error('Restaurant name is required'); }}>
                Continue →
              </button>
            </div>
          )}

          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="input-group">
                  <label>City *</label>
                  <input className="input" placeholder="Mumbai" value={form.address.city} onChange={e => setForm({...form, address: {...form.address, city: e.target.value}})} required />
                </div>
                <div className="input-group">
                  <label>State</label>
                  <input className="input" placeholder="Maharashtra" value={form.address.state} onChange={e => setForm({...form, address: {...form.address, state: e.target.value}})} />
                </div>
              </div>
              <div className="input-group">
                <label>Street Address</label>
                <input className="input" placeholder="123, MG Road" value={form.address.street} onChange={e => setForm({...form, address: {...form.address, street: e.target.value}})} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="input-group">
                  <label>Phone *</label>
                  <input className="input" placeholder="+91 98765 43210" value={form.contact.phone} onChange={e => setForm({...form, contact: {...form.contact, phone: e.target.value}})} required />
                </div>
                <div className="input-group">
                  <label>Pincode</label>
                  <input className="input" placeholder="400001" value={form.address.pincode} onChange={e => setForm({...form, address: {...form.address, pincode: e.target.value}})} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="input-group">
                  <label>GST Number</label>
                  <input className="input" placeholder="Optional" value={form.gstNumber} onChange={e => setForm({...form, gstNumber: e.target.value})} />
                </div>
                <div className="input-group">
                  <label>FSSAI Number</label>
                  <input className="input" placeholder="Optional" value={form.fssaiNumber} onChange={e => setForm({...form, fssaiNumber: e.target.value})} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 12 }}>
                <button type="button" className="btn btn-secondary btn-lg" style={{ flex: 1 }} onClick={() => setStep(1)}>← Back</button>
                <button type="submit" className="btn btn-primary btn-lg" style={{ flex: 2 }} disabled={loading}>
                  {loading ? 'Creating...' : '🚀 Launch Restaurant'}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
