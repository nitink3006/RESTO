import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import PageLoader from '../components/PageLoader';
import { HiOutlineOfficeBuilding, HiOutlineCheckCircle, HiOutlineGlobeAlt, HiOutlineX, HiOutlineCheck, HiOutlineBan, HiOutlineExternalLink } from 'react-icons/hi';

function ManageModal({ restaurant, onClose, plans }) {
  const [plan, setPlan] = useState(restaurant.subscription?.plan || 'basic');
  const [isActive, setIsActive] = useState(restaurant.isActive);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await api.updateRestaurant(restaurant._id, {
        isActive, subscription: { ...(restaurant.subscription || {}), plan }
      });
      if (res.success) {
        toast.success(`${restaurant.name} updated to ${plans.find(p => p.planId === plan)?.label || 'Basic Plan'}!`);
        onClose(true);
      } else toast.error(res.message || 'Failed to update plan');
    } catch { toast.error('Error updating restaurant'); }
    finally { setSaving(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 640 }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Manage Restaurant</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>{restaurant.name}</p>
          </div>
          <button className="btn-icon sm" onClick={onClose}><HiOutlineX size={18} /></button>
        </div>

        <div className="grid-2" style={{ background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', padding: 16, marginBottom: 20, gap: 14 }}>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 3 }}>Owner</div>
            <div style={{ fontWeight: 600 }}>{restaurant.ownerId?.name}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{restaurant.ownerId?.email}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 3 }}>Contact</div>
            <div className="tabular" style={{ fontWeight: 600 }}>{restaurant.contact?.phone}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{restaurant.address?.city}, {restaurant.address?.state}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 3 }}>QR Menu Link</div>
            <a href={`/menu/${restaurant.slug}`} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', fontSize: '0.84rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              View Menu <HiOutlineExternalLink />
            </a>
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 3 }}>Cuisine</div>
            <div style={{ fontSize: '0.84rem' }}>{restaurant.cuisine?.join(', ') || '—'}</div>
          </div>
        </div>

        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>Account Status</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              onClick={() => setIsActive(true)}
              className="btn"
              style={{
                flex: 1, background: isActive ? 'var(--success-bg)' : 'var(--bg-tertiary)',
                color: isActive ? 'var(--success)' : 'var(--text-secondary)',
                borderColor: isActive ? 'var(--success)' : 'var(--border-subtle)'
              }}
            >
              <HiOutlineCheck size={16} /> Active
            </button>
            <button
              onClick={() => setIsActive(false)}
              className="btn"
              style={{
                flex: 1, background: !isActive ? 'var(--danger-bg)' : 'var(--bg-tertiary)',
                color: !isActive ? 'var(--danger)' : 'var(--text-secondary)',
                borderColor: !isActive ? 'var(--danger)' : 'var(--border-subtle)'
              }}
            >
              <HiOutlineBan size={16} /> Suspended
            </button>
          </div>
        </div>

        <div style={{ marginBottom: 22 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>Subscription Plan</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 10 }}>
            {plans.map(p => {
              const selected = plan === p.planId;
              return (
                <div
                  key={p.planId}
                  onClick={() => setPlan(p.planId)}
                  style={{
                    padding: 14, borderRadius: 'var(--radius-md)',
                    border: `1.5px solid ${selected ? p.color : 'var(--border-subtle)'}`,
                    background: selected ? `${p.color}14` : 'var(--bg-tertiary)',
                    cursor: 'pointer', transition: 'all var(--transition-fast)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <h4 style={{ fontSize: '0.96rem', fontWeight: 700 }}>{p.label}</h4>
                    {selected && <HiOutlineCheckCircle size={18} color={p.color} />}
                  </div>
                  <div className="tabular" style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>{p.price}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary btn-lg" style={{ flex: '1 1 120px' }} onClick={onClose}>Cancel</button>
          <button className="btn btn-primary btn-lg" style={{ flex: '2 1 180px' }} onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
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
      const [res, plansRes] = await Promise.all([api.getAllRestaurants(), api.getPlans()]);
      if (res.success) setRestaurants(res.data);
      if (plansRes.success) setPlans(plansRes.data);
    } catch { toast.error('Failed to load data'); }
    finally { setLoading(false); }
  };

  if (loading) return <PageLoader sublabel="Loading client restaurants..." />;

  const hqs = restaurants.filter(r => !r.hqId);
  const activeRestaurants = hqs.filter(r => r.isActive).length;

  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <div>
          <h1 className="page-title">Platform Administration</h1>
          <p className="page-subtitle">Manage all registered RestoOS client brands, branches, and subscriptions.</p>
        </div>
      </div>

      <div className="grid-3" style={{ marginBottom: 22 }}>
        {[
          { label: 'Total Brands', value: hqs.length, icon: <HiOutlineOfficeBuilding size={20} />, color: 'var(--success)', bg: 'var(--success-bg)' },
          { label: 'Active Brands', value: activeRestaurants, icon: <HiOutlineCheckCircle size={20} />, color: 'var(--info)', bg: 'var(--info-bg)' },
          { label: 'Total Outlets', value: restaurants.length, icon: <HiOutlineGlobeAlt size={20} />, color: 'var(--warning)', bg: 'var(--warning-bg)' },
        ].map((s, i) => (
          <div key={i} className="stat-card">
            <div className="stat-header">
              <span className="stat-label">{s.label}</span>
              <div className="stat-icon" style={{ background: s.bg, color: s.color }}>{s.icon}</div>
            </div>
            <div className="stat-value">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <div className="card-header">
          <h3 className="section-title">Registered Restaurants</h3>
        </div>
        {restaurants.length === 0 ? (
          <div className="empty-state">No restaurants registered yet.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Restaurant</th>
                  <th>Owner</th>
                  <th>Contact & City</th>
                  <th>Status & Plan</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {hqs.map(hq => {
                  const branches = restaurants.filter(r => r.hqId === hq._id);
                  const isHQ = branches.length > 0;
                  return (
                    <React.Fragment key={hq._id}>
                      <tr>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                            <span style={{ fontWeight: 700 }}>{hq.name}</span>
                            <span className={`badge ${isHQ ? 'badge-info' : 'badge-success'}`}>{isHQ ? 'HQ' : 'Standalone'}</span>
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{hq.cuisine?.join(', ')}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{hq.ownerId?.name || 'N/A'}</div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{hq.ownerId?.email || 'N/A'}</div>
                        </td>
                        <td>
                          <div className="tabular">{hq.contact?.phone || 'N/A'}</div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{hq.address?.city || 'N/A'}</div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <span className={`badge ${hq.isActive ? 'badge-success' : 'badge-danger'}`}>{hq.isActive ? 'Active' : 'Suspended'}</span>
                            <span className="badge badge-neutral">{hq.subscription?.plan ? plans.find(p => p.planId === hq.subscription.plan)?.label : 'Basic Plan'}</span>
                          </div>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button className="btn btn-secondary btn-sm" onClick={() => setManagingRestaurant(hq)}>Manage</button>
                        </td>
                      </tr>
                      {branches.map(b => (
                        <tr key={b._id} style={{ background: 'var(--bg-tertiary)' }}>
                          <td style={{ paddingLeft: 34 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ color: 'var(--text-muted)' }}>↳</span>
                              <span style={{ fontWeight: 600 }}>{b.name}</span>
                              <span className="badge badge-neutral">Branch</span>
                            </div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 500 }}>{b.ownerId?.name || 'N/A'}</div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{b.ownerId?.email || 'N/A'}</div>
                          </td>
                          <td>
                            <div className="tabular">{b.contact?.phone || 'N/A'}</div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{b.address?.city || 'N/A'}</div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <span className={`badge ${b.isActive ? 'badge-success' : 'badge-danger'}`}>{b.isActive ? 'Active' : 'Suspended'}</span>
                              <span className="badge badge-neutral">{b.subscription?.plan ? plans.find(p => p.planId === b.subscription.plan)?.label : 'Basic Plan'}</span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button className="btn btn-secondary btn-sm" onClick={() => setManagingRestaurant(b)}>Manage</button>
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
          onClose={(refresh) => { setManagingRestaurant(null); if (refresh) loadData(); }}
        />
      )}
    </div>
  );
}
