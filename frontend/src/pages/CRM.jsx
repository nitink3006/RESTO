import { useState, useEffect } from 'react';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { useBranch } from '../context/BranchContext';
import { HiOutlineSearch, HiOutlineInformationCircle, HiOutlineX } from 'react-icons/hi';
import { Users, Award } from 'lucide-react';
import Pagination from '../components/Pagination';
import PageLoader from '../components/PageLoader';

const tierColors = {
  Bronze: { bg: 'rgba(180, 106, 40, 0.12)', color: '#b46a28', border: 'rgba(180, 106, 40, 0.25)' },
  Silver: { bg: 'rgba(100, 116, 139, 0.12)', color: '#64748b', border: 'rgba(100, 116, 139, 0.25)' },
  Gold: { bg: 'rgba(217, 119, 6, 0.12)', color: '#d97706', border: 'rgba(217, 119, 6, 0.28)' },
  Platinum: { bg: 'rgba(79, 70, 229, 0.12)', color: '#4f46e5', border: 'rgba(79, 70, 229, 0.28)' }
};

const rfmColors = {
  champion: 'badge-success',
  loyal: 'badge-info',
  potential: 'badge-warning',
  new: 'badge-accent',
  at_risk: 'badge-danger',
  lost: 'badge-neutral',
  unknown: 'badge-neutral'
};

