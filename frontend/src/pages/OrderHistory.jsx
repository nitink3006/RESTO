import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlineClipboardList, HiOutlineSearch, HiOutlineFilter, HiOutlineEye, HiOutlineX, HiOutlinePrinter } from 'react-icons/hi';
import { generateBillHTML } from '../utils/printUtils';
import Pagination from '../components/Pagination';
import Dropdown from '../components/Dropdown';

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
  const { activeBranch } = useBranch();
  const [orders, setOrders] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('today');
  const [waiterFilter, setWaiterFilter] = useState('all');
  const [kitchenFilter, setKitchenFilter] = useState('all');
  const [customDateRange, setCustomDateRange] = useState({ start: '', end: '' });
  
  const [selectedOrder, setSelectedOrder] = useState(null);
  
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    if (activeBranch?._id) loadOrders();
  }, [activeBranch]);

  useEffect(() => {
    let result = [...orders];
    
    // Status Filter
    if (statusFilter !== 'all') result = result.filter(o => o.status === statusFilter);
    
    // Search Filter
    if (search) result = result.filter(o =>
      o.orderNumber?.toString().includes(search) ||
      o.customerId?.name?.toLowerCase().includes(search.toLowerCase()) ||
      o.tableId?.tableNumber?.toString().includes(search)
    );
    
    // Waiter Filter
    if (waiterFilter !== 'all') {
      result = result.filter(o => (o.tableId?.assignedWaiter?.name || o.createdBy?.name) === waiterFilter);
    }
    
    // Kitchen Filter
    if (kitchenFilter !== 'all') {
      result = result.filter(o => o.assignedTo?.name === kitchenFilter);
    }
    
    // Date Filter
    const now = new Date();
    if (dateFilter === 'today') {
      const todayStr = now.toDateString();
      result = result.filter(o => new Date(o.createdAt).toDateString() === todayStr);
    } else if (dateFilter === 'week') {
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      result = result.filter(o => new Date(o.createdAt) >= weekAgo);
    } else if (dateFilter === 'month') {
      const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      result = result.filter(o => new Date(o.createdAt) >= monthAgo);
    } else if (dateFilter === 'year') {
      const yearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
      result = result.filter(o => new Date(o.createdAt) >= yearAgo);
    } else if (dateFilter === 'custom' && customDateRange.start && customDateRange.end) {
      const start = new Date(customDateRange.start);
      start.setHours(0, 0, 0, 0);
      const end = new Date(customDateRange.end);
      end.setHours(23, 59, 59, 999);
      result = result.filter(o => {
        const orderDate = new Date(o.createdAt);
        return orderDate >= start && orderDate <= end;
      });
    }

    setFiltered(result);
    setCurrentPage(1);
  }, [orders, search, statusFilter, dateFilter, waiterFilter, kitchenFilter, customDateRange]);

  const paginatedData = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await api.getOrderHistory(activeBranch._id);
      if (res.success) setOrders(res.data);
      else toast.error(res.message || 'Failed to load order history');
    } catch (e) {
      toast.error('Error loading history');
    }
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
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
          <HiOutlineSearch style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input className="input" placeholder="Search by order#, customer, table…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 36, height: 38 }} />
        </div>
        
        <Dropdown
          value={dateFilter}
          onChange={setDateFilter}
          options={[
            { value: 'today', label: 'Today' },
            { value: 'week', label: 'This Week' },
            { value: 'month', label: 'This Month' },
            { value: 'year', label: 'This Year' },
            { value: 'all', label: 'All Time' },
            { value: 'custom', label: 'Custom Range' }
          ]}
          style={{ width: 140, height: 38 }}
        />
        
        {dateFilter === 'custom' && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="date" className="input" style={{ height: 38, width: 130 }} value={customDateRange.start} onChange={e => setCustomDateRange(prev => ({ ...prev, start: e.target.value }))} onClick={e => { try { e.target.showPicker(); } catch(err){} }} />
            <span style={{ color: 'var(--text-muted)' }}>to</span>
            <input type="date" className="input" style={{ height: 38, width: 130 }} value={customDateRange.end} onChange={e => setCustomDateRange(prev => ({ ...prev, end: e.target.value }))} onClick={e => { try { e.target.showPicker(); } catch(err){} }} />
          </div>
        )}

        <Dropdown
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'All Statuses' },
            ...Object.entries(statusColors).map(([k, v]) => ({ value: k, label: v.label }))
          ]}
          style={{ width: 140, height: 38 }}
        />
        
        <Dropdown
          value={waiterFilter}
          onChange={setWaiterFilter}
          options={[
            { value: 'all', label: 'All Waiters' },
            ...Array.from(new Set(orders.map(o => o.tableId?.assignedWaiter?.name || o.createdBy?.name).filter(Boolean))).map(w => ({ value: w, label: w }))
          ]}
          style={{ width: 140, height: 38 }}
        />
        
        <Dropdown
          value={kitchenFilter}
          onChange={setKitchenFilter}
          options={[
            { value: 'all', label: 'All Kitchens' },
            ...Array.from(new Set(orders.map(o => o.assignedTo?.name).filter(Boolean))).map(k => ({ value: k, label: k }))
          ]}
          style={{ width: 140, height: 38 }}
        />
      </div>

      {/* Summary Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: 24 }}>
        {[
          { label: 'Total Orders', val: filtered.length, color: '#6c5ce7' },
          { label: 'Completed', val: filtered.filter(o => o.status === 'completed').length, color: '#00b894' },
          { label: 'Cancelled', val: filtered.filter(o => o.status === 'cancelled').length, color: '#d63031' },
          { label: 'Revenue', val: `₹${filtered.filter(o => o.status === 'completed').reduce((s, o) => s + o.total, 0).toFixed(0)}`, color: '#fdcb6e' },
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
                {paginatedData.map(order => {
                  const sc = statusColors[order.status] || statusColors.pending;
                  const pc = paymentColors[order.paymentStatus] || paymentColors.pending;
                  return (
                    <tr key={order._id} style={{ borderBottom: '1px solid var(--glass-border)', transition: 'background 0.2s' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-tertiary)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                      <td style={{ padding: '14px 16px', fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>
                        {order.orderNumber?.startsWith('ORD-') ? order.orderNumber : `#${order.orderNumber || order._id.slice(-5)}`}
                      </td>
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
                        {order.tableId?.assignedWaiter || order.createdBy ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 12, background: 'rgba(255, 107, 53, 0.1)', color: '#ff6b35', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                            💁‍♂️ {order.tableId?.assignedWaiter?.name || order.createdBy?.name}
                          </span>
                        ) : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                      </td>
                      <td style={{ padding: '14px 16px', color: 'var(--text-secondary)' }}>{order.items?.length} item{order.items?.length !== 1 ? 's' : ''}</td>
                      <td style={{ padding: '14px 16px', fontWeight: 700 }}>{fmt(order.total)}</td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{ background: sc.bg, color: sc.color, padding: '4px 10px', borderRadius: 20, fontSize: '0.75rem', fontWeight: 600 }}>{sc.label}</span>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <span style={{ background: pc.bg, color: pc.color, padding: '4px 10px', borderRadius: 20, fontSize: '0.75rem', fontWeight: 600, width: 'fit-content' }}>{order.paymentStatus || 'pending'}</span>
                          {order.paymentMethod && <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>{order.paymentMethod === 'split' ? '🔀 SPLIT' : order.paymentMethod}</span>}
                        </div>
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
            <Pagination 
              currentPage={currentPage}
              totalItems={filtered.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
            />
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 600 }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">
                  {selectedOrder.orderNumber?.startsWith('ORD-') 
                    ? selectedOrder.orderNumber 
                    : `Order #${selectedOrder.orderNumber || selectedOrder._id.slice(-5)}`}
                </h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {new Date(selectedOrder.createdAt).toLocaleString('en-IN')}
                </p>
              </div>
              <button className="btn-icon btn-ghost sm" onClick={() => setSelectedOrder(null)}><HiOutlineX /></button>
            </div>

            {/* Customer info */}
            <div style={{ padding: 16, background: 'var(--bg-tertiary)', borderRadius: 12, marginBottom: 16 }}>
              <div className="flex gap-3">
                {selectedOrder.customerId && <div><span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>CUSTOMER</span><br/><span style={{ fontWeight: 600 }}>{selectedOrder.customerId.name}</span></div>}
                {selectedOrder.customerId?.phone && <div><span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>PHONE</span><br/><span>{selectedOrder.customerId.phone}</span></div>}
                {selectedOrder.tableId && <div><span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>TABLE</span><br/><span style={{ fontWeight: 600 }}>T-{selectedOrder.tableId.tableNumber || selectedOrder.tableId}</span></div>}
                {selectedOrder.assignedTo && <div><span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>KITCHEN</span><br/><span style={{ fontWeight: 600, color: 'var(--accent)' }}>👨‍🍳 {selectedOrder.assignedTo.name}</span></div>}
                {(selectedOrder.tableId?.assignedWaiter || selectedOrder.createdBy) && <div><span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>WAITER</span><br/><span style={{ fontWeight: 600, color: '#ff6b35' }}>💁‍♂️ {selectedOrder.tableId?.assignedWaiter?.name || selectedOrder.createdBy?.name}</span></div>}
              </div>
            </div>

            {/* Items */}
            <div style={{ marginBottom: 16 }}>
              <h4 style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase' }}>Items</h4>
              {selectedOrder.items.map((item, i) => (
                <div key={i} className="flex-between" style={{ padding: '10px 0', borderBottom: '1px solid var(--glass-border)' }}>
                  <div className="flex gap-2" style={{ alignItems: 'center' }}>
                    <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} />
                    <div>
                      <div style={{ fontWeight: 500 }}>{item.name} ×{item.quantity}</div>
                      {item.notes && <div style={{ fontSize: '0.75rem', color: 'var(--accent)' }}>📝 {item.notes}</div>}
                    </div>
                  </div>
                  <span style={{ fontWeight: 600 }}>₹{(item.price * item.quantity).toFixed(0)}</span>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div style={{ padding: 16, background: 'var(--bg-tertiary)', borderRadius: 12, marginBottom: 16 }}>
              <div className="flex-between" style={{ marginBottom: 6 }}><span style={{ color: 'var(--text-secondary)' }}>Subtotal</span><span>₹{selectedOrder.subtotal?.toFixed(0)}</span></div>
              <div className="flex-between" style={{ marginBottom: 6 }}><span style={{ color: 'var(--text-secondary)' }}>CGST</span><span>₹{(selectedOrder.taxAmount / 2).toFixed(2)}</span></div>
              <div className="flex-between" style={{ marginBottom: 6 }}><span style={{ color: 'var(--text-secondary)' }}>SGST</span><span>₹{(selectedOrder.taxAmount / 2).toFixed(2)}</span></div>
              {selectedOrder.serviceCharge > 0 && <div className="flex-between" style={{ marginBottom: 6 }}><span style={{ color: 'var(--text-secondary)' }}>Service</span><span>₹{selectedOrder.serviceCharge?.toFixed(0)}</span></div>}
              {selectedOrder.discount > 0 && <div className="flex-between" style={{ marginBottom: 6 }}><span style={{ color: '#00b894' }}>Discount</span><span style={{ color: '#00b894' }}>- ₹{selectedOrder.discount?.toFixed(0)}</span></div>}
              <div className="flex-between" style={{ paddingTop: 8, borderTop: '1px solid var(--glass-border)', fontWeight: 700, fontSize: '1.1rem' }}><span>Total</span><span>₹{selectedOrder.total?.toFixed(0)}</span></div>

              {selectedOrder.paymentMethod === 'split' && selectedOrder.splitPayments?.length > 0 && (
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed var(--glass-border)' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>SPLIT PAYMENTS</div>
                  {selectedOrder.splitPayments.map((split, i) => (
                    <div key={i} className="flex-between" style={{ fontSize: '0.85rem', marginBottom: 4 }}>
                      <span style={{ textTransform: 'uppercase' }}>{split.method}</span>
                      <span style={{ fontWeight: 600 }}>₹{split.amount?.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {/* Print Bill */}
              <button className="btn btn-ghost btn-sm" style={{ width: '100%' }}
                onClick={() => {
                  try {
                    const html = generateBillHTML(selectedOrder, activeBranch);
                    const billWindow = window.open('', '_blank', 'width=500,height=700');
                    if (billWindow) {
                      billWindow.document.write(html);
                      billWindow.document.close();
                    } else {
                      alert('Popup blocked by browser!');
                    }
                  } catch (err) {
                    alert('Print Error: ' + err.message);
                  }
                }}>
                🖨️ Print Invoice
              </button>

              {/* WhatsApp Sharing */}
              {selectedOrder.paymentStatus === 'paid' && selectedOrder.customerId?.phone && (
                <button 
                  className="btn btn-success btn-sm" 
                  style={{ width: '100%' }}
                  onClick={() => {
                    let text = `*🧾 Bill from ${activeBranch?.name || 'Restaurant'}*\n`;
                    text += `Order ID: #${selectedOrder.orderNumber || selectedOrder._id.slice(-5)}\n`;
                    text += `Type: ${(selectedOrder.orderType || 'dine-in').toUpperCase()}\n\n`;
                    text += `*Items:*\n`;
                    selectedOrder.items.forEach(item => {
                      text += `• ${item.name} x${item.quantity} - ₹${item.price * item.quantity}\n`;
                    });
                    text += `\nSubtotal: ₹${selectedOrder.subtotal?.toFixed(2)}`;
                    text += `\nCGST: ₹${(selectedOrder.taxAmount / 2).toFixed(2)}`;
                    text += `\nSGST: ₹${(selectedOrder.taxAmount / 2).toFixed(2)}`;
                    text += `\n*Total: ₹${selectedOrder.total?.toFixed(2)}*\n`;
                    if (selectedOrder.paymentMethod === 'split' && selectedOrder.splitPayments?.length > 0) {
                      text += `\n*Payment Breakdown:*\n`;
                      selectedOrder.splitPayments.forEach(sp => {
                        text += `• ${sp.method.toUpperCase()}: ₹${sp.amount.toFixed(2)}\n`;
                      });
                    } else if (selectedOrder.paymentMethod) {
                      text += `\nPaid via ${selectedOrder.paymentMethod.toUpperCase()}\n`;
                    }
                    text += `\nThank you for visiting!`;

                    const encodedText = encodeURIComponent(text);
                    window.open(`https://wa.me/91${selectedOrder.customerId.phone.replace(/\D/g, '')}?text=${encodedText}`, '_blank');
                  }}
                >
                  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 448 512" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg" style={{ marginRight: 4 }}><path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zM223.9 414.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 334.3l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z"></path></svg>
                  Share on WhatsApp
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
