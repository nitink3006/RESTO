import { useState, useEffect } from 'react';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlineOfficeBuilding, HiOutlineCheckCircle, HiOutlineGlobeAlt, HiOutlineX, HiOutlineCheck, HiOutlineBan, HiOutlineExternalLink } from 'react-icons/hi';

const PLANS = [
  { id: 'free', label: 'Free Plan', price: '₹0/mo', features: ['1 Restaurant', 'Up to 10 Tables', 'Basic Menu', 'QR Menu'], color: '#888' },
  { id: 'starter', label: 'Starter', price: '₹999/mo', features: ['1 Restaurant', 'Up to 25 Tables', 'Full Menu + Images', 'Analytics', 'Email Support'], color: '#0984e3' },
  { id: 'pro', label: 'Pro', price: '₹2499/mo', features: ['Up to 3 Outlets', 'Unlimited Tables', 'Advanced Analytics', 'Staff App', 'Priority Support', 'Custom Branding'], color: '#6c5ce7' },
  { id: 'enterprise', label: 'Enterprise', price: 'Custom', features: ['Unlimited Outlets', 'White Label', 'Dedicated Server', 'API Access', '24/7 Support'], color: '#e17055' },
];

function ManageModal({ restaurant, onClose }) {
  const [plan, setPlan] = useState(restaurant._plan || 'free');
  const [isActive, setIsActive] = useState(restaurant.isActive);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    // In a real system, this would call a backend endpoint to update the plan & status.
    // For now we simulate it with a short delay.
    await new Promise(r => setTimeout(r, 800));
    setSaving(false);
    toast.success(`✅ ${restaurant.name} updated to ${PLANS.find(p => p.id === plan)?.label}!`);
    onClose(true);
  };

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        style={{ background: 'var(--bg-secondary)', borderRadius: 20, padding: 0, maxWidth: 680, width: '100%', maxHeight: '92vh', overflowY: 'auto', boxShadow: '0 32px 80px rgba(0,0,0,0.35)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ padding: '24px 28px', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 2 }}>Manage Restaurant</h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{restaurant.name}</p>
          </div>
          <button className="btn btn-ghost" style={{ padding: 8, borderRadius: 10 }} onClick={onClose}><HiOutlineX size={20} /></button>
        </div>

        <div style={{ padding: 28 }}>
          {/* Restaurant Info */}
          <div style={{ background: 'var(--bg-tertiary)', borderRadius: 14, padding: 18, marginBottom: 24, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 3 }}>Owner</div>
              <div style={{ fontWeight: 600 }}>{restaurant.ownerId?.name}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{restaurant.ownerId?.email}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 3 }}>Contact</div>
              <div style={{ fontWeight: 600 }}>{restaurant.contact?.phone}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{restaurant.address?.city}, {restaurant.address?.state}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 3 }}>QR Menu Link</div>
              <a href={`/menu/${restaurant.slug}`} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', fontSize: '0.85rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                View Menu <HiOutlineExternalLink />
              </a>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 3 }}>Cuisine</div>
              <div style={{ fontSize: '0.85rem' }}>{restaurant.cuisine?.join(', ')}</div>
            </div>
          </div>

          {/* Account Status Toggle */}
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontWeight: 700, marginBottom: 12 }}>Account Status</div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => setIsActive(true)}
                style={{ flex: 1, padding: '12px', borderRadius: 12, border: `2px solid ${isActive ? '#00b894' : 'var(--glass-border)'}`, background: isActive ? 'rgba(0,184,148,0.1)' : 'transparent', color: isActive ? '#00b894' : 'var(--text-secondary)', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, transition: 'all 0.2s' }}
              >
                <HiOutlineCheck /> Active
              </button>
              <button
                onClick={() => setIsActive(false)}
                style={{ flex: 1, padding: '12px', borderRadius: 12, border: `2px solid ${!isActive ? '#d63031' : 'var(--glass-border)'}`, background: !isActive ? 'rgba(214,48,49,0.1)' : 'transparent', color: !isActive ? '#d63031' : 'var(--text-secondary)', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, transition: 'all 0.2s' }}
              >
                <HiOutlineBan /> Suspended
              </button>
            </div>
          </div>

          {/* Plan Selection */}
          <div style={{ marginBottom: 28 }}>
            <div style={{ fontWeight: 700, marginBottom: 12 }}>Subscription Plan</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {PLANS.map(p => (
                <div
                  key={p.id}
                  onClick={() => setPlan(p.id)}
                  style={{ border: `2px solid ${plan === p.id ? p.color : 'var(--glass-border)'}`, borderRadius: 14, padding: 16, cursor: 'pointer', background: plan === p.id ? `${p.color}12` : 'var(--bg-tertiary)', transition: 'all 0.2s' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontWeight: 700, color: p.color }}>{p.label}</span>
                    {plan === p.id && <span style={{ background: p.color, color: '#fff', borderRadius: 20, padding: '2px 8px', fontSize: '0.7rem', fontWeight: 700 }}>Selected</span>}
                  </div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 10 }}>{p.price}</div>
                  <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {p.features.map(f => (
                      <li key={f} style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <HiOutlineCheck style={{ color: p.color, flexShrink: 0 }} /> {f}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Save */}
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-secondary btn-lg" style={{ flex: 1 }} onClick={onClose}>Cancel</button>
            <button className="btn btn-primary btn-lg" style={{ flex: 2 }} onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : '💾 Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SuperAdminDashboard() {
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [managingRestaurant, setManagingRestaurant] = useState(null);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const res = await api.getAllRestaurants();
      if (res.success) setRestaurants(res.data);
      else toast.error(res.message || 'Failed to load restaurants');
    } catch (e) {
      toast.error('Error fetching data');
    } finally {
      setLoading(false);
    }
  };

  const handleModalClose = (refresh) => {
    setManagingRestaurant(null);
    if (refresh) loadData();
  };

  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="animate-spin" style={{ width: 40, height: 40, border: '3px solid var(--glass-border)', borderTop: '3px solid var(--accent)', borderRadius: '50%' }} /></div>;

  const totalRestaurants = restaurants.length;
  const activeRestaurants = restaurants.filter(r => r.isActive).length;

  const statCards = [
    { label: 'Total Restaurants', value: totalRestaurants, icon: <HiOutlineOfficeBuilding />, color: '#00e676', bg: 'rgba(0,230,118,0.1)' },
    { label: 'Active Properties', value: activeRestaurants, icon: <HiOutlineCheckCircle />, color: '#00b0ff', bg: 'rgba(0,176,255,0.1)' },
    { label: 'System Reach', value: 'Global', icon: <HiOutlineGlobeAlt />, color: '#ffc107', bg: 'rgba(255,193,7,0.1)' },
  ];

  return (
    <div className="animate-fadeIn">
      <h1 className="page-title">Super Admin Dashboard</h1>
      <p className="page-subtitle">Manage all RestoOS client restaurants from here.</p>

      {/* Stat Cards */}
      <div className="grid-3" style={{ marginBottom: 32 }}>
        {statCards.map((s, i) => (
          <div key={i} className="stat-card">
            <div className="stat-icon" style={{ background: s.bg, color: s.color }}>{s.icon}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Restaurant List */}
      <div className="glass-card" style={{ padding: 24 }}>
        <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: 20 }}>Registered Restaurants</h3>
        {restaurants.length === 0 ? (
          <div className="empty-state">No restaurants found.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--glass-border)' }}>
                  {['Restaurant Name', 'Owner Details', 'Contact & City', 'Status & Plan', 'Actions'].map(h => (
                    <th key={h} style={{ padding: '12px 16px', color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {restaurants.map(r => (
                  <tr key={r._id} style={{ borderBottom: '1px solid var(--glass-border)' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-tertiary)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                    <td style={{ padding: 16 }}>
                      <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 3 }}>{r.name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{r.cuisine?.join(', ')}</div>
                    </td>
                    <td style={{ padding: 16 }}>
                      <div style={{ fontWeight: 600 }}>{r.ownerId?.name || 'N/A'}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{r.ownerId?.email || 'N/A'}</div>
                    </td>
                    <td style={{ padding: 16 }}>
                      <div>{r.contact?.phone || 'N/A'}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{r.address?.city || 'N/A'}</div>
                    </td>
                    <td style={{ padding: 16 }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'flex-start' }}>
                        <span className={`badge ${r.isActive ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: '0.72rem' }}>
                          {r.isActive ? 'Active' : 'Suspended'}
                        </span>
                        <span className="badge" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-secondary)', fontSize: '0.72rem', border: '1px solid var(--glass-border)' }}>
                          {r._plan ? PLANS.find(p => p.id === r._plan)?.label : 'Free Plan'}
                        </span>
                      </div>
                    </td>
                    <td style={{ padding: 16 }}>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <a href={`/menu/${r.slug}`} target="_blank" rel="noreferrer" className="btn btn-ghost" style={{ padding: '7px 12px', fontSize: '0.8rem', border: '1px solid var(--glass-border)' }}>
                          View Menu
                        </a>
                        <button
                          className="btn btn-primary"
                          style={{ padding: '7px 14px', fontSize: '0.8rem' }}
                          onClick={() => setManagingRestaurant(r)}
                        >
                          Manage
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Manage Modal */}
      {managingRestaurant && <ManageModal restaurant={managingRestaurant} onClose={handleModalClose} />}
    </div>
  );
}