export default function CRM() {
  const { activeBranch } = useBranch();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerOrders, setCustomerOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState(null);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const filteredCustomers = customers.filter(c =>
    (c.name && c.name.toLowerCase().includes(search.toLowerCase())) ||
    (c.phone && c.phone.includes(search))
  );
  const paginatedCustomers = filteredCustomers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  useEffect(() => { if (activeBranch?._id) loadCRM(); }, [activeBranch]);

  const loadCRM = async () => {
    try {
      const res = await api.getCustomers(activeBranch._id);
      if (res.success) setCustomers(res.data.customers || []);
    } catch { toast.error('Failed to load CRM data'); }
    finally { setLoading(false); }
  };

  const handleSelectCustomer = async (c) => {
    setSelectedCustomer(c);
    setLoadingOrders(true);
    try {
      const res = await api.getCustomerOrders(c._id);
      if (res.success) setCustomerOrders(res.data || []);
      else toast.error('Failed to load orders: ' + res.message);
    } catch { toast.error('Network error loading orders'); }
    finally { setLoadingOrders(false); }
  };

  if (loading) return <PageLoader sublabel="Loading customer CRM..." />;

  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <div>
          <h1 className="page-title">Customer CRM & Loyalty</h1>
          <p className="page-subtitle">Track guest lifetime value, loyalty tiers, and RFM segments.</p>
        </div>
      </div>

      {/* Tier Guide */}
      <div className="glass-card" style={{ padding: 18, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>
          <Award size={16} color="var(--accent)" /> Loyalty Tier Thresholds
        </div>
        <div className="kpi-grid-4" style={{ gap: 10 }}>
          {[
            { name: 'Bronze', desc: 'Default tier · ₹0 – ₹3,000 spend' },
            { name: 'Silver', desc: 'Unlocked at ₹3,000+ spend' },
            { name: 'Gold', desc: 'Unlocked at ₹8,000+ spend' },
            { name: 'Platinum', desc: 'Unlocked at ₹15,000+ spend' },
          ].map(t => (
            <div key={t.name} style={{
              background: tierColors[t.name].bg, color: tierColors[t.name].color,
              border: `1px solid ${tierColors[t.name].border}`,
              padding: '10px 14px', borderRadius: 'var(--radius-sm)'
            }}>
              <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{t.name}</div>
              <div style={{ fontSize: '0.74rem', opacity: 0.9, marginTop: 2 }}>{t.desc}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <div className="card-header">
          <h3 className="section-title"><Users size={17} color="var(--text-muted)" /> Customers <span className="badge badge-neutral tabular">{filteredCustomers.length}</span></h3>
          <div className="search-wrap" style={{ flex: '1 1 220px', maxWidth: 320 }}>
            <span className="search-icon"><HiOutlineSearch size={16} /></span>
            <input className="input" placeholder="Search name or phone..." value={search} onChange={e => { setSearch(e.target.value); setCurrentPage(1); }} />
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Order Value</th>
                <th>Tier & Segment</th>
                <th>Preferences</th>
                <th style={{ textAlign: 'right' }}>Profile</th>
              </tr>
            </thead>
            <tbody>
              {paginatedCustomers.length === 0 ? (
                <tr><td colSpan="5" style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)' }}>No customers match your search.</td></tr>
              ) : paginatedCustomers.map(c => (
                <tr key={c._id}>
                  <td>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.name || 'Unknown'}</div>
                    <div className="tabular" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{c.phone || '—'}</div>
                  </td>
                  <td>
                    <div className="tabular" style={{ fontWeight: 700, color: 'var(--success)' }}>₹{c.totalSpent?.toFixed(0) || 0}</div>
                    <div className="tabular" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{c.totalOrders || 0} orders</div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 4 }}>
                      <span className="badge" style={{ background: (tierColors[c.loyaltyTier] || tierColors.Bronze).bg, color: (tierColors[c.loyaltyTier] || tierColors.Bronze).color }}>
                        {c.loyaltyTier || 'Bronze'}
                      </span>
                      <span className={`badge ${rfmColors[c.rfmSegment] || 'badge-neutral'}`} style={{ textTransform: 'uppercase' }}>
                        {c.rfmSegment ? c.rfmSegment.replace('_', ' ') : 'NEW'}
                      </span>
                    </div>
                    <div className="tabular" style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent)' }}>{c.loyaltyPoints || 0} pts</div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {c.preferences?.isVeg !== null && c.preferences?.isVeg !== undefined && (
                        <span className={`badge ${c.preferences.isVeg ? 'badge-veg' : 'badge-nonveg'}`}>{c.preferences.isVeg ? 'Veg' : 'Non-Veg'}</span>
                      )}
                      {c.preferences?.spiceLevel && <span className="badge badge-neutral">{c.preferences.spiceLevel}</span>}
                      <span className={`badge ${c.marketingOptIn ? 'badge-success' : 'badge-danger'}`}>
                        {c.marketingOptIn ? 'Opted In' : 'Opted Out'}
                      </span>
                    </div>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => handleSelectCustomer(c)}>View Details</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={currentPage} totalItems={filteredCustomers.length} itemsPerPage={itemsPerPage} onPageChange={setCurrentPage} />
      </div>

      {selectedCustomer && (
        <div className="modal-overlay" onClick={() => setSelectedCustomer(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">{selectedCustomer.name || 'Customer Profile'}</h3>
                <p className="tabular" style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>{selectedCustomer.phone || '—'}</p>
              </div>
              <button className="btn-icon sm" onClick={() => setSelectedCustomer(null)}><HiOutlineX size={18} /></button>
            </div>

            <div className="grid-2" style={{ gap: 14, marginBottom: 16 }}>
              <div style={{ padding: 14, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 8 }}>Personal Info</div>
                {selectedCustomer.email && <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 4 }}>{selectedCustomer.email}</div>}
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 3 }}>
                  Birthday: <strong>{selectedCustomer.dob ? new Date(selectedCustomer.dob).toLocaleDateString() : 'Not set'}</strong>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Anniversary: <strong>{selectedCustomer.anniversary ? new Date(selectedCustomer.anniversary).toLocaleDateString() : 'Not set'}</strong>
                </div>
              </div>
              <div style={{ padding: 14, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 8 }}>Loyalty Status</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: 5 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Tier</span><strong>{selectedCustomer.loyaltyTier || 'Bronze'}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: 5 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Points</span><strong className="tabular text-accent">{selectedCustomer.loyaltyPoints || 0} pts</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Segment</span>
                  <strong style={{ textTransform: 'uppercase', fontSize: '0.76rem' }}>{selectedCustomer.rfmSegment?.replace('_', ' ') || 'NEW'}</strong>
                </div>
              </div>
            </div>

            <div style={{ padding: 16, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', marginBottom: 16 }}>
              <div className="grid-3" style={{ textAlign: 'center', gap: 12 }}>
                <div>
                  <div className="tabular" style={{ fontSize: '1.4rem', fontWeight: 800 }}>{selectedCustomer.totalOrders || 0}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Total Orders</div>
                </div>
                <div>
                  <div className="tabular text-success" style={{ fontSize: '1.4rem', fontWeight: 800 }}>₹{selectedCustomer.totalSpent?.toFixed(0) || 0}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Lifetime Spend</div>
                </div>
                <div>
                  <div className="tabular text-info" style={{ fontSize: '1.4rem', fontWeight: 800 }}>
                    ₹{selectedCustomer.totalOrders ? (selectedCustomer.totalSpent / selectedCustomer.totalOrders).toFixed(0) : 0}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Avg Order</div>
                </div>
              </div>
            </div>

            {selectedCustomer.preferences?.favoriteItems?.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 8 }}>Favorite Dishes</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {selectedCustomer.preferences.favoriteItems.map(item => (
                    <span key={item._id || item} className="badge badge-neutral">{item.name || 'Menu Item'}</span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 8 }}>Recent Orders</div>
              {loadingOrders ? (
                <div className="flex-center" style={{ padding: 20 }}><div className="resto-loader" /></div>
              ) : customerOrders.length === 0 ? (
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', textAlign: 'center', padding: 16 }}>No orders found.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
                  {customerOrders.map(order => (
                    <div
                      key={order._id}
                      onClick={() => setSelectedInvoiceOrder(order)}
                      className="clickable"
                      style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        padding: '10px 14px', background: 'var(--bg-tertiary)',
                        borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)'
                      }}
                    >
                      <div>
                        <div className="mono" style={{ fontSize: '0.84rem', fontWeight: 700 }}>{order.orderNumber?.startsWith('ORD-') ? order.orderNumber : `Order #${order.orderNumber}`}</div>
                        <div className="tabular" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{new Date(order.createdAt).toLocaleString()}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div className="tabular text-success" style={{ fontSize: '0.86rem', fontWeight: 700 }}>₹{order.total?.toFixed(0)}</div>
                        <span className={`badge ${order.status === 'completed' ? 'badge-success' : 'badge-warning'}`} style={{ textTransform: 'uppercase', fontSize: '0.64rem' }}>{order.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {selectedInvoiceOrder && (
        <div className="modal-overlay" style={{ zIndex: 1100 }} onClick={() => setSelectedInvoiceOrder(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title mono">{selectedInvoiceOrder.orderNumber?.startsWith('ORD-') ? selectedInvoiceOrder.orderNumber : `Order #${selectedInvoiceOrder.orderNumber}`}</h3>
                <p className="tabular" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>{new Date(selectedInvoiceOrder.createdAt).toLocaleString('en-IN')}</p>
              </div>
              <button className="btn-icon sm" onClick={() => setSelectedInvoiceOrder(null)}><HiOutlineX size={18} /></button>
            </div>
            <div style={{ marginBottom: 14 }}>
              {selectedInvoiceOrder.items?.length > 0 ? selectedInvoiceOrder.items.map((item, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: i < selectedInvoiceOrder.items.length - 1 ? '1px solid var(--border-subtle)' : 'none' }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} />
                    <span style={{ fontWeight: 500, fontSize: '0.86rem' }}>{item.name} ×{item.quantity}</span>
                  </div>
                  <span className="tabular" style={{ fontWeight: 600 }}>₹{((item.price || 0) * (item.quantity || 1)).toFixed(0)}</span>
                </div>
              )) : <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem', textAlign: 'center', padding: 12 }}>Item details unavailable.</div>}
            </div>
            <div style={{ padding: 14, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: 'var(--text-secondary)' }}>Subtotal</span><span className="tabular">₹{selectedInvoiceOrder.subtotal?.toFixed(0)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: 'var(--text-secondary)' }}>Tax</span><span className="tabular">₹{selectedInvoiceOrder.taxAmount?.toFixed(0)}</span></div>
              {selectedInvoiceOrder.discount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, color: 'var(--success)' }}><span>Discount</span><span className="tabular">-₹{selectedInvoiceOrder.discount?.toFixed(0)}</span></div>}
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid var(--border-default)', fontWeight: 800, fontSize: '1.05rem' }}>
                <span>Total</span><span className="tabular text-accent">₹{selectedInvoiceOrder.total?.toFixed(0)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
