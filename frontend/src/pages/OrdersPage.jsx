import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { generateBillHTML } from '../utils/printUtils';
import Dropdown from '../components/Dropdown';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlineX, HiOutlineRefresh, HiOutlineSearch } from 'react-icons/hi';
import { Printer, Clock, ChefHat, User, Armchair, ClipboardList } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import PaymentActions from '../components/PaymentActions';
import Pagination from '../components/Pagination';
import PageLoader from '../components/PageLoader';

export default function OrdersPage() {
  const { user } = useAuth();
  const { activeBranch } = useBranch();
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [waiterFilter, setWaiterFilter] = useState('all');
  const [kitchenFilter, setKitchenFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  const { socket } = useSocket();
  const [searchParams, setSearchParams] = useSearchParams();
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    if (activeBranch?._id) {
      loadOrders();
    }
    return () => {
      mountedRef.current = false;
    };
  }, [activeBranch]);

  useEffect(() => {
    if (socket) {
      const handleUpdate = () => {
        if (mountedRef.current) loadOrders();
      };
      socket.on('newOrder', handleUpdate);
      socket.on('orderUpdate', handleUpdate);
      return () => {
        socket.off('newOrder', handleUpdate);
        socket.off('orderUpdate', handleUpdate);
      };
    }
  }, [socket, activeBranch]);

  useEffect(() => {
    const orderIdParam = searchParams.get('id');
    if (orderIdParam && orders.length > 0) {
      const match = orders.find(o => o._id === orderIdParam);
      if (match) {
        setSelectedOrder(match);
        searchParams.delete('id');
        setSearchParams(searchParams, { replace: true });
      }
    }
  }, [orders, searchParams, setSearchParams]);

  const loadOrders = async () => {
    if (!activeBranch?._id) return;
    const res = await api.getOrders(activeBranch._id);
    if (mountedRef.current && res && res.success) {
      if (user?.role === 'waiter') {
        const myOrders = res.data.filter(o =>
          o.createdBy?._id === user._id ||
          o.tableId?.assignedWaiter?._id === user._id ||
          o.tableId?.assignedWaiter === user._id
        );
        setOrders(myOrders);
      } else {
        setOrders(res.data);
      }
    }
    if (mountedRef.current) {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (orderId, status) => {
    const res = await api.updateOrderStatus(orderId, { status });
    if (res.success) { toast.success(`Order ${status}`); loadOrders(); }
  };

  const filteredByStatus = filter === 'all' ? orders : orders.filter(o => o.status === filter);

  let filtered = filteredByStatus.filter(o =>
    o.orderNumber?.toString().includes(search) ||
    (o.tableId?.tableNumber && o.tableId.tableNumber.toString().includes(search)) ||
    (o.customerId?.name && o.customerId.name.toLowerCase().includes(search.toLowerCase())) ||
    (o.customerId?.phone && o.customerId.phone.includes(search))
  );

  if (waiterFilter !== 'all') {
    filtered = filtered.filter(o => (o.tableId?.assignedWaiter?.name || o.createdBy?.name) === waiterFilter);
  }

  if (kitchenFilter !== 'all') {
    filtered = filtered.filter(o => o.assignedTo?.name === kitchenFilter);
  }

  const paginatedOrders = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const statusMeta = {
    pending: { bg: 'var(--warning-bg)', color: 'var(--warning)', border: 'var(--warning)' },
    confirmed: { bg: 'var(--info-bg)', color: 'var(--info)', border: 'var(--info)' },
    preparing: { bg: 'var(--secondary-bg)', color: 'var(--secondary)', border: 'var(--secondary)' },
    ready: { bg: 'var(--success-bg)', color: 'var(--success)', border: 'var(--success)' },
    served: { bg: 'var(--info-bg)', color: 'var(--info)', border: 'var(--info)' },
    completed: { bg: 'var(--success-bg)', color: 'var(--success)', border: 'var(--success)' },
    cancelled: { bg: 'var(--danger-bg)', color: 'var(--danger)', border: 'var(--danger)' }
  };

  if (loading) return <PageLoader sublabel="Loading live orders..." />;

  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <div>
          <h1 className="page-title">Live Orders</h1>
          <p className="page-subtitle tabular">{orders.length} active & recent orders today</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="search-wrap" style={{ minWidth: 230 }}>
            <span className="search-icon"><HiOutlineSearch size={16} /></span>
            <input
              className="input"
              placeholder="Search order #, table, guest..."
              value={search}
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
            />
          </div>
          <Dropdown
            value={waiterFilter}
            onChange={setWaiterFilter}
            options={[
              { value: 'all', label: 'All Waiters' },
              ...Array.from(new Set(orders.map(o => o.tableId?.assignedWaiter?.name || o.createdBy?.name).filter(Boolean))).map(w => ({ value: w, label: w }))
            ]}
            style={{ width: 145 }}
          />
          <Dropdown
            value={kitchenFilter}
            onChange={setKitchenFilter}
            options={[
              { value: 'all', label: 'All Chefs' },
              ...Array.from(new Set(orders.map(o => o.assignedTo?.name).filter(Boolean))).map(k => ({ value: k, label: k }))
            ]}
            style={{ width: 145 }}
          />
          <button className="btn btn-secondary" onClick={loadOrders}>
            <HiOutlineRefresh size={16} /> Refresh
          </button>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div style={{ marginBottom: 20, overflowX: 'auto' }}>
        <div className="tabs">
          {['all', 'pending', 'confirmed', 'preparing', 'ready', 'served', 'completed'].map(s => {
            const count = s === 'all' ? orders.length : orders.filter(o => o.status === s).length;
            return (
              <button
                key={s}
                className={`tab-btn ${filter === s ? 'active' : ''}`}
                onClick={() => { setFilter(s); setCurrentPage(1); }}
                style={{ textTransform: 'capitalize' }}
              >
                {s}
                <span className="tabular" style={{
                  fontSize: '0.7rem', padding: '1px 6px', borderRadius: 999,
                  background: filter === s ? 'var(--accent-glow)' : 'var(--bg-secondary)',
                  color: filter === s ? 'var(--accent)' : 'var(--text-muted)'
                }}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders Grid */}
      {filtered.length === 0 ? (
        <div className="glass-card">
          <div className="empty-state">
            <div className="empty-state-icon"><ClipboardList size={24} /></div>
            <div className="empty-state-title">No {filter === 'all' ? '' : filter} orders</div>
            <div className="empty-state-text">Orders placed via QR menu, POS, or staff will appear here in real time.</div>
          </div>
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 16, marginBottom: 20 }}>
            {paginatedOrders.map(order => {
              const sc = statusMeta[order.status] || statusMeta.pending;
              return (
                <div
                  key={order._id}
                  className="glass-card interactive clickable"
                  style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}
                  onClick={() => setSelectedOrder(order)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span className="mono" style={{ fontSize: '0.94rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {order.orderNumber?.startsWith('ORD-') ? order.orderNumber : `#${order.orderNumber}`}
                      </span>
                      <span className="badge" style={{ background: sc.bg, color: sc.color, textTransform: 'capitalize' }}>
                        {order.status}
                      </span>
                    </div>
                    <span className="tabular" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  {/* Metadata Chips */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                    {order.tableId && (
                      <span className="badge badge-neutral">
                        <Armchair size={11} /> T-{order.tableId.tableNumber || order.tableId}
                      </span>
                    )}
                    {order.customerId && (
                      <span className="badge badge-neutral">
                        <User size={11} /> {order.customerId.name?.split(' ')[0] || 'Walk-in'}
                      </span>
                    )}
                    <span className={`badge ${order.orderType === 'dine-in' ? 'badge-info' : order.orderType === 'takeaway' ? 'badge-warning' : 'badge-accent'}`} style={{ textTransform: 'capitalize' }}>
                      {order.orderType}
                    </span>
                    {order.assignedTo && (
                      <span className="badge" style={{ background: 'var(--secondary-bg)', color: 'var(--secondary)' }}>
                        <ChefHat size={11} /> {order.assignedTo.name?.split(' ')[0]}
                      </span>
                    )}
                    {order.estimatedPrepTime > 0 && !['served', 'completed', 'cancelled'].includes(order.status) && (
                      <span className="badge badge-neutral tabular">
                        <Clock size={11} /> ~{order.estimatedPrepTime}m
                      </span>
                    )}
                  </div>

                  {/* Items Preview */}
                  <div style={{
                    padding: '10px 12px', background: 'var(--bg-tertiary)',
                    borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)',
                    display: 'flex', flexDirection: 'column', gap: 6, flex: 1
                  }}>
                    {order.items.slice(0, 3).map((item, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                          <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 13, height: 13 }} />
                          <span className="truncate">{item.name}</span>
                          <span className="tabular" style={{ color: 'var(--text-muted)', fontSize: '0.78rem', flexShrink: 0 }}>×{item.quantity}</span>
                        </div>
                        <span className="tabular" style={{ color: 'var(--text-secondary)', fontWeight: 600, flexShrink: 0 }}>
                          ₹{item.price * item.quantity}
                        </span>
                      </div>
                    ))}
                    {order.items.length > 3 && (
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                        +{order.items.length - 3} more item{order.items.length - 3 > 1 ? 's' : ''}
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
                    <span className="tabular" style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      ₹{order.total?.toFixed(0)}
                    </span>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      {order.paymentMethod && order.paymentMethod !== '' && (
                        <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                          {order.paymentMethod === 'split' ? 'Split' : order.paymentMethod}
                        </span>
                      )}
                      <span className={`badge ${order.paymentStatus === 'paid' ? 'badge-success' : 'badge-warning'}`}>
                        {order.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="glass-card" style={{ overflow: 'hidden' }}>
            <Pagination
              currentPage={currentPage}
              totalItems={filtered.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
            />
          </div>
        </>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 580 }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title mono">
                  {selectedOrder.orderNumber?.startsWith('ORD-') ? selectedOrder.orderNumber : `Order #${selectedOrder.orderNumber}`}
                </h3>
                <p className="tabular" style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  {new Date(selectedOrder.createdAt).toLocaleString('en-IN')}
                </p>
              </div>
              <button className="btn-icon sm" onClick={() => setSelectedOrder(null)}><HiOutlineX size={18} /></button>
            </div>

            {/* Structured Info Grid */}
            <div style={{
              padding: 14, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)', marginBottom: 18,
              display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 12
            }}>
              {selectedOrder.customerId && (
                <div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Customer</div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem', marginTop: 2 }}>{selectedOrder.customerId.name}</div>
                </div>
              )}
              {selectedOrder.customerId?.phone && (
                <div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Phone</div>
                  <div className="tabular" style={{ fontSize: '0.88rem', marginTop: 2 }}>{selectedOrder.customerId.phone}</div>
                </div>
              )}
              {selectedOrder.tableId && (
                <div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Table</div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem', marginTop: 2 }}>T-{selectedOrder.tableId.tableNumber || selectedOrder.tableId}</div>
                </div>
              )}
              {selectedOrder.assignedTo && (
                <div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Chef</div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--secondary)', marginTop: 2 }}>{selectedOrder.assignedTo.name}</div>
                </div>
              )}
              {(selectedOrder.tableId?.assignedWaiter || selectedOrder.createdBy) && (
                <div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Waiter</div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--accent)', marginTop: 2 }}>
                    {selectedOrder.tableId?.assignedWaiter?.name || selectedOrder.createdBy?.name}
                  </div>
                </div>
              )}
              {selectedOrder.estimatedPrepTime > 0 && (
                <div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>ETA</div>
                  <div className="tabular" style={{ fontWeight: 600, fontSize: '0.88rem', marginTop: 2 }}>~{selectedOrder.estimatedPrepTime} min</div>
                </div>
              )}
            </div>

            {/* Items */}
            <div style={{ marginBottom: 18 }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Order Items
              </div>
              {selectedOrder.items.map((item, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: i < selectedOrder.items.length - 1 ? '1px solid var(--border-subtle)' : 'none' }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{item.name} ×{item.quantity}</div>
                      {item.notes && <div style={{ fontSize: '0.76rem', color: 'var(--accent)', marginTop: 2 }}>Note: {item.notes}</div>}
                    </div>
                  </div>
                  <span className="tabular" style={{ fontWeight: 600 }}>₹{(item.price * item.quantity).toFixed(0)}</span>
                </div>
              ))}
            </div>

            {/* Bill Breakdown */}
            <div style={{ padding: 16, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', marginBottom: 18, fontSize: '0.86rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ color: 'var(--text-secondary)' }}>Subtotal</span><span className="tabular">₹{selectedOrder.subtotal?.toFixed(0)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ color: 'var(--text-secondary)' }}>CGST</span><span className="tabular">₹{(selectedOrder.taxAmount / 2).toFixed(2)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ color: 'var(--text-secondary)' }}>SGST</span><span className="tabular">₹{(selectedOrder.taxAmount / 2).toFixed(2)}</span></div>
              {selectedOrder.serviceCharge > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ color: 'var(--text-secondary)' }}>Service Charge</span><span className="tabular">₹{selectedOrder.serviceCharge?.toFixed(0)}</span></div>}
              {selectedOrder.discount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ color: 'var(--success)' }}>Discount</span><span className="tabular" style={{ color: 'var(--success)' }}>-₹{selectedOrder.discount?.toFixed(0)}</span></div>}
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 10, marginTop: 4, borderTop: '1px solid var(--border-default)', fontWeight: 800, fontSize: '1.08rem' }}>
                <span>Total</span><span className="tabular" style={{ color: 'var(--accent)' }}>₹{Number(selectedOrder.total || 0).toFixed(2)}</span>
              </div>

              {selectedOrder.paymentProviderPaymentId && (
                <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px dashed var(--border-default)', display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  <span>Payment ID</span>
                  <span className="mono" style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>{selectedOrder.paymentProviderPaymentId}</span>
                </div>
              )}
              {selectedOrder.paymentMethod === 'split' && selectedOrder.splitPayments?.length > 0 && (
                <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px dashed var(--border-default)' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase' }}>Split Breakdown</div>
                  {selectedOrder.splitPayments.map((split, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 3 }}>
                      <span style={{ textTransform: 'uppercase', color: 'var(--text-secondary)' }}>{split.method}</span>
                      <span className="tabular" style={{ fontWeight: 600 }}>₹{split.amount?.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {selectedOrder.status === 'pending' && (
                  <>
                    <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => { handleStatusUpdate(selectedOrder._id, 'confirmed'); setSelectedOrder(null); }}>Confirm Order</button>
                    <button className="btn btn-danger-outline btn-sm" onClick={() => { handleStatusUpdate(selectedOrder._id, 'cancelled'); setSelectedOrder(null); }}>Cancel</button>
                  </>
                )}
                {selectedOrder.status === 'confirmed' && (
                  <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => { handleStatusUpdate(selectedOrder._id, 'preparing'); setSelectedOrder(null); }}>Start Preparing</button>
                )}
                {selectedOrder.status === 'ready' && (
                  <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => { handleStatusUpdate(selectedOrder._id, 'served'); setSelectedOrder(null); }}>Mark Served</button>
                )}
              </div>

              <PaymentActions
                order={selectedOrder}
                restaurant={activeBranch}
                mode="staff"
                disabled={user?.role === 'waiter'}
                onComplete={() => {
                  loadOrders();
                  setSelectedOrder(null);
                }}
              />

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => {
                    try {
                      const html = generateBillHTML(selectedOrder, activeBranch);
                      const billWindow = window.open('', '_blank', 'width=500,height=700');
                      if (billWindow) {
                        billWindow.document.write(html);
                        billWindow.document.close();
                      } else {
                        toast.error('Popup blocked! Allow popups to print the invoice.');
                      }
                    } catch (err) {
                      toast.error('Print error: ' + err.message);
                    }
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
                      text += `Order ID: #${selectedOrder.orderNumber}\n`;
                      text += `Type: ${selectedOrder.orderType.toUpperCase()}\n\n`;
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
                    Share on WhatsApp
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
