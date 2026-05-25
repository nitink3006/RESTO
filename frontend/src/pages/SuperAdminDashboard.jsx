import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlineOfficeBuilding, HiOutlineCheckCircle, HiOutlineGlobeAlt, HiOutlineX, HiOutlineCheck, HiOutlineBan, HiOutlineExternalLink } from 'react-icons/hi';
function ManageModal({ restaurant, onClose, plans }) {
  const [plan, setPlan] = useState(restaurant.subscription?.plan || 'basic');
  const [isActive, setIsActive] = useState(restaurant.isActive);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updateData = {
        isActive,
        subscription: { ...(restaurant.subscription || {}), plan }
      };
      const res = await api.updateRestaurant(restaurant._id, updateData);
      if (res.success) {
        toast.success(`✅ ${restaurant.name} updated to ${plans.find(p => p.planId === plan)?.label || 'Basic Plan'}!`);
        onClose(true);
      } else {
        toast.error(res.message || 'Failed to update plan');
      }
    } catch (e) {
      toast.error('Error updating restaurant');
    } finally {
      setSaving(false);
    }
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
          <div style={{ marginTop: 24 }}>
            <label style={{ display: 'block', marginBottom: 12, fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Subscription Plan</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
              {plans.map(p => (
                <div
                  key={p.planId}
                  style={{
                    padding: '16px', borderRadius: 16, border: `2px solid ${plan === p.planId ? p.color : 'var(--glass-border)'}`,
                    background: plan === p.planId ? `${p.color}11` : 'var(--bg-tertiary)',
                    cursor: 'pointer', transition: 'all 0.2s'
                  }}
                  onClick={() => setPlan(p.planId)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>{p.label}</h3>
                    {plan === p.planId && <HiOutlineCheckCircle size={20} color={p.color} />}
                  </div>
                  <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{p.price}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Save */}
          <div style={{ display: 'flex', gap: 10, marginTop: 28 }}>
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
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [managingRestaurant, setManagingRestaurant] = useState(null);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [res, plansRes] = await Promise.all([
        api.getAllRestaurants(),
        api.getPlans()
      ]);
      if (res.success) setRestaurants(res.data);
      if (plansRes.success) setPlans(plansRes.data);
    } catch (e) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleModalClose = (refresh) => {
    setManagingRestaurant(null);
    if (refresh) loadData();
  };

  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="animate-spin" style={{ width: 40, height: 40, border: '3px solid var(--glass-border)', borderTop: '3px solid var(--accent)', borderRadius: '50%' }} /></div>;

  const hqs = restaurants.filter(r => !r.hqId);
  
  const totalRestaurants = hqs.length;
  const activeRestaurants = hqs.filter(r => r.isActive).length;

  const statCards = [
    { label: 'Total Clients / Brands', value: totalRestaurants, icon: <HiOutlineOfficeBuilding />, color: '#00e676', bg: 'rgba(0,230,118,0.1)' },
    { label: 'Active Clients', value: activeRestaurants, icon: <HiOutlineCheckCircle />, color: '#00b0ff', bg: 'rgba(0,176,255,0.1)' },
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
                {hqs.map(hq => {
                  const branches = restaurants.filter(r => r.hqId === hq._id);
                  const isHQ = branches.length > 0;
                  
                  return (
                    <React.Fragment key={hq._id}>
                      {/* Parent HQ/Standalone Row */}
                      <tr style={{ borderBottom: '1px solid var(--glass-border)', background: isHQ ? 'var(--bg-tertiary)' : 'transparent' }}
                        onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-tertiary)'}
                        onMouseLeave={e => e.currentTarget.style.background = isHQ ? 'var(--bg-tertiary)' : 'transparent'}>
                        <td style={{ padding: 16 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <div style={{ fontWeight: 700, fontSize: '1rem' }}>{hq.name}</div>
                            {isHQ ? (
                              <span className="badge" style={{ background: 'rgba(108,92,231,0.1)', color: '#6c5ce7', fontSize: '0.65rem' }}>HQ (Multi-branch)</span>
                            ) : (
                              <span className="badge" style={{ background: 'rgba(0,184,148,0.1)', color: '#00b894', fontSize: '0.65rem' }}>Standalone</span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{hq.cuisine?.join(', ')}</div>
                        </td>
                        <td style={{ padding: 16 }}>
                          <div style={{ fontWeight: 600 }}>{hq.ownerId?.name || 'N/A'}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{hq.ownerId?.email || 'N/A'}</div>
                        </td>
                        <td style={{ padding: 16 }}>
                          <div>{hq.contact?.phone || 'N/A'}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{hq.address?.city || 'N/A'}</div>
                        </td>
                        <td style={{ padding: 16 }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'flex-start' }}>
                            <span className={`badge ${hq.isActive ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: '0.72rem' }}>
                              {hq.isActive ? 'Active' : 'Suspended'}
                            </span>
                            <span className="badge" style={{ background: 'var(--glass-bg)', color: 'var(--text-secondary)', fontSize: '0.72rem', border: '1px solid var(--glass-border)' }}>
                              {hq.subscription?.plan ? plans.find(p => p.planId === hq.subscription.plan)?.label : 'Basic Plan'}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: 16 }}>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              className="btn btn-primary"
                              style={{ padding: '7px 14px', fontSize: '0.8rem' }}
                              onClick={() => setManagingRestaurant(hq)}
                            >
                              Manage
                            </button>
                          </div>
                        </td>
                      </tr>
                      
                      {/* Child Branch Rows */}
                      {branches.map(b => (
                        <tr key={b._id} style={{ borderBottom: '1px solid var(--glass-border)', background: 'rgba(9, 132, 227, 0.03)' }}>
                          <td style={{ padding: '12px 16px', paddingLeft: 40 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                              <span style={{ color: 'var(--text-muted)', fontWeight: 300, fontSize: '1.2rem', marginTop: -4 }}>↳</span>
                              <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{b.name}</div>
                              <span className="badge" style={{ background: 'rgba(9,132,227,0.1)', color: '#0984e3', fontSize: '0.65rem' }}>Branch</span>
                            </div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{b.cuisine?.join(', ')}</div>
                          </td>
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ fontWeight: 600 }}>{b.ownerId?.name || 'N/A'}</div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{b.ownerId?.email || 'N/A'}</div>
                          </td>
                          <td style={{ padding: '12px 16px' }}>
                            <div>{b.contact?.phone || 'N/A'}</div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{b.address?.city || 'N/A'}</div>
                          </td>
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'flex-start' }}>
                              <span className={`badge ${b.isActive ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: '0.72rem' }}>
                                {b.isActive ? 'Active' : 'Suspended'}
                              </span>
                              <span className="badge" style={{ background: 'var(--glass-bg)', color: 'var(--text-secondary)', fontSize: '0.72rem', border: '1px solid var(--glass-border)' }}>
                                {b.subscription?.plan ? plans.find(p => p.planId === b.subscription.plan)?.label : 'Basic Plan'}
                              </span>
                            </div>
                          </td>
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ display: 'flex', gap: 8 }}>
                              <button
                                className="btn btn-primary"
                                style={{ padding: '7px 14px', fontSize: '0.8rem' }}
                                onClick={() => setManagingRestaurant(b)}
                              >
                                Manage
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {managingRestaurant && (
        <ManageModal
          restaurant={managingRestaurant}
          plans={plans}
          onClose={(refresh) => handleModalClose(refresh)}
        />
      )}
    </div>
  );
}
