import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlineClipboardList, HiOutlineSearch, HiOutlineFilter, HiOutlineEye, HiOutlineX, HiOutlinePrinter } from 'react-icons/hi';

const statusColors = {
  pending: { bg: '#fff3e0', color: '#f57c00', label: 'Pending' },
  preparing: { bg: '#e3f2fd', color: '#1565c0', label: 'Preparing' },
  ready: { bg: '#e8f5e9', color: '#2e7d32', label: 'Ready' },
  served: { bg: '#f3e5f5', color: '#6a1b9a', label: 'Served' },
  completed: { bg: '#e8f5e9', color: '#1b5e20', label: 'Completed' },
  cancelled: { bg: '#ffebee', color: '#c62828', label: 'Cancelled' },
};

const paymentColors = {
  paid: { bg: '#e8f5e9', color: '#2e7d32' },
  unpaid: { bg: '#fff3e0', color: '#e65100' },
  pending: { bg: '#fafafa', color: '#616161' },
};

export default function OrderHistory() {
  const { restaurant } = useAuth();
  const [orders, setOrders] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);

  useEffect(() => {
    if (restaurant?._id) loadOrders();
  }, [restaurant]);

  useEffect(() => {
    let result = [...orders];
    if (statusFilter !== 'all') result = result.filter(o => o.status === statusFilter);
    if (search) result = result.filter(o =>
      o.orderNumber?.toString().includes(search) ||
      o.customerId?.name?.toLowerCase().includes(search.toLowerCase()) ||
      o.tableId?.tableNumber?.includes(search)
    );
    setFiltered(result);
  }, [orders, search, statusFilter]);

  const loadOrders = async () => {
    setLoading(true);
    const res = await api.getOrderHistory(restaurant._id);
    if (res.success) setOrders(res.data);
    else toast.error('Failed to load order history');
    setLoading(false);
  };

  const fmt = (n) => `₹${Number(n || 0).toFixed(2)}`;
  const fmtDate = (d) => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="animate-fadeIn">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="page-title">Order History</h1>
          <p className="page-subtitle">{orders.length} total orders recorded</p>
        </div>
        <button className="btn btn-primary" onClick={() => window.location.href='/orders'}>
          <HiOutlineClipboardList /> Create New Invoice
        </button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
          <HiOutlineSearch style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input className="input" placeholder="Search by order#, customer, table…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 36 }} />
        </div>
        <select className="input" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ maxWidth: 180 }}>
          <option value="all">All Statuses</option>
          {Object.entries(statusColors).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>

      {/* Summary Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: 24 }}>
        {[
          { label: 'Total', val: orders.length, color: '#6c5ce7' },
          { label: 'Completed', val: orders.filter(o => o.status === 'completed').length, color: '#00b894' },
          { label: 'Cancelled', val: orders.filter(o => o.status === 'cancelled').length, color: '#d63031' },
          { label: 'Revenue', val: `₹${orders.filter(o => o.status === 'completed').reduce((s, o) => s + o.total, 0).toFixed(0)}`, color: '#fdcb6e' },
        ].map((s, i) => (
          <div key={i} className="glass-card" style={{ padding: '16px 20px', borderLeft: `3px solid ${s.color}` }}>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: s.color }}>{s.val}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Orders Table */}
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div className="flex-center" style={{ padding: 60 }}><div className="resto-loader"></div></div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>
            <HiOutlineClipboardList style={{ fontSize: 48, marginBottom: 12 }} />
            <p>No orders found</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--glass-border)', background: 'var(--bg-tertiary)' }}>
                  {['Order #', 'Table', 'Customer', 'Kitchen', 'Waiter', 'Items', 'Amount', 'Status', 'Payment', 'Date', ''].map(h => (
                    <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(order => {
                  const sc = statusColors[order.status] || statusColors.pending;
                  const pc = paymentColors[order.paymentStatus] || paymentColors.pending;
                  return (
                    <tr key={order._id} style={{ borderBottom: '1px solid var(--glass-border)', transition: 'background 0.2s' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-tertiary)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                      <td style={{ padding: '14px 16px', fontWeight: 700, color: 'var(--accent)' }}>#{order.orderNumber || order._id.slice(-5)}</td>
                      <td style={{ padding: '14px 16px' }}>{order.tableId?.tableNumber ? `T-${order.tableId.tableNumber}` : order.orderType === 'takeaway' ? '🛍 Takeaway' : '—'}</td>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 600 }}>{order.customerId?.name || 'Walk-in'}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{order.customerId?.phone || ''}</div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        {order.assignedTo ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 12, background: 'rgba(99, 102, 241, 0.1)', color: 'var(--accent)', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                            👨‍🍳 {order.assignedTo.name}
                          </span>
                        ) : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        {order.createdBy ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 12, background: 'rgba(255, 107, 53, 0.1)', color: '#ff6b35', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                            💁‍♂️ {order.createdBy.name}
                          </span>
                        ) : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                      </td>
                      <td style={{ padding: '14px 16px', color: 'var(--text-secondary)' }}>{order.items?.length} item{order.items?.length !== 1 ? 's' : ''}</td>
                      <td style={{ padding: '14px 16px', fontWeight: 700 }}>{fmt(order.total)}</td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{ background: sc.bg, color: sc.color, padding: '4px 10px', borderRadius: 20, fontSize: '0.75rem', fontWeight: 600 }}>{sc.label}</span>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{ background: pc.bg, color: pc.color, padding: '4px 10px', borderRadius: 20, fontSize: '0.75rem', fontWeight: 600 }}>{order.paymentStatus || 'pending'}</span>
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{fmtDate(order.createdAt)}</td>
                      <td style={{ padding: '14px 16px' }}>
                        <button className="btn btn-ghost" style={{ padding: '6px 10px' }} onClick={() => setSelectedOrder(order)}>
                          <HiOutlineEye style={{ fontSize: 16 }} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bill Modal */}
      {selectedOrder && <BillModal order={selectedOrder} restaurant={restaurant} onClose={() => setSelectedOrder(null)} />}
    </div>
  );
}

