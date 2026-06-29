import { useState, useEffect } from 'react';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { HiOutlineSearch, HiOutlineInformationCircle } from 'react-icons/hi';
import Pagination from '../components/Pagination';

const tierColors = {
  Bronze: { bg: 'rgba(205, 127, 50, 0.15)', color: '#b06a22' },
  Silver: { bg: 'rgba(192, 192, 192, 0.2)', color: '#7b8794' },
  Gold: { bg: 'rgba(255, 215, 0, 0.15)', color: '#d4af37' },
  Platinum: { bg: 'rgba(229, 228, 226, 0.2)', color: '#64748b' }
};

const rfmColors = {
  champion: { bg: 'var(--success-bg)', color: 'var(--success)' },
  loyal: { bg: 'rgba(99, 102, 241, 0.1)', color: '#6366f1' },
  potential: { bg: 'var(--warning-bg)', color: 'var(--warning)' },
  new: { bg: 'var(--accent-glow)', color: 'var(--accent)' },
  at_risk: { bg: 'var(--danger-bg)', color: 'var(--danger)' },
  lost: { bg: 'var(--bg-secondary)', color: 'var(--text-muted)' },
  unknown: { bg: 'var(--bg-secondary)', color: 'var(--text-muted)' }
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

  useEffect(() => {
    if (activeBranch?._id) loadCRM();
  }, [activeBranch]);

  const loadCRM = async () => {
    try {
      const res = await api.getCustomers(activeBranch._id);
      if (res.success) {
        setCustomers(res.data.customers || []);
      }
    } catch (err) {
      toast.error('Failed to load CRM data');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCustomer = async (c) => {
    setSelectedCustomer(c);
    setLoadingOrders(true);
    try {
      const res = await api.getCustomerOrders(c._id);
      console.log('Customer orders API response:', res);
      if (res.success) {
        setCustomerOrders(res.data || []);
      } else {
        toast.error('Failed to load orders: ' + res.message);
      }
    } catch (err) {
      console.error('Customer orders API error:', err);
      toast.error('Network error loading orders');
    } finally {
      setLoadingOrders(false);
    }
  };

  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="resto-loader"></div></div>;

  return (
    <div className="animate-fadeIn">
      <div style={{ marginBottom: 24 }}>
        <h1 className="page-title">Customer CRM & Loyalty</h1>
        <p style={{ color: 'var(--text-secondary)' }}>View your top customers and their loyalty points.</p>
      </div>

      <div style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--glass-border-dark)', borderRadius: 12, padding: '16px 20px', marginBottom: 24 }}>
        <h3 style={{ fontSize: '0.9rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 12px 0' }}>
          <HiOutlineInformationCircle size={18} color="var(--accent)" />
          How Loyalty Tiers Work?
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <div style={{ background: tierColors.Bronze.bg, color: tierColors.Bronze.color, padding: '10px 14px', borderRadius: 8, fontSize: '0.8rem' }}>
            <strong style={{ display: 'block', marginBottom: 4 }}>Bronze Tier (Base)</strong>
            Default tier for new customers. (₹0 - ₹3,000 spend)
          </div>
          <div style={{ background: tierColors.Silver.bg, color: tierColors.Silver.color, padding: '10px 14px', borderRadius: 8, fontSize: '0.8rem' }}>
            <strong style={{ display: 'block', marginBottom: 4 }}>Silver Tier (₹3k+)</strong>
            Unlocked after spending ₹3,000 cumulatively.
          </div>
          <div style={{ background: tierColors.Gold.bg, color: tierColors.Gold.color, padding: '10px 14px', borderRadius: 8, fontSize: '0.8rem' }}>
            <strong style={{ display: 'block', marginBottom: 4 }}>Gold Tier (₹8k+)</strong>
            Unlocked after spending ₹8,000 cumulatively.
          </div>
          <div style={{ background: tierColors.Platinum.bg, color: tierColors.Platinum.color, padding: '10px 14px', borderRadius: 8, fontSize: '0.8rem' }}>
            <strong style={{ display: 'block', marginBottom: 4 }}>Platinum Tier (₹15k+)</strong>
            Unlocked after spending ₹15,000 cumulatively.
          </div>
        </div>
      </div>

      <div className="glass-card" style={{ overflow: 'hidden', marginBottom: 32 }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--glass-border)', background: 'var(--bg-tertiary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            👥 Top Customers <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>({filteredCustomers.length})</span>
          </h3>
          <div style={{ position: 'relative', minWidth: 250 }}>
            <HiOutlineSearch style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input 
              className="input" 
              placeholder="Search by name or phone..." 
              value={search} 
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }} 
              style={{ paddingLeft: 36 }} 
            />
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
          <thead>
            <tr>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Customer Info</th>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Order Value</th>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Segmentation & Loyalty</th>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Preferences</th>
            </tr>
          </thead>
          <tbody>
            {paginatedCustomers.length === 0 ? (
              <tr><td colSpan="4" style={{ textAlign: 'center', padding: '2rem' }}>No customers match your search.</td></tr>
            ) : paginatedCustomers.map(c => (
              <tr key={c._id} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                <td style={{ padding: '14px 16px' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>{c.name || 'Unknown'}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>{c.phone || '-'}</div>
                  {c.dob && <div style={{ fontSize: '0.75rem', color: 'var(--accent)', marginTop: 2 }}>🎂 {new Date(c.dob).toLocaleDateString()}</div>}
                  {c.anniversary && <div style={{ fontSize: '0.75rem', color: 'var(--success)', marginTop: 2 }}>💍 {new Date(c.anniversary).toLocaleDateString()}</div>}
                </td>
                <td style={{ padding: '14px 16px' }}>
                  <div style={{ fontWeight: 600, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{c.totalOrders || 0} Orders</div>
                  <div style={{ color: 'var(--success)', fontWeight: 800, fontSize: '0.95rem' }}>₹{c.totalSpent?.toFixed(0) || 0} Spent</div>
                  {c.lastVisit && <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 4 }}>Last Visit: {new Date(c.lastVisit).toLocaleDateString()}</div>}
                </td>
                <td style={{ padding: '14px 16px' }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                    <span className="badge" style={{ background: tierColors[c.loyaltyTier]?.bg || tierColors.Bronze.bg, color: tierColors[c.loyaltyTier]?.color || tierColors.Bronze.color, fontSize: '0.7rem' }}>
                       {c.loyaltyTier || 'Bronze'}
                    </span>
                    <span className="badge" style={{ background: rfmColors[c.rfmSegment]?.bg || rfmColors.new.bg, color: rfmColors[c.rfmSegment]?.color || rfmColors.new.color, fontSize: '0.7rem' }}>
                      {c.rfmSegment ? c.rfmSegment.replace('_', ' ').toUpperCase() : 'NEW'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--accent)' }}>✨ {c.loyaltyPoints || 0} PTS</div>
                </td>
                <td style={{ padding: '14px 16px' }}>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {c.preferences?.isVeg !== null && c.preferences?.isVeg !== undefined && (
                      <span style={{ fontSize: '0.75rem', background: 'var(--bg-secondary)', padding: '2px 6px', borderRadius: 4, border: '1px solid var(--glass-border-dark)' }}>
                        {c.preferences.isVeg ? '🟢 Veg' : '🔴 Non-Veg'}
                      </span>
                    )}
                    {c.preferences?.spiceLevel && (
                      <span style={{ fontSize: '0.75rem', background: 'var(--bg-secondary)', padding: '2px 6px', borderRadius: 4, border: '1px solid var(--glass-border-dark)' }}>
                        🌶️ {c.preferences.spiceLevel}
                      </span>
                    )}
                    {c.marketingOptIn ? (
                      <span style={{ fontSize: '0.75rem', background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)', padding: '2px 6px', borderRadius: 4 }}>📱 SMS Subbed</span>
                    ) : (
                      <span style={{ fontSize: '0.75rem', background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', padding: '2px 6px', borderRadius: 4 }}>🔕 Unsubscribed</span>
                    )}
                  </div>
                  <button 
                    className="btn btn-ghost btn-sm" 
                    style={{ marginTop: 8, fontSize: '0.75rem', color: 'var(--accent)', padding: '4px 8px', height: 'auto', minHeight: 0 }}
                    onClick={() => handleSelectCustomer(c)}
                  >
                    View Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <Pagination 
          currentPage={currentPage}
          totalItems={filteredCustomers.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
        />
      </div>

      {selectedCustomer && (
        <div className="modal-overlay" onClick={() => setSelectedCustomer(null)}>
          <div className="modal animate-slideUp" onClick={e => e.stopPropagation()} style={{ maxWidth: 650 }}>
            <div className="modal-header" style={{ marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid var(--glass-border)' }}>
              <h2 style={{ margin: 0 }}>Customer Profile</h2>
              <button className="btn-icon btn-ghost sm" onClick={() => setSelectedCustomer(null)}>✕</button>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
              <div className="glass-card" style={{ padding: 16, background: 'var(--bg-tertiary)' }}>
                <h4 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 12 }}>PERSONAL INFO</h4>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 4 }}>{selectedCustomer.name || 'Unknown'}</div>
                <div style={{ color: 'var(--text-secondary)', marginBottom: 8 }}>📞 {selectedCustomer.phone || '-'}</div>
                {selectedCustomer.email && <div style={{ color: 'var(--text-secondary)', marginBottom: 8, fontSize: '0.85rem' }}>📧 {selectedCustomer.email}</div>}
                
                {selectedCustomer.dob ? <div style={{ fontSize: '0.85rem', color: 'var(--accent)', marginTop: 8 }}>🎂 Born: {new Date(selectedCustomer.dob).toLocaleDateString()}</div> : <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 8 }}>🎂 Born: Not specified</div>}
                {selectedCustomer.anniversary ? <div style={{ fontSize: '0.85rem', color: 'var(--success)', marginTop: 4 }}>💍 Anniv: {new Date(selectedCustomer.anniversary).toLocaleDateString()}</div> : <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>💍 Anniv: Not specified</div>}
              </div>

              <div className="glass-card" style={{ padding: 16, background: 'var(--bg-tertiary)' }}>
                <h4 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 12 }}>VALUE & LOYALTY</h4>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Tier</span>
                  <span style={{ fontWeight: 800, color: tierColors[selectedCustomer.loyaltyTier]?.color || '#fff' }}>{selectedCustomer.loyaltyTier || 'Bronze'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Points Balance</span>
                  <span style={{ fontWeight: 800, color: 'var(--warning, #f57c00)' }}>✨ {selectedCustomer.loyaltyPoints || 0} PTS</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Segment</span>
                  <span style={{ fontWeight: 800, color: rfmColors[selectedCustomer.rfmSegment]?.color || '#fff' }}>
                    {selectedCustomer.rfmSegment ? selectedCustomer.rfmSegment.replace('_', ' ').toUpperCase() : 'NEW'}
                  </span>
                </div>
              </div>

              <div className="glass-card" style={{ padding: 16, background: 'var(--bg-tertiary)', gridColumn: 'span 2' }}>
                <h4 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 12 }}>ORDER HISTORY</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, textAlign: 'center' }}>
                  <div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>{selectedCustomer.totalOrders || 0}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Orders</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--success)' }}>₹{selectedCustomer.totalSpent?.toFixed(0) || 0}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Lifetime Spend</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--info)' }}>
                      ₹{selectedCustomer.totalOrders ? (selectedCustomer.totalSpent / selectedCustomer.totalOrders).toFixed(0) : 0}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Avg Order Value</div>
                  </div>
                </div>
                {selectedCustomer.lastVisit && (
                  <div style={{ marginTop: 16, textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-secondary)', borderTop: '1px dashed var(--glass-border-dark)', paddingTop: 12 }}>
                    Last visited on {new Date(selectedCustomer.lastVisit).toLocaleDateString()} at {new Date(selectedCustomer.lastVisit).toLocaleTimeString()}
                  </div>
                )}
              </div>
              
              {selectedCustomer.preferences?.favoriteItems && selectedCustomer.preferences.favoriteItems.length > 0 && (
                <div className="glass-card" style={{ padding: 16, background: 'var(--bg-tertiary)', gridColumn: 'span 2' }}>
                  <h4 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 12 }}>FAVORITE ITEMS</h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {selectedCustomer.preferences.favoriteItems.map(item => (
                      <span key={item._id || item} style={{ background: 'var(--bg-elevated)', padding: '6px 12px', borderRadius: 20, fontSize: '0.85rem', color: 'var(--text-primary)', border: '1px solid var(--glass-border)' }}>
                        {item.name || 'Menu Item'}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="glass-card" style={{ padding: 16, background: 'var(--bg-tertiary)', gridColumn: 'span 2' }}>
                <h4 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 12 }}>RECENT ORDERS</h4>
                {loadingOrders ? (
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center' }}>Loading orders...</div>
                ) : customerOrders.length === 0 ? (
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center' }}>No recent orders found.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 250, overflowY: 'auto', paddingRight: 4 }}>
                    {customerOrders.map(order => (
                      <div 
                        key={order._id} 
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'var(--bg-elevated)', borderRadius: 8, border: '1px solid var(--glass-border-dark)', cursor: 'pointer', transition: 'var(--transition-base)' }}
                        onClick={() => setSelectedInvoiceOrder(order)}
                        onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
                      >
                        <div>
                          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>{order.orderNumber?.startsWith('ORD-') ? order.orderNumber : `Order #${order.orderNumber}`}</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{new Date(order.createdAt).toLocaleString()}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--success)' }}>₹{order.total?.toFixed(0)}</div>
                          <span style={{ fontSize: '0.65rem', padding: '2px 6px', borderRadius: 4, background: order.status === 'completed' ? 'var(--success-bg)' : 'var(--warning-bg)', color: order.status === 'completed' ? 'var(--success)' : 'var(--warning)', textTransform: 'uppercase' }}>
                            {order.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Modal for specific order */}
      {selectedInvoiceOrder && (
        <div className="modal-overlay" style={{ zIndex: 1000 }} onClick={() => setSelectedInvoiceOrder(null)}>
          <div className="modal animate-slideUp" onClick={e => e.stopPropagation()} style={{ maxWidth: 500 }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">{selectedInvoiceOrder.orderNumber?.startsWith('ORD-') ? selectedInvoiceOrder.orderNumber : `Order #${selectedInvoiceOrder.orderNumber}`}</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {new Date(selectedInvoiceOrder.createdAt).toLocaleString('en-IN')}
                </p>
              </div>
              <button className="btn-icon btn-ghost sm" onClick={() => setSelectedInvoiceOrder(null)}>✕</button>
            </div>
            
            <div style={{ padding: 16, background: 'var(--bg-tertiary)', borderRadius: 12, marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <div><span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>STATUS</span><br/><span style={{ fontWeight: 600, color: selectedInvoiceOrder.status === 'completed' ? 'var(--success)' : 'var(--warning)', textTransform: 'uppercase' }}>{selectedInvoiceOrder.status}</span></div>
                {selectedInvoiceOrder.paymentMethod && <div><span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>PAYMENT</span><br/><span style={{ fontWeight: 600, textTransform: 'uppercase' }}>{selectedInvoiceOrder.paymentMethod}</span></div>}
              </div>
            </div>

            {/* Items */}
            <div style={{ marginBottom: 16 }}>
              <h4 style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase' }}>Items</h4>
              {selectedInvoiceOrder.items && selectedInvoiceOrder.items.length > 0 ? (
                selectedInvoiceOrder.items.map((item, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--glass-border)' }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} />
                      <div>
                        <div style={{ fontWeight: 500 }}>{item.name} ×{item.quantity}</div>
                        {item.notes && <div style={{ fontSize: '0.75rem', color: 'var(--accent)' }}>📝 {item.notes}</div>}
                      </div>
                    </div>
                    <span style={{ fontWeight: 600 }}>₹{((item.price || 0) * (item.quantity || 1)).toFixed(0)}</span>
                  </div>
                ))
              ) : (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', fontStyle: 'italic', textAlign: 'center', padding: '10px 0' }}>Items detail not available.</div>
              )}
            </div>

            {/* Totals */}
            <div style={{ padding: 16, background: 'var(--bg-tertiary)', borderRadius: 12, marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ color: 'var(--text-secondary)' }}>Subtotal</span><span>₹{selectedInvoiceOrder.subtotal?.toFixed(0)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ color: 'var(--text-secondary)' }}>Tax Amount</span><span>₹{selectedInvoiceOrder.taxAmount?.toFixed(0)}</span></div>
              {selectedInvoiceOrder.serviceCharge > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ color: 'var(--text-secondary)' }}>Service</span><span>₹{selectedInvoiceOrder.serviceCharge?.toFixed(0)}</span></div>}
              {selectedInvoiceOrder.discount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ color: '#00b894' }}>Discount</span><span style={{ color: '#00b894' }}>- ₹{selectedInvoiceOrder.discount?.toFixed(0)}</span></div>}
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid var(--glass-border)', fontWeight: 700, fontSize: '1.1rem' }}><span>Total</span><span>₹{selectedInvoiceOrder.total?.toFixed(0)}</span></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
