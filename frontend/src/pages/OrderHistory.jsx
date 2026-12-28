import { useState, useEffect } from 'react';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlineClipboardList, HiOutlineSearch, HiOutlineEye, HiOutlineX } from 'react-icons/hi';
import { Printer } from 'lucide-react';
import { generateBillHTML, generateZReportHTML } from '../utils/printUtils';
import Pagination from '../components/Pagination';
import Dropdown from '../components/Dropdown';
import PageLoader from '../components/PageLoader';

const statusMeta = {
  pending: { cls: 'badge-warning', label: 'Pending' },
  preparing: { cls: 'badge-info', label: 'Preparing' },
  ready: { cls: 'badge-success', label: 'Ready' },
  served: { cls: 'badge-info', label: 'Served' },
  completed: { cls: 'badge-success', label: 'Completed' },
  cancelled: { cls: 'badge-danger', label: 'Cancelled' },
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

  useEffect(() => { if (activeBranch?._id) loadOrders(); }, [activeBranch]);

  useEffect(() => {
    let result = [...orders];
    if (statusFilter !== 'all') result = result.filter(o => o.status === statusFilter);
    if (search) result = result.filter(o =>
      o.orderNumber?.toString().includes(search) ||
      o.customerId?.name?.toLowerCase().includes(search.toLowerCase()) ||
      o.tableId?.tableNumber?.toString().includes(search)
    );
    if (waiterFilter !== 'all') result = result.filter(o => (o.tableId?.assignedWaiter?.name || o.createdBy?.name) === waiterFilter);
    if (kitchenFilter !== 'all') result = result.filter(o => o.assignedTo?.name === kitchenFilter);

    const now = new Date();
    if (dateFilter === 'today') result = result.filter(o => new Date(o.createdAt).toDateString() === now.toDateString());
    else if (dateFilter === 'week') result = result.filter(o => new Date(o.createdAt) >= new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000));
    else if (dateFilter === 'month') result = result.filter(o => new Date(o.createdAt) >= new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000));
    else if (dateFilter === 'year') result = result.filter(o => new Date(o.createdAt) >= new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000));
    else if (dateFilter === 'custom' && customDateRange.start && customDateRange.end) {
      const start = new Date(customDateRange.start); start.setHours(0, 0, 0, 0);
      const end = new Date(customDateRange.end); end.setHours(23, 59, 59, 999);
      result = result.filter(o => { const d = new Date(o.createdAt); return d >= start && d <= end; });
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
    } catch { toast.error('Error loading history'); }
    setLoading(false);
  };

  const fmt = (n) => `₹${Number(n || 0).toFixed(2)}`;
  const fmtDate = (d) => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <div>
          <h1 className="page-title">Order History</h1>
          <p className="page-subtitle tabular">{orders.length} total orders recorded</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            try {
              const periodLabels = {
                today: 'Today',
                week: 'This Week',
                month: 'This Month',
                year: 'This Year',
                all: 'All Time',
                custom: `${customDateRange.start || 'Start'} to ${customDateRange.end || 'End'}`
              };
              const html = generateZReportHTML(filtered, activeBranch, periodLabels[dateFilter] || 'Custom');
              const win = window.open('', '_blank', 'width=460,height=720');
              if (win) {
                win.document.write(html);
                win.document.close();
              } else {
                toast.error('Popup blocked! Allow popups to print the Z-Report.');
              }
            } catch (err) {
              toast.error('Report error: ' + err.message);
            }
          }}
        >
          <Printer size={15} /> Print Z-Report
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="glass-card" style={{ padding: 14, marginBottom: 18, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="search-wrap" style={{ flex: 1, minWidth: 220 }}>
          <span className="search-icon"><HiOutlineSearch size={16} /></span>
          <input className="input" placeholder="Search order #, customer, table..." value={search} onChange={e => setSearch(e.target.value)} />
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
          style={{ width: 138 }}
        />
        {dateFilter === 'custom' && (
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input type="date" className="input" style={{ width: 136 }} value={customDateRange.start} onChange={e => setCustomDateRange(prev => ({ ...prev, start: e.target.value }))} />
            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>to</span>
            <input type="date" className="input" style={{ width: 136 }} value={customDateRange.end} onChange={e => setCustomDateRange(prev => ({ ...prev, end: e.target.value }))} />
          </div>
        )}
        <Dropdown
          value={statusFilter}
          onChange={setStatusFilter}
          options={[{ value: 'all', label: 'All Statuses' }, ...Object.entries(statusMeta).map(([k, v]) => ({ value: k, label: v.label }))]}
          style={{ width: 138 }}
        />
        <Dropdown
          value={waiterFilter}
          onChange={setWaiterFilter}
          options={[{ value: 'all', label: 'All Waiters' }, ...Array.from(new Set(orders.map(o => o.tableId?.assignedWaiter?.name || o.createdBy?.name).filter(Boolean))).map(w => ({ value: w, label: w }))]}
          style={{ width: 138 }}
        />
        <Dropdown
          value={kitchenFilter}
          onChange={setKitchenFilter}
          options={[{ value: 'all', label: 'All Chefs' }, ...Array.from(new Set(orders.map(o => o.assignedTo?.name).filter(Boolean))).map(k => ({ value: k, label: k }))]}
          style={{ width: 138 }}
        />
      </div>

      {/* Summary Cards */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        {[
          { label: 'Total Orders', val: filtered.length, color: 'var(--secondary)' },
          { label: 'Completed', val: filtered.filter(o => o.status === 'completed').length, color: 'var(--success)' },
          { label: 'Cancelled', val: filtered.filter(o => o.status === 'cancelled').length, color: 'var(--danger)' },
          { label: 'Revenue', val: `₹${filtered.filter(o => o.status === 'completed').reduce((s, o) => s + o.total, 0).toFixed(0)}`, color: 'var(--accent)' },
        ].map((s, i) => (
          <div key={i} className="stat-card" style={{ padding: '16px 18px', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.color }} />
              <span className="stat-label">{s.label}</span>
            </div>
            <div className="stat-value" style={{ fontSize: '1.45rem' }}>{s.val}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <PageLoader compact sublabel="Loading order history..." />
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><HiOutlineClipboardList size={24} /></div>
            <div className="empty-state-title">No orders found</div>
            <div className="empty-state-text">Try adjusting your date range or search filters.</div>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Table</th>
                    <th>Customer</th>
                    <th>Chef</th>
                    <th>Waiter</th>
                    <th>Items</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th>Date</th>
                    <th style={{ textAlign: 'right' }}>View</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedData.map(order => {
                    const sc = statusMeta[order.status] || statusMeta.pending;
                    return (
                      <tr key={order._id}>
                        <td className="mono" style={{ fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>
                          {order.orderNumber?.startsWith('ORD-') ? order.orderNumber : `#${order.orderNumber || order._id.slice(-5)}`}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {order.tableId?.tableNumber ? `T-${order.tableId.tableNumber}` : order.orderType === 'takeaway' ? 'Takeaway' : '—'}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{order.customerId?.name || 'Walk-in'}</div>
                          {order.customerId?.phone && <div className="tabular" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{order.customerId.phone}</div>}
                        </td>
                        <td>
                          {order.assignedTo ? <span className="badge badge-info">{order.assignedTo.name}</span> : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                        </td>
                        <td>
                          {order.tableId?.assignedWaiter || order.createdBy ? (
                            <span className="badge badge-accent">{order.tableId?.assignedWaiter?.name || order.createdBy?.name}</span>
                          ) : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                        </td>
                        <td className="tabular" style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{order.items?.length} item{order.items?.length !== 1 ? 's' : ''}</td>
                        <td className="tabular" style={{ fontWeight: 700 }}>{fmt(order.total)}</td>
                        <td><span className={`badge ${sc.cls}`}>{sc.label}</span></td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <span className={`badge ${order.paymentStatus === 'paid' ? 'badge-success' : 'badge-warning'}`} style={{ width: 'fit-content', textTransform: 'capitalize' }}>
                              {order.paymentStatus || 'pending'}
                            </span>
                            {order.paymentMethod && (
                              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                                {order.paymentMethod}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="tabular" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{fmtDate(order.createdAt)}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button className="btn-icon sm" onClick={() => setSelectedOrder(order)} title="View receipt">
                            <HiOutlineEye size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination currentPage={currentPage} totalItems={filtered.length} itemsPerPage={itemsPerPage} onPageChange={setCurrentPage} />
          </>
        )}
      </div>

      {selectedOrder && (
        <div className="modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 560 }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title mono">
                  {selectedOrder.orderNumber?.startsWith('ORD-') ? selectedOrder.orderNumber : `Order #${selectedOrder.orderNumber || selectedOrder._id.slice(-5)}`}
                </h3>
                <p className="tabular" style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  {new Date(selectedOrder.createdAt).toLocaleString('en-IN')}
                </p>
              </div>
              <button className="btn-icon sm" onClick={() => setSelectedOrder(null)}><HiOutlineX size={18} /></button>
            </div>

            <div style={{ padding: 14, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', marginBottom: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 10 }}>
              {selectedOrder.customerId && <div><div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Customer</div><div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{selectedOrder.customerId.name}</div></div>}
              {selectedOrder.customerId?.phone && <div><div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Phone</div><div className="tabular" style={{ fontSize: '0.86rem' }}>{selectedOrder.customerId.phone}</div></div>}
              {selectedOrder.tableId && <div><div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Table</div><div style={{ fontWeight: 600, fontSize: '0.86rem' }}>T-{selectedOrder.tableId.tableNumber || selectedOrder.tableId}</div></div>}
              {selectedOrder.assignedTo && <div><div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Chef</div><div style={{ fontWeight: 600, fontSize: '0.86rem', color: 'var(--info)' }}>{selectedOrder.assignedTo.name}</div></div>}
            </div>

            <div style={{ marginBottom: 16 }}>
              {selectedOrder.items.map((item, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 0', borderBottom: i < selectedOrder.items.length - 1 ? '1px solid var(--border-subtle)' : 'none' }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{item.name} ×{item.quantity}</div>
                      {item.notes && <div style={{ fontSize: '0.74rem', color: 'var(--accent)' }}>{item.notes}</div>}
                    </div>
                  </div>
                  <span className="tabular" style={{ fontWeight: 600 }}>₹{(item.price * item.quantity).toFixed(0)}</span>
                </div>
              ))}
            </div>

            <div style={{ padding: 14, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', marginBottom: 16, fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span style={{ color: 'var(--text-secondary)' }}>Subtotal</span><span className="tabular">₹{selectedOrder.subtotal?.toFixed(0)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span style={{ color: 'var(--text-secondary)' }}>CGST</span><span className="tabular">₹{(selectedOrder.taxAmount / 2).toFixed(2)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span style={{ color: 'var(--text-secondary)' }}>SGST</span><span className="tabular">₹{(selectedOrder.taxAmount / 2).toFixed(2)}</span></div>
              {selectedOrder.serviceCharge > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span style={{ color: 'var(--text-secondary)' }}>Service</span><span className="tabular">₹{selectedOrder.serviceCharge?.toFixed(0)}</span></div>}
              {selectedOrder.discount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, color: 'var(--success)' }}><span>Discount</span><span className="tabular">-₹{selectedOrder.discount?.toFixed(0)}</span></div>}
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 8, marginTop: 4, borderTop: '1px solid var(--border-default)', fontWeight: 800, fontSize: '1.08rem' }}>
                <span>Total</span><span className="tabular" style={{ color: 'var(--accent)' }}>₹{Number(selectedOrder.total || 0).toFixed(2)}</span>
              </div>
              {selectedOrder.paymentProviderPaymentId && (
                <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px dashed var(--border-default)', display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  <span>Payment ID</span>
                  <span className="mono" style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>{selectedOrder.paymentProviderPaymentId}</span>
                </div>
              )}
              {selectedOrder.paymentMethod === 'split' && selectedOrder.splitPayments?.length > 0 && (
                <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px dashed var(--border-default)' }}>
                  {selectedOrder.splitPayments.map((split, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 2 }}>
                      <span style={{ textTransform: 'uppercase', color: 'var(--text-secondary)' }}>{split.method}</span>
                      <span className="tabular" style={{ fontWeight: 600 }}>₹{split.amount?.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="btn btn-secondary btn-sm"
                style={{ flex: 1 }}
                onClick={() => {
                  try {
                    const html = generateBillHTML(selectedOrder, activeBranch);
                    const billWindow = window.open('', '_blank', 'width=500,height=700');
                    if (billWindow) { billWindow.document.write(html); billWindow.document.close(); }
                    else toast.error('Popup blocked! Allow popups to print the invoice.');
                  } catch (err) { toast.error('Print error: ' + err.message); }
                }}
              >
                <Printer size={14} /> Print Invoice
              </button>
              {selectedOrder.paymentStatus === 'paid' && selectedOrder.customerId?.phone && (
                <button
                  className="btn btn-success btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => {
                    let text = `*Receipt from ${activeBranch?.name || 'Restaurant'}*\n`;
                    text += `Order ID: #${selectedOrder.orderNumber || selectedOrder._id.slice(-5)}\n`;
                    text += `Type: ${(selectedOrder.orderType || 'dine-in').toUpperCase()}\n\n*Items:*\n`;
                    selectedOrder.items.forEach(item => { text += `• ${item.name} x${item.quantity} - ₹${item.price * item.quantity}\n`; });
                    text += `\nSubtotal: ₹${selectedOrder.subtotal?.toFixed(2)}\nCGST: ₹${(selectedOrder.taxAmount / 2).toFixed(2)}\nSGST: ₹${(selectedOrder.taxAmount / 2).toFixed(2)}\n*Total: ₹${selectedOrder.total?.toFixed(2)}*\n`;
                    if (selectedOrder.paymentMethod === 'split' && selectedOrder.splitPayments?.length > 0) {
                      text += `\n*Payment Breakdown:*\n`;
                      selectedOrder.splitPayments.forEach(sp => { text += `• ${sp.method.toUpperCase()}: ₹${sp.amount.toFixed(2)}\n`; });
                    } else if (selectedOrder.paymentMethod) {
                      text += `\nPaid via ${selectedOrder.paymentMethod.toUpperCase()}\n`;
                    }
                    text += `\nThank you for visiting!`;
                    window.open(`https://wa.me/91${selectedOrder.customerId.phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`, '_blank');
                  }}
                >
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
