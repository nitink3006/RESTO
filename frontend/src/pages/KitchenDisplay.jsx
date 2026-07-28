import { useState, useEffect, useRef } from 'react';
let globalAudioCtx = null;
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import { useSocket } from '../context/SocketContext';
import toast from 'react-hot-toast';

export default function KitchenDisplay() {
  const { user } = useAuth();
  const { activeBranch } = useBranch();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const isKitchenMember = user?.role === 'kitchen';

  const { socket } = useSocket();

  const mountedRef = useRef(true);
  const updateTimerRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    if (activeBranch?._id) {
      loadOrders();
    }
    return () => {
      mountedRef.current = false;
      if (updateTimerRef.current) clearTimeout(updateTimerRef.current);
    };
  }, [activeBranch]);

  const debouncedLoadOrders = () => {
    if (updateTimerRef.current) clearTimeout(updateTimerRef.current);
    updateTimerRef.current = setTimeout(() => {
      loadOrders();
    }, 300);
  };

  useEffect(() => {
    if (socket) {
      const handleKitchenAssigned = () => {
        playAlert();
        toast('🔔 New Order Assigned!', { icon: '🍳', duration: 5000 });
        debouncedLoadOrders();
      };
      const handleKitchenRemoved = ({ orderId }) => {
        if (mountedRef.current) {
          setOrders(prev => prev.filter(o => o._id !== orderId));
        }
        toast('Order reassigned to another member', { icon: '🔄' });
      };
      const handleNewOrder = () => {
        playAlert();
        toast('🔔 New Order!', { icon: '🍳', duration: 5000 });
        debouncedLoadOrders();
      };
      const handleUpdate = () => debouncedLoadOrders();

      if (isKitchenMember && user?._id) {
        socket.on('kitchenOrderAssigned', handleKitchenAssigned);
        socket.on('kitchenOrderRemoved', handleKitchenRemoved);
      } else {
        socket.on('newOrder', handleNewOrder);
      }
      
      socket.on('orderUpdate', handleUpdate);
      socket.on('orderReassigned', handleUpdate);

      return () => {
        if (updateTimerRef.current) clearTimeout(updateTimerRef.current);
        if (isKitchenMember && user?._id) {
          socket.off('kitchenOrderAssigned', handleKitchenAssigned);
          socket.off('kitchenOrderRemoved', handleKitchenRemoved);
        } else {
          socket.off('newOrder', handleNewOrder);
        }
        socket.off('orderUpdate', handleUpdate);
        socket.off('orderReassigned', handleUpdate);
      };
    }
  }, [socket, isKitchenMember, user]);

  const loadOrders = async () => {
    if (!activeBranch?._id) return;
    let res;
    if (isKitchenMember) {
      // Kitchen member sees only their orders
      res = await api.getMyKitchenOrders(activeBranch._id);
    } else {
      // Owner/staff sees all active orders
      res = await api.getOrders(activeBranch._id, '?status=pending&status=confirmed&status=preparing&status=ready&status=served');
    }
    if (mountedRef.current && res && res.success) {
      const active = res.data.filter(o => !['completed', 'cancelled'].includes(o.status));
      setOrders(active);
    }
    if (mountedRef.current) {
      setLoading(false);
    }
  };

  const playAlert = () => {
    try {
      const audio = new Audio('https://actions.google.com/sounds/v1/alarms/dinner_bell_triangle.ogg');
      audio.volume = 0.8;
      audio.play().catch(err => console.log('Autoplay blocked:', err));
    } catch (e) {
      console.error("Audio play failed:", e);
    }
  };

  const handleItemStatus = async (orderId, itemId, newStatus) => {
    const res = await api.updateItemStatus(orderId, itemId, { status: newStatus });
    if (res.success) {
      toast.success(`Item → ${newStatus}`);
      loadOrders();
    }
  };

  const handleOrderStatus = async (orderId, status) => {
    const res = await api.updateOrderStatus(orderId, { status });
    if (res.success) { toast.success(`Order → ${status}`); loadOrders(); }
  };

  const handleDragStart = (e, orderId) => {
    if (window.navigator && window.navigator.vibrate) window.navigator.vibrate(30);
    e.dataTransfer.setData('orderId', orderId);
    e.currentTarget.style.opacity = '0.4';
  };

  const handleDragEnd = (e) => {
    e.currentTarget.style.opacity = '1';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
  };

  const handleDragLeave = (e) => {
    e.currentTarget.style.background = 'var(--bg-secondary)';
  };

  const handleDrop = (e, newStatus) => {
    e.preventDefault();
    e.currentTarget.style.background = 'var(--bg-secondary)';
    
    const orderId = e.dataTransfer.getData('orderId');
    if (!orderId) return;
    
    // Find current order to prevent dropping in same status
    const order = orders.find(o => o._id === orderId);
    if (order && order.status === newStatus) return;
    
    if (window.navigator && window.navigator.vibrate) window.navigator.vibrate(50);
    
    // If dropping into preparing from confirmed/pending, it works.
    handleOrderStatus(orderId, newStatus);
  };

  const getTimeSince = (date) => {
    const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  };

  const getTimeColor = (date) => {
    const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
    if (mins > 20) return '#ff1744';
    if (mins > 10) return '#ffc107';
    return '#00e676';
  };

  const statusConfig = {
    pending: { label: 'NEW', bg: 'var(--danger)', nextAction: 'confirmed', nextLabel: 'Accept' },
    confirmed: { label: 'CONFIRMED', bg: 'var(--info)', nextAction: 'preparing', nextLabel: '🔥 Start Cooking' },
    preparing: { label: 'COOKING', bg: 'var(--secondary)', nextAction: 'ready', nextLabel: '✓ Ready' },
    ready: { label: 'READY', bg: 'var(--success)', nextAction: 'served', nextLabel: '🍽️ Served' },
    served: { label: 'SERVED', bg: '#00bfa5', nextAction: 'completed', nextLabel: '✅ Complete' },
  };

  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="resto-loader"></div></div>;

  // Group by status
  const columns = [
    { key: 'pending', title: '🔴 New Orders', orders: orders.filter(o => o.status === 'pending') },
    { key: 'preparing', title: '🟡 Preparing', orders: orders.filter(o => ['confirmed', 'preparing'].includes(o.status)) },
    { key: 'ready', title: '🟢 Ready', orders: orders.filter(o => o.status === 'ready') },
    { key: 'served', title: '🍽️ Served', orders: orders.filter(o => o.status === 'served') },
  ];

  return (
    <div className="animate-fadeIn">
      <div className="flex-between" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="page-title">
            🔥 {isKitchenMember ? 'My Kitchen Orders' : 'Kitchen Display'}
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            {isKitchenMember && <span style={{ color: 'var(--accent)', fontWeight: 600 }}>👨‍🍳 {user?.name} • </span>}
            {orders.length} active order{orders.length !== 1 ? 's' : ''}
          </p>
        </div>
        <button className="btn btn-secondary" onClick={loadOrders}>Refresh</button>
      </div>

      {isKitchenMember && orders.length === 0 && (
        <div className="glass-card" style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🍳</div>
          <div style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 8 }}>No Orders Assigned</div>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>New orders will appear here automatically when assigned to you</div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, minHeight: '60vh' }}>
        {columns.map(col => (
          <div key={col.key}>
            <div style={{ padding: '10px 16px', background: 'var(--bg-tertiary)', borderRadius: '12px 12px 0 0', fontWeight: 700, fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>{col.title}</span>
              <span className="badge badge-accent">{col.orders.length}</span>
            </div>
            <div 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, col.key)}
              style={{ background: 'var(--bg-secondary)', borderRadius: '0 0 12px 12px', padding: 12, minHeight: 200, display: 'flex', flexDirection: 'column', gap: 12, border: '1px solid var(--glass-border)', borderTop: 'none', transition: 'background 0.2s' }}
            >
              {col.orders.map(order => {
                const cfg = statusConfig[order.status] || statusConfig.pending;
                return (
                  <div 
                    key={order._id} 
                    draggable
                    onDragStart={(e) => handleDragStart(e, order._id)}
                    onDragEnd={handleDragEnd}
                    style={{
                      background: 'var(--bg-tertiary)', borderRadius: 12, padding: 16,
                      borderLeft: `4px solid ${cfg.bg}`, cursor: 'grab',
                      boxShadow: 'var(--shadow-sm)', transition: 'all 0.2s ease',
                      animation: order.status === 'pending' ? 'glow 2s infinite' : 'none'
                    }}
                  >
                    {/* Header */}
                    <div className="flex-between" style={{ marginBottom: 10 }}>
                      <div>
                        <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                          {order.orderNumber?.startsWith('ORD-') ? order.orderNumber : `#${order.orderNumber}`}
                        </span>
                        {order.tableId && <span style={{ marginLeft: 8, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>🪑 T-{order.tableId.tableNumber || '?'}</span>}
                      </div>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: getTimeColor(order.createdAt) }}>
                        ⏱ {getTimeSince(order.createdAt)}{order.estimatedPrepTime > 0 ? ` / ~${order.estimatedPrepTime}m` : ''}
                      </span>
                    </div>

                    {/* Assigned Kitchen Staff Badge */}
                    {order.assignedTo && (
                      <div style={{ marginBottom: 8 }}>
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 5,
                          padding: '4px 12px', borderRadius: 20,
                          background: 'linear-gradient(135deg, rgba(255,107,53,0.15), rgba(255,140,0,0.10))',
                          border: '1px solid rgba(255,107,53,0.2)',
                          color: 'var(--accent)',
                          fontSize: '0.75rem', fontWeight: 700
                        }}>
                          <span style={{
                            width: 18, height: 18, borderRadius: '50%',
                            background: 'var(--accent-gradient)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
                          }}>
                            👨‍🍳
                          </span>
                          <span>{order.assignedTo.name}</span>
                        </span>
                      </div>
                    )}
                    
                    {/* Waiter Badge */}
                    {order.createdBy && (
                      <div style={{ marginBottom: 12 }}>
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 5,
                          padding: '4px 12px', borderRadius: 20,
                          background: 'rgba(255, 107, 53, 0.1)',
                          border: '1px solid rgba(255, 107, 53, 0.2)',
                          color: '#ff6b35',
                          fontSize: '0.75rem', fontWeight: 700
                        }}>
                          💁‍♂️ {order.createdBy.name}
                        </span>
                      </div>
                    )}

                    {/* Items */}
                    <div style={{ marginBottom: 12 }}>
                      {order.items.map((item, i) => {
                        const itemCfg = statusConfig[item.status] || statusConfig.pending;
                        return (
                          <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 0', borderBottom: i < order.items.length - 1 ? '1px solid var(--glass-border)' : 'none' }}>
                            <div className="flex gap-1" style={{ alignItems: 'center', flex: 1 }}>
                              <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 14, height: 14 }} />
                              <span style={{ fontSize: '0.88rem', fontWeight: 500 }}>{item.quantity}× {item.name}</span>
                            </div>
                            {item.notes && <span style={{ fontSize: '0.7rem', color: 'var(--accent)', marginRight: 8 }}>📝 {item.notes}</span>}
                            {order.status === 'preparing' && item.status !== 'ready' && (
                              <button className="btn btn-sm" style={{ padding: '4px 10px', fontSize: '0.7rem', background: 'var(--success)', color: '#fff', fontWeight: 700 }}
                                onClick={() => handleItemStatus(order._id, item._id, 'ready')}>
                                Done
                              </button>
                            )}
                            {item.status === 'ready' && <span style={{ fontSize: '0.7rem', color: 'var(--success)', fontWeight: 600 }}>✓</span>}
                          </div>
                        );
                      })}
                    </div>

                    {/* Action */}
                    <button className="btn btn-sm" style={{ width: '100%', background: cfg.bg, color: '#fff', fontWeight: 700 }}
                      onClick={() => handleOrderStatus(order._id, cfg.nextAction)}>
                      {cfg.nextLabel}
                    </button>
                  </div>
                );
              })}
              {col.orders.length === 0 && (
                <div style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  No orders
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

