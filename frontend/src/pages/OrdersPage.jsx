import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlineX, HiOutlineCash, HiOutlineRefresh } from 'react-icons/hi';
import { useSocket } from '../context/SocketContext';

export default function OrdersPage() {
  const { activeBranch } = useBranch();
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  const { socket } = useSocket();

  useEffect(() => {
    if (activeBranch?._id) {
      loadOrders();
    }
  }, [activeBranch]);

  useEffect(() => {
    if (socket) {
      const handleUpdate = () => loadOrders();
      socket.on('newOrder', handleUpdate);
      socket.on('orderUpdate', handleUpdate);
      return () => {
        socket.off('newOrder', handleUpdate);
        socket.off('orderUpdate', handleUpdate);
      };
    }
  }, [socket]);

  const loadOrders = async () => {
    const res = await api.getOrders(activeBranch._id);
    if (res.success) setOrders(res.data);
    setLoading(false);
  };

  const handleStatusUpdate = async (orderId, status) => {
    const res = await api.updateOrderStatus(orderId, { status });
    if (res.success) { toast.success(`Order ${status}`); loadOrders(); }
  };

  const handlePayment = async (orderId, method) => {
    const res = await api.updatePayment(orderId, { paymentStatus: 'paid', paymentMethod: method });
    if (res.success) { toast.success('Payment recorded!'); loadOrders(); setSelectedOrder(null); }
  };

  const filtered = filter === 'all' ? orders : orders.filter(o => o.status === filter);

  const statusColors = {
    pending: { bg: 'var(--warning-bg)', color: 'var(--warning)' },
    confirmed: { bg: 'var(--info-bg)', color: 'var(--info)' },
    preparing: { bg: 'var(--secondary-light)', color: '#fff' },
    ready: { bg: 'var(--success-bg)', color: 'var(--success)' },
    served: { bg: 'var(--info-bg)', color: 'var(--info)' },
    completed: { bg: 'var(--success-bg)', color: 'var(--success)' },
    cancelled: { bg: 'var(--danger-bg)', color: 'var(--danger)' }
  };

  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="animate-spin" style={{ width: 40, height: 40, border: '3px solid var(--glass-border)', borderTop: '3px solid var(--accent)', borderRadius: '50%' }} /></div>;

  return (
    <div className="animate-fadeIn">
      <div className="flex-between" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="page-title">Orders</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{orders.length} total orders today</p>
        </div>
        <button className="btn btn-secondary" onClick={loadOrders}><HiOutlineRefresh /> Refresh</button>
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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: 16 }}>
        {filtered.map(order => {
          const sc = statusColors[order.status] || statusColors.pending;
          return (
            <div key={order._id} className="glass-card" style={{ padding: 20, cursor: 'pointer' }}
              onClick={() => setSelectedOrder(order)}>
              <div className="flex-between" style={{ marginBottom: 12 }}>
                <div>
                  <span style={{ fontSize: '1rem', fontWeight: 700, fontFamily: 'var(--font-heading)' }}>#{order.orderNumber}</span>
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
                {order.createdBy && (
                  <span className="badge" style={{ background: 'var(--accent-glow)', color: 'var(--accent)', fontSize: '0.65rem', whiteSpace: 'nowrap', padding: '2px 6px' }}>
                    💁‍♂️ {order.createdBy.name?.split(' ')[0]}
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
                <span className={`badge ${order.paymentStatus === 'paid' ? 'badge-success' : 'badge-warning'}`}>
                  {order.paymentStatus === 'paid' ? '✓ Paid' : 'Unpaid'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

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
                <h3 className="modal-title">Order #{selectedOrder.orderNumber}</h3>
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
                {selectedOrder.createdBy && <div><span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>WAITER</span><br/><span style={{ fontWeight: 600, color: '#ff6b35' }}>💁‍♂️ {selectedOrder.createdBy.name}</span></div>}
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
              <div className="flex-between" style={{ marginBottom: 6 }}><span style={{ color: 'var(--text-secondary)' }}>Tax</span><span>₹{selectedOrder.taxAmount?.toFixed(0)}</span></div>
              {selectedOrder.serviceCharge > 0 && <div className="flex-between" style={{ marginBottom: 6 }}><span style={{ color: 'var(--text-secondary)' }}>Service</span><span>₹{selectedOrder.serviceCharge?.toFixed(0)}</span></div>}
              <div className="flex-between" style={{ paddingTop: 8, borderTop: '1px solid var(--glass-border)', fontWeight: 700, fontSize: '1.1rem' }}><span>Total</span><span>₹{selectedOrder.total?.toFixed(0)}</span></div>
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
              {selectedOrder.paymentStatus !== 'paid' && (
                <>
                  <button className="btn btn-success btn-sm" onClick={() => handlePayment(selectedOrder._id, 'cash')}><HiOutlineCash /> Cash</button>
                  <button className="btn btn-success btn-sm" onClick={() => handlePayment(selectedOrder._id, 'upi')}>📱 UPI</button>
                  <button className="btn btn-success btn-sm" onClick={() => handlePayment(selectedOrder._id, 'card')}>💳 Card</button>
                </>
              )}

              {/* Print Bill */}
              <button className="btn btn-ghost btn-sm" style={{ width: '100%' }}
                onClick={() => {
                  const billWindow = window.open('', '_blank', 'width=500,height=700');
                  billWindow.document.write(generateBillHTML(selectedOrder, restaurant));
                }}>
                🖨️ Print Invoice
              </button>

              {/* WhatsApp Sharing */}
              {selectedOrder.paymentStatus === 'paid' && selectedOrder.customerId?.phone && (
                <button 
                  className="btn btn-success btn-sm" 
                  style={{ width: '100%' }}
                  onClick={() => {
                    let text = `*🧾 Bill from ${restaurant?.name || 'Restaurant'}*\n`;
                    text += `Order ID: #${selectedOrder.orderNumber}\n`;
                    text += `Type: ${selectedOrder.orderType.toUpperCase()}\n\n`;
                    text += `*Items:*\n`;
                    selectedOrder.items.forEach(item => {
                      text += `• ${item.name} x${item.quantity} - ₹${item.price * item.quantity}\n`;
                    });
                    text += `\nSubtotal: ₹${selectedOrder.subtotal?.toFixed(2)}`;
                    text += `\nTax: ₹${selectedOrder.taxAmount?.toFixed(2)}`;
                    text += `\n*Total: ₹${selectedOrder.total?.toFixed(2)}*\n\nThank you for visiting!`;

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

function generateBillHTML(order, restaurant) {
  const items = order.items?.map(i => `
    <tr style="border-bottom:1px solid #eee">
      <td style="padding:10px 0;font-weight:500">${i.isVeg ? '🟢' : '🔴'} ${i.name}</td>
      <td style="text-align:center;padding:10px 0">${i.quantity}</td>
      <td style="text-align:right;padding:10px 0">₹${(i.price * i.quantity).toFixed(0)}</td>
    </tr>
  `).join('');

  return `<!DOCTYPE html><html><head><title>Invoice - ${order.orderNumber}</title>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700;800&display=swap');
      body{font-family:'Inter',sans-serif;max-width:500px;margin:20px auto;padding:40px;color:#1a1a2e;background:#fff;border:1px solid #eee;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,0.05)}
      h1{font-size:24px;font-weight:800;margin:0;color:#ff6b35}
      .header{display:flex;justify-content:space-between;border-bottom:2px solid #ff6b35;padding-bottom:20px;margin-bottom:30px}
      .section{display:flex;justify-content:space-between;margin-bottom:30px;font-size:13px}
      .section div{flex:1}
      table{width:100%;border-collapse:collapse;margin:20px 0}
      th{text-align:left;font-size:11px;color:#888;text-transform:uppercase;border-bottom:2px solid #eee;padding-bottom:10px}
      .total-row{display:flex;justify-content:space-between;margin-bottom:8px;font-size:14px}
      .grand-total{display:flex;justify-content:space-between;margin-top:15px;padding-top:15px;border-top:2px solid #ff6b35;font-size:20px;font-weight:800}
      .footer{margin-top:50px;text-align:center;font-size:11px;color:#888;border-top:1px dashed #eee;padding-top:20px}
      @media print{body{box-shadow:none;border:none;max-width:100%;margin:0;padding:20px} button{display:none}}
    </style></head>
    <body>
    <div class="header">
      <div><h1>TAX INVOICE</h1><p style="margin:5px 0;font-size:12px;color:#888">Generated via RestoOS</p></div>
      <div style="text-align:right">
        <h2 style="margin:0;font-size:16px">${restaurant?.name || 'Restaurant'}</h2>
        <p style="margin:2px 0;font-size:12px;color:#666">${restaurant?.address?.city || ''}</p>
      </div>
    </div>
    
    <div class="section">
      <div>
        <p style="color:#888;margin-bottom:5px">FROM</p>
        <p style="font-weight:700;margin:0">${restaurant?.name}</p>
        <p style="margin:2px 0">${restaurant?.address?.street}</p>
        <p style="margin:2px 0">Phone: ${restaurant?.contact?.phone}</p>
        ${restaurant?.gstNumber ? `<p style="margin:2px 0;color:#ff6b35;font-weight:700">GSTIN: ${restaurant.gstNumber}</p>` : ''}
      </div>
      <div style="text-align:right">
        <p style="color:#888;margin-bottom:5px">TO</p>
        <p style="font-weight:700;margin:0">${order.customerId?.name || 'Walk-in'}</p>
        <p style="margin:2px 0">${order.customerId?.phone || ''}</p>
        <p style="margin:10px 0 0;font-weight:700;color:#888">INVOICE: ${order.orderNumber}</p>
        <p style="margin:2px 0;font-size:12px">${new Date(order.createdAt).toLocaleString('en-IN')}</p>
      </div>
    </div>

    <table>
      <thead><tr><th>Item Description</th><th style="text-align:center">Qty</th><th style="text-align:right">Amount</th></tr></thead>
      <tbody>${items}</tbody>
    </table>

    <div style="margin-top:20px;display:flex;justify-content:flex-end">
      <div style="width:200px">
        <div class="total-row"><span>Subtotal</span><span>₹${order.subtotal?.toFixed(2)}</span></div>
        <div class="total-row"><span>Tax (${restaurant?.settings?.taxRate || 5}%)</span><span>₹${order.taxAmount?.toFixed(2)}</span></div>
        ${order.serviceCharge > 0 ? `<div class="total-row"><span>Service Charge</span><span>₹${order.serviceCharge?.toFixed(2)}</span></div>` : ''}
        <div class="grand-total"><span>TOTAL</span><span style="color:#ff6b35">₹${order.total?.toFixed(2)}</span></div>
      </div>
    </div>

    <div class="footer">
      <p style="font-weight:700;color:#1a1a2e">Thank you for dining with us! 🙏</p>
      <p>Visit us again at ${restaurant?.contact?.website || ''}</p>
      <div style="margin-top:20px"><button onclick="window.print()" style="padding:12px 35px;font-size:14px;cursor:pointer;border:none;background:#ff6b35;color:#fff;border-radius:10px;font-weight:700;box-shadow:0 4px 15px rgba(255,107,53,0.3)">🖨️ Print Invoice</button></div>
    </div>
    </body></html>`;
}

