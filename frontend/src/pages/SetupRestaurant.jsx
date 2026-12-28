import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { Store, MapPin, CreditCard, Check, ArrowRight, ArrowLeft } from 'lucide-react';

export default function SetupRestaurant() {
  const { restaurant, setRestaurant, fetchUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: '', description: '', cuisine: '',
    address: { street: '', city: '', state: '', pincode: '' },
    contact: { phone: '', email: '' },
    gstNumber: '', fssaiNumber: '',
    plan: 'basic'
  });

  useEffect(() => {
    if (restaurant?._id) {
      navigate('/dashboard', { replace: true });
    }
  }, [restaurant, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const cleanPhone = String(form.contact.phone || '').replace(/\D/g, '').slice(-10);
    const data = {
      ...form,
      contact: {
        ...(form.contact.email ? { email: form.contact.email } : {}),
        ...(cleanPhone.length === 10 ? { phone: cleanPhone } : {})
      },
      cuisine: form.cuisine.split(',').map(c => c.trim()).filter(Boolean),
      subscription: { plan: form.plan }
    };
    if (form.contact.phone && cleanPhone.length !== 10) {
      setLoading(false);
      toast.error('Please enter a valid 10-digit phone number');
      return;
    }
    const result = await api.createRestaurant(data);
    setLoading(false);
    if (result.success) {
      setRestaurant(result.data);
      await fetchUser();
      toast.success(
        form.plan === 'basic'
          ? 'Restaurant created!'
          : `Restaurant created! ${form.plan.toUpperCase()} trial activated.`
      );
      navigate('/dashboard');
    } else {
      toast.error(result.message || 'Failed to create restaurant');
    }
  };

  const steps = [
    { id: 1, label: 'Basic Info', icon: <Store size={15} /> },
    { id: 2, label: 'Location', icon: <MapPin size={15} /> },
    { id: 3, label: 'Select Plan', icon: <CreditCard size={15} /> },
  ];

  const plans = [
    {
      id: 'basic', name: 'Basic', price: '₹999', period: '/mo',
      desc: 'Single outlet with core POS, QR menu & billing.',
      features: ['Digital QR menu & table ordering', 'Direct GST invoicing', 'Order history & expenses']
    },
    {
      id: 'pro', name: 'Pro', price: '₹2,499', period: '/mo', popular: true,
      desc: 'Up to 2 outlets with live KDS & deep analytics.',
      features: ['Everything in Basic', 'Kitchen Display & Board', 'Revenue & peak-hour analytics']
    },
    {
      id: 'enterprise', name: 'Enterprise', price: '₹4,999', period: '/mo',
      desc: 'Unlimited outlets, custom branding & VIP support.',
      features: ['Everything in Pro', 'Unlimited branch outlets', 'Custom logo, color & typography']
    }
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px 20px', background: 'var(--bg-primary)' }}>
      <div style={{ width: '100%', maxWidth: 640 }} className="animate-slideUp">
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{
            width: 48, height: 48, borderRadius: 12,
            background: 'linear-gradient(135deg, #0c231a 0%, #0f5132 100%)',
            border: '1px solid rgba(200, 155, 60, 0.35)',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            color: '#e5c168', marginBottom: 14, boxShadow: '0 8px 20px rgba(12, 35, 26, 0.22)'
          }}>
            <Store size={22} />
          </div>
          <h1 className="auth-serif" style={{ fontSize: '2rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
            Set up your restaurant
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.89rem' }}>
            Configure your brand details and pick a plan to launch.
          </p>
        </div>

        {/* Stepper */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 24 }}>
          {steps.map((s, idx) => {
            const done = step > s.id;
            const active = step === s.id;
            return (
              <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 7,
                  padding: '6px 12px', borderRadius: 999,
                  background: active ? 'var(--accent-glow)' : done ? 'var(--success-bg)' : 'var(--bg-secondary)',
                  border: `1px solid ${active ? 'var(--accent-border)' : done ? 'var(--success-border)' : 'var(--border-subtle)'}`,
                  color: active ? 'var(--accent)' : done ? 'var(--success)' : 'var(--text-muted)',
                  fontSize: '0.8rem', fontWeight: 600
                }}>
                  {done ? <Check size={14} /> : s.icon}
                  <span>{s.label}</span>
                </div>
                {idx < steps.length - 1 && (
                  <div style={{ width: 24, height: 1, background: step > s.id ? 'var(--success)' : 'var(--border-default)' }} />
                )}
              </div>
            );
          })}
        </div>

        {/* Card */}
        <div className="surface-card" style={{ padding: 28, borderTop: '3px solid var(--gold)', boxShadow: 'var(--shadow-sm)' }}>
          <form onSubmit={handleSubmit}>
            {step === 1 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="input-group">
                  <label>Restaurant Name *</label>
                  <input className="input" placeholder="The Spice Kitchen" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="input-group">
                  <label>Short Description</label>
                  <textarea className="input textarea" placeholder="Describe your cuisine, ambiance, or specialties..." value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} style={{ minHeight: 84 }} />
                </div>
                <div className="input-group">
                  <label>Cuisine Types (comma separated)</label>
                  <input className="input" placeholder="North Indian, Chinese, Continental" value={form.cuisine} onChange={e => setForm({ ...form, cuisine: e.target.value })} />
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  style={{ width: '100%', marginTop: 6 }}
                  onClick={() => { if (form.name) setStep(2); else toast.error('Restaurant name is required'); }}
                >
                  Continue <ArrowRight size={16} />
                </button>
              </div>
            )}

            {step === 2 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="grid-2" style={{ gap: 14 }}>
                  <div className="input-group">
                    <label>City *</label>
                    <input className="input" placeholder="Mumbai" value={form.address.city} onChange={e => setForm({ ...form, address: { ...form.address, city: e.target.value } })} required />
                  </div>
                  <div className="input-group">
                    <label>State</label>
                    <input className="input" placeholder="Maharashtra" value={form.address.state} onChange={e => setForm({ ...form, address: { ...form.address, state: e.target.value } })} />
                  </div>
                </div>
                <div className="input-group">
                  <label>Street Address</label>
                  <input className="input" placeholder="123, MG Road" value={form.address.street} onChange={e => setForm({ ...form, address: { ...form.address, street: e.target.value } })} />
                </div>
                <div className="grid-2" style={{ gap: 14 }}>
                  <div className="input-group">
                    <label>Contact Phone * (10 digits)</label>
                    <input className="input tabular" placeholder="9876543210" value={form.contact.phone} onChange={e => setForm({ ...form, contact: { ...form.contact, phone: e.target.value } })} required />
                  </div>
                  <div className="input-group">
                    <label>Pincode</label>
                    <input className="input mono" placeholder="400001" value={form.address.pincode} onChange={e => setForm({ ...form, address: { ...form.address, pincode: e.target.value } })} />
                  </div>
                </div>
                <div className="grid-2" style={{ gap: 14 }}>
                  <div className="input-group">
                    <label>GST Number (Optional)</label>
                    <input className="input mono" placeholder="22AAAAA0000A1Z5" value={form.gstNumber} onChange={e => setForm({ ...form, gstNumber: e.target.value })} />
                  </div>
                  <div className="input-group">
                    <label>FSSAI Number (Optional)</label>
                    <input className="input mono" placeholder="100XXXXXXXXXXX" value={form.fssaiNumber} onChange={e => setForm({ ...form, fssaiNumber: e.target.value })} />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                  <button type="button" className="btn btn-secondary btn-lg" style={{ flex: 1 }} onClick={() => setStep(1)}>
                    <ArrowLeft size={16} /> Back
                  </button>
                  <button type="button" className="btn btn-primary btn-lg" style={{ flex: 2 }} onClick={() => setStep(3)}>
                    Choose Plan <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {plans.map(p => {
                  const selected = form.plan === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => setForm({ ...form, plan: p.id })}
                      style={{
                        padding: 18, borderRadius: 'var(--radius-md)',
                        border: `1.5px solid ${selected ? 'var(--accent)' : 'var(--border-subtle)'}`,
                        background: selected ? 'var(--accent-glow)' : 'var(--bg-tertiary)',
                        cursor: 'pointer', transition: 'all var(--transition-fast)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 8 }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0 }}>{p.name}</h3>
                            {p.popular && <span className="badge" style={{ background: 'var(--gold-bg)', color: 'var(--gold-text)', borderColor: 'var(--gold-border)' }}>Popular</span>}
                          </div>
                          <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{p.desc}</p>
                        </div>
                        <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <span className="tabular" style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: '1.25rem' }}>{p.price}</span>
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{p.period}</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', marginTop: 10 }}>
                        {p.features.map((f, i) => (
                          <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                            <Check size={13} color="var(--success)" /> {f}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
                <div style={{
                  padding: '10px 14px', borderRadius: 'var(--radius-sm)',
                  background: 'var(--gold-bg)', border: '1px solid var(--gold-border)',
                  fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45
                }}>
                  No card is charged today. Paid plans start as a trial — configure live billing with your account manager or in Settings.
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                  <button type="button" className="btn btn-secondary btn-lg" style={{ flex: 1 }} onClick={() => setStep(2)}>
                    <ArrowLeft size={16} /> Back
                  </button>
                  <button type="submit" className="btn btn-primary btn-lg" style={{ flex: 2 }} disabled={loading}>
                    {loading ? <span className="resto-loader-sm" /> : (form.plan === 'basic' ? 'Launch Restaurant' : 'Start Free Trial & Launch')}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