function BillModal({ order, restaurant, onClose }) {
  const fmt = (n) => `₹${Number(n || 0).toFixed(2)}`;
  const fmtDate = (d) => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  const sc = statusColors[order.status] || statusColors.pending;
  const pc = paymentColors[order.paymentStatus] || paymentColors.pending;

  const handlePrint = () => window.print();

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }} onClick={onClose}>
      <div style={{ background: 'var(--bg-secondary)', borderRadius: 20, padding: 32, maxWidth: 500, width: '100%', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 24px 64px rgba(0,0,0,0.3)' }} onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, borderBottom: '2px solid var(--glass-border)', paddingBottom: 16 }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--accent)' }}>TAX INVOICE</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{restaurant?.name}</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-ghost" style={{ padding: '8px' }} onClick={handlePrint} title="Print Invoice"><HiOutlinePrinter /> Print</button>
            <button className="btn btn-ghost" style={{ padding: '8px' }} onClick={onClose}><HiOutlineX /></button>
          </div>
        </div>

        {/* Restaurant Info */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24, fontSize: '0.8rem' }}>
          <div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>FROM:</div>
            <div style={{ fontWeight: 600 }}>{restaurant?.name}</div>
            <div style={{ color: 'var(--text-muted)' }}>{restaurant?.address?.street}, {restaurant?.address?.city}</div>
            <div style={{ color: 'var(--text-muted)' }}>Phone: {restaurant?.contact?.phone}</div>
            {restaurant?.gstNumber && <div style={{ color: 'var(--accent)', fontWeight: 600, marginTop: 4 }}>GSTIN: {restaurant.gstNumber}</div>}
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>TO:</div>
            <div style={{ fontWeight: 600 }}>{order.customerId?.name || 'Walk-in Customer'}</div>
            <div style={{ color: 'var(--text-muted)' }}>{order.customerId?.phone || ''}</div>
            <div style={{ color: 'var(--text-muted)', marginTop: 8 }}>Order Type: {order.orderType?.toUpperCase()}</div>
          </div>
        </div>

        {/* Order Meta */}
        <div style={{ background: 'var(--bg-tertiary)', borderRadius: 12, padding: 16, marginBottom: 20, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 16, fontSize: '0.85rem' }}>
          <div>
            <div style={{ color: 'var(--text-muted)', marginBottom: 2, fontSize: '0.7rem' }}>INVOICE NUMBER</div>
            <div style={{ fontWeight: 700 }}>{order.orderNumber}</div>
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)', marginBottom: 2, fontSize: '0.7rem' }}>INVOICE DATE</div>
            <div style={{ fontWeight: 700 }}>{fmtDate(order.createdAt)}</div>
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)', marginBottom: 2, fontSize: '0.7rem' }}>TABLE / SECTION</div>
            <div style={{ fontWeight: 700 }}>{order.tableId?.tableNumber ? `Table ${order.tableId.tableNumber}` : 'N/A'}</div>
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)', marginBottom: 2, fontSize: '0.7rem' }}>PAYMENT STATUS</div>
            <span style={{ background: pc.bg, color: pc.color, padding: '2px 8px', borderRadius: 4, fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase' }}>{order.paymentStatus || 'UNPAID'}</span>
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)', marginBottom: 2, fontSize: '0.7rem' }}>KITCHEN STAFF</div>
            <div style={{ fontWeight: 700, color: 'var(--accent)' }}>{order.assignedTo ? `👨‍🍳 ${order.assignedTo.name}` : '—'}</div>
          </div>
        </div>

        {/* Items Table */}
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 20 }}>
          <thead>
            <tr style={{ borderBottom: '2px solid var(--glass-border)', textAlign: 'left' }}>
              <th style={{ padding: '8px 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>ITEM DESCRIPTION</th>
              <th style={{ padding: '8px 0', fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center' }}>QTY</th>
              <th style={{ padding: '8px 0', fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'right' }}>PRICE</th>
              <th style={{ padding: '8px 0', fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'right' }}>AMOUNT</th>
            </tr>
          </thead>
          <tbody>
            {order.items?.map((item, i) => (
              <tr key={i} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                <td style={{ padding: '12px 0' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{item.isVeg ? '🟢' : '🔴'} {item.name}</div>
                  {item.notes && <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{item.notes}</div>}
                </td>
                <td style={{ padding: '12px 0', textAlign: 'center', fontSize: '0.9rem' }}>{item.quantity}</td>
                <td style={{ padding: '12px 0', textAlign: 'right', fontSize: '0.9rem' }}>{fmt(item.price)}</td>
                <td style={{ padding: '12px 0', textAlign: 'right', fontWeight: 700, fontSize: '0.9rem' }}>{fmt(item.price * item.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <div style={{ width: '100%', maxWidth: 250 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: '0.85rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Subtotal</span>
              <span>{fmt(order.subtotal)}</span>
            </div>
            {order.taxAmount > 0 && (
              <>
                <div className="flex-between" style={{ padding: '8px 0' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>CGST ({(restaurant?.settings?.taxRate || 5) / 2}%)</span>
                  <span>₹{(order.taxAmount / 2).toFixed(2)}</span>
                </div>
                <div className="flex-between" style={{ padding: '8px 0' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>SGST ({(restaurant?.settings?.taxRate || 5) / 2}%)</span>
                  <span>₹{(order.taxAmount / 2).toFixed(2)}</span>
                </div>
              </>
            )}
            {order.serviceCharge > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: '0.85rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Service Charge</span>
                <span>{fmt(order.serviceCharge)}</span>
              </div>
            )}
            {order.discount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: '0.85rem' }}>
                <span style={{ color: '#00b894' }}>Discount</span>
                <span style={{ color: '#00b894' }}>- {fmt(order.discount)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 12, borderTop: '2px solid var(--accent)', marginTop: 8 }}>
              <span style={{ fontWeight: 800, fontSize: '1rem' }}>GRAND TOTAL</span>
              <span style={{ fontWeight: 800, fontSize: '1.2rem', color: 'var(--accent)' }}>{fmt(order.total)}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{ marginTop: 40, textAlign: 'center', borderTop: '1px dashed var(--glass-border)', paddingTop: 20 }}>
          <p style={{ fontSize: '0.85rem', fontWeight: 600 }}>Thank you for your business!</p>
          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 4 }}>This is a computer-generated invoice and does not require a physical signature.</p>
        </div>
      </div>
    </div>
  );
}
