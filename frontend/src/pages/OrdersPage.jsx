import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { generateBillHTML } from '../utils/printUtils';
import Dropdown from '../components/Dropdown';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlineX, HiOutlineCash, HiOutlineRefresh, HiOutlineSearch } from 'react-icons/hi';
import { useSocket } from '../context/SocketContext';
import SplitBillModal from '../components/SplitBillModal';
import Pagination from '../components/Pagination';

export default function OrdersPage() {
  const { user } = useAuth();
  const { activeBranch } = useBranch();
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [splitBillOrder, setSplitBillOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const [search, setSearch] = useState('');
  const [waiterFilter, setWaiterFilter] = useState('all');
  const [kitchenFilter, setKitchenFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  const { socket } = useSocket();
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

  const handlePayment = async (orderId, method) => {
    const res = await api.updatePayment(orderId, { paymentStatus: 'paid', paymentMethod: method });
    if (res.success) { toast.success('Payment recorded!'); loadOrders(); setSelectedOrder(null); }
  };

  const handleSplitPaymentSave = async (splits) => {
    const res = await api.updatePayment(splitBillOrder._id, { 
      paymentStatus: 'paid', 
      paymentMethod: 'split',
      splitPayments: splits 
    });
    if (res.success) { 
      toast.success('Split payment recorded!'); 
      loadOrders(); 
      setSplitBillOrder(null); 
      setSelectedOrder(null); 
    }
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

  const statusColors = {
    pending: { bg: 'var(--warning-bg)', color: 'var(--warning)' },
    confirmed: { bg: 'var(--info-bg)', color: 'var(--info)' },
    preparing: { bg: 'var(--secondary-light)', color: '#fff' },
    ready: { bg: 'var(--success-bg)', color: 'var(--success)' },
    served: { bg: 'var(--info-bg)', color: 'var(--info)' },
    completed: { bg: 'var(--success-bg)', color: 'var(--success)' },
    cancelled: { bg: 'var(--danger-bg)', color: 'var(--danger)' }
  };

  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="resto-loader"></div></div>;

  return (
    <div className="animate-fadeIn">
      <div className="flex-between" style={{ marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 className="page-title">Orders</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{orders.length} total orders today</p>
        </div>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', minWidth: 250 }}>
            <HiOutlineSearch style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input 
              className="input" 
              placeholder="Search by order#, table, name..." 
              value={search} 
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }} 
              style={{ paddingLeft: 36, height: 38 }} 
            />
          </div>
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
          <button className="btn btn-secondary" onClick={loadOrders}><HiOutlineRefresh /> Refresh</button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-1" style={{ marginBottom: 24, flexWrap: 'wrap' }}>
        {['all', 'pending', 'confirmed', 'preparing', 'ready', 'served', 'completed'].map(s => (
          <button key={s} className={`btn ${filter === s ? 'btn-primary' : 'btn-ghost'} btn-sm`}
            onClick={() => setFilter(s)} style={{ textTransform: 'capitalize' }}>
            {s} {s !== 'all' && <span style={{ marginLeft: 4, opacity: 0.7 }}>({orders.filter(o => o.status === s).length})</span>}
          </button>
        ))}
      </div>

      {/* Orders Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16, marginBottom: 24 }}>
        {paginatedOrders.map(order => {
          const sc = statusColors[order.status] || statusColors.pending;
          return (
            <div key={order._id} className="glass-card" style={{ padding: 20, cursor: 'pointer' }}
              onClick={() => setSelectedOrder(order)}>
              <div className="flex-between" style={{ marginBottom: 12 }}>
                <div>
                  <span style={{ fontSize: '1rem', fontWeight: 700, fontFamily: 'var(--font-heading)' }}>{order.orderNumber?.startsWith('ORD-') ? order.orderNumber : `#${order.orderNumber}`}</span>
                  <span className="badge" style={{ background: sc.bg, color: sc.color, marginLeft: 8, textTransform: 'capitalize' }}>{order.status}</span>
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              {/* Table & Customer */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: 12, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {order.tableId && <span style={{ whiteSpace: 'nowrap' }}>🪑 Table {order.tableId.tableNumber || order.tableId}</span>}
                {order.customerId && <span style={{ whiteSpace: 'nowrap' }}>👤 {order.customerId.name?.split(' ')[0] || 'Walk-in'}</span>}
                <span className={`badge ${order.orderType === 'dine-in' ? 'badge-info' : order.orderType === 'takeaway' ? 'badge-warning' : 'badge-accent'}`} style={{ fontSize: '0.65rem', whiteSpace: 'nowrap', padding: '2px 6px' }}>
                  {order.orderType}
                </span>
                {order.assignedTo && (
                  <span className="badge" style={{ background: 'rgba(99, 102, 241, 0.12)', color: 'var(--secondary)', fontSize: '0.65rem', whiteSpace: 'nowrap', padding: '2px 6px' }}>
                    👨‍🍳 {order.assignedTo.name?.split(' ')[0]}
                  </span>
                )}
                {(order.tableId?.assignedWaiter || order.createdBy) && (
                  <span className="badge" style={{ background: 'var(--accent-glow)', color: 'var(--accent)', fontSize: '0.65rem', whiteSpace: 'nowrap', padding: '2px 6px' }}>
                    💁‍♂️ {order.tableId?.assignedWaiter?.name?.split(' ')[0] || order.createdBy?.name?.split(' ')[0]}
                  </span>
                )}
                {order.estimatedPrepTime > 0 && !['served', 'completed', 'cancelled'].includes(order.status) && (
                  <span className="badge" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', fontSize: '0.65rem', whiteSpace: 'nowrap', padding: '2px 6px' }}>
                    ⏱️ ~{order.estimatedPrepTime}m
                  </span>
                )}
              </div>

              {/* Items */}
              <div style={{ marginBottom: 12 }}>
                {order.items.slice(0, 3).map((item, i) => (
                  <div key={i} className="flex-between" style={{ padding: '4px 0', fontSize: '0.85rem' }}>
                    <div className="flex gap-1" style={{ alignItems: 'center' }}>
                      <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 14, height: 14 }} />
                      <span>{item.name} ×{item.quantity}</span>
                    </div>
                    <span style={{ color: 'var(--text-secondary)' }}>₹{item.price * item.quantity}</span>
                  </div>
                ))}
                {order.items.length > 3 && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>+{order.items.length - 3} more items</div>}
              </div>

              {/* Total & Payment */}
              <div className="flex-between" style={{ paddingTop: 12, borderTop: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '1.1rem', fontWeight: 700 }}>₹{order.total?.toFixed(0)}</span>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {order.paymentMethod && order.paymentMethod !== '' && (
                    <span style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{order.paymentMethod === 'split' ? '🔀 SPLIT' : order.paymentMethod}</span>
                  )}
                  <span className={`badge ${order.paymentStatus === 'paid' ? 'badge-success' : 'badge-warning'}`}>
                    {order.paymentStatus === 'paid' ? '✓ Paid' : 'Unpaid'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
        {paginatedOrders.length === 0 && (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
            No orders match your search.
          </div>
        )}
      </div>

      {filtered.length > 0 && (
        <Pagination 
          currentPage={currentPage}
          totalItems={filtered.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
        />
      )}

      {filtered.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">📋</div>
          <div className="empty-state-title">No {filter === 'all' ? '' : filter} orders</div>
          <div className="empty-state-text">Orders will appear here when customers or waiters place them</div>
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 600 }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">{selectedOrder.orderNumber?.startsWith('ORD-') ? selectedOrder.orderNumber : `Order #${selectedOrder.orderNumber}`}</h3>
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
                {selectedOrder.estimatedPrepTime > 0 && <div><span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>ETA</span><br/><span style={{ fontWeight: 600 }}>⏱️ ~{selectedOrder.estimatedPrepTime}m</span></div>}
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
              {selectedOrder.status === 'pending' && (
                <>
                  <button className="btn btn-primary btn-sm" onClick={() => { handleStatusUpdate(selectedOrder._id, 'confirmed'); setSelectedOrder(null); }}>✓ Confirm</button>
                  <button className="btn btn-danger btn-sm" onClick={() => { handleStatusUpdate(selectedOrder._id, 'cancelled'); setSelectedOrder(null); }}>✕ Cancel</button>
                </>
              )}
              {selectedOrder.status === 'confirmed' && (
                <button className="btn btn-primary btn-sm" onClick={() => { handleStatusUpdate(selectedOrder._id, 'preparing'); setSelectedOrder(null); }}>🔥 Start Preparing</button>
              )}
              {selectedOrder.status === 'ready' && (
                <button className="btn btn-primary btn-sm" onClick={() => { handleStatusUpdate(selectedOrder._id, 'served'); setSelectedOrder(null); }}>🍽️ Mark Served</button>
              )}
              {selectedOrder.paymentStatus !== 'paid' && user?.role !== 'waiter' && (
                <>
                  <button className="btn btn-success btn-sm" onClick={() => handlePayment(selectedOrder._id, 'cash')}><HiOutlineCash /> Cash</button>
                  <button className="btn btn-success btn-sm" onClick={() => handlePayment(selectedOrder._id, 'upi')}>📱 UPI</button>
                  <button className="btn btn-success btn-sm" onClick={() => handlePayment(selectedOrder._id, 'card')}>💳 Card</button>
                  <button className="btn btn-secondary btn-sm" onClick={() => setSplitBillOrder(selectedOrder)}>🔀 Split Bill</button>
                </>
              )}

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
                  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 448 512" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg" style={{ marginRight: 4 }}><path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zM223.9 414.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 334.3l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z"></path></svg>
                  Share on WhatsApp
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Split Bill Modal */}
      {splitBillOrder && (
        <SplitBillModal 
          order={splitBillOrder} 
          onSave={handleSplitPaymentSave} 
          onClose={() => setSplitBillOrder(null)} 
        />
      )}
    </div>
  );
}

