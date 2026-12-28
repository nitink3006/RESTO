import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import { useSocket } from '../context/SocketContext';
import toast from 'react-hot-toast';
import { HiOutlineRefresh } from 'react-icons/hi';
import { Clock, ChefHat, User, Armchair, Check, Flame } from 'lucide-react';
import PageLoader from '../components/PageLoader';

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
      const handleKitchenAssigned = () => debouncedLoadOrders();
      const handleKitchenRemoved = ({ orderId }) => {
        if (mountedRef.current) {
          setOrders(prev => prev.filter(o => o._id !== orderId));
        }
      };
      const handleNewOrder = () => debouncedLoadOrders();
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
      res = await api.getMyKitchenOrders(activeBranch._id);
    } else {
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
    e.currentTarget.style.opacity = '0.45';
  };

  const handleDragEnd = (e) => {
    e.currentTarget.style.opacity = '1';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.currentTarget.style.background = 'var(--accent-glow)';
  };

  const handleDragLeave = (e) => {
    e.currentTarget.style.background = 'var(--bg-tertiary)';
  };

  const handleDrop = (e, newStatus) => {
    e.preventDefault();
    e.currentTarget.style.background = 'var(--bg-tertiary)';
    const orderId = e.dataTransfer.getData('orderId');
    if (!orderId) return;
    const order = orders.find(o => o._id === orderId);
    if (order && order.status === newStatus) return;
    if (window.navigator && window.navigator.vibrate) window.navigator.vibrate(50);
    handleOrderStatus(orderId, newStatus);
  };

  const getTimeSince = (date) => {
    const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  };

  const getTimeColor = (date) => {
    const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
    if (mins > 20) return 'var(--danger)';
    if (mins > 10) return 'var(--warning)';
    return 'var(--success)';
  };

  const statusConfig = {
    pending: { label: 'New', color: 'var(--danger)', nextAction: 'confirmed', nextLabel: 'Accept Ticket' },
    confirmed: { label: 'Confirmed', color: 'var(--info)', nextAction: 'preparing', nextLabel: 'Start Cooking' },
    preparing: { label: 'Cooking', color: 'var(--warning)', nextAction: 'ready', nextLabel: 'Mark Ready' },
    ready: { label: 'Ready', color: 'var(--success)', nextAction: 'served', nextLabel: 'Mark Served' },
    served: { label: 'Served', color: 'var(--info)', nextAction: 'completed', nextLabel: 'Complete Order' },
  };

  if (loading) return <PageLoader sublabel="Loading kitchen queue..." />;

  const columns = [
    { key: 'pending', title: 'New Orders', dot: 'var(--danger)', orders: orders.filter(o => o.status === 'pending') },
    { key: 'preparing', title: 'Preparing', dot: 'var(--warning)', orders: orders.filter(o => ['confirmed', 'preparing'].includes(o.status)) },
    { key: 'ready', title: 'Ready', dot: 'var(--success)', orders: orders.filter(o => o.status === 'ready') },
    { key: 'served', title: 'Served', dot: 'var(--info)', orders: orders.filter(o => o.status === 'served') },
  ];

  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <div>
          <h1 className="page-title">{isKitchenMember ? 'My Kitchen Queue' : 'Kitchen Display (KDS)'}</h1>
          <p className="page-subtitle tabular">
            {isKitchenMember && <span style={{ color: 'var(--accent)', fontWeight: 600 }}>{user?.name} · </span>}
            {orders.length} active ticket{orders.length !== 1 ? 's' : ''} · Drag cards across columns to update status
          </p>
        </div>
        <button className="btn btn-secondary" onClick={loadOrders}>
          <HiOutlineRefresh size={16} /> Refresh
        </button>
      </div>

      {isKitchenMember && orders.length === 0 ? (
        <div className="glass-card">
          <div className="empty-state">
            <div className="empty-state-icon"><Flame size={24} /></div>
            <div className="empty-state-title">No orders assigned</div>
            <div className="empty-state-text">New tickets assigned to you will appear here automatically.</div>
          </div>
        </div>
      ) : (
        <div className="kds-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 14, alignItems: 'start' }}>
          {columns.map(col => (
            <div key={col.key} style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{
                padding: '11px 14px', background: 'var(--bg-secondary)',
                borderRadius: 'var(--radius-md) var(--radius-md) 0 0',
                border: '1px solid var(--border-subtle)',
                borderBottom: `2px solid ${col.dot}`,
                display: 'flex', justifyContent: 'space-between', alignItems: 'center'
              }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '0.86rem' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: col.dot }} />
                  {col.title}
                </span>
                <span className="badge badge-neutral tabular">{col.orders.length}</span>
              </div>

              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, col.key)}
                style={{
                  background: 'var(--bg-tertiary)',
                  borderRadius: '0 0 var(--radius-md) var(--radius-md)',
                  padding: 10, minHeight: 280,
                  display: 'flex', flexDirection: 'column', gap: 10,
                  border: '1px solid var(--border-subtle)', borderTop: 'none',
                  transition: 'background var(--transition-fast)'
                }}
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
                        background: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)',
                        padding: 14, border: '1px solid var(--border-subtle)',
                        borderLeft: `3px solid ${cfg.color}`, cursor: 'grab',
                        boxShadow: 'var(--shadow-xs)',
                        animation: order.status === 'pending' ? 'subtlePulseBorder 2.2s infinite' : 'none'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span className="mono" style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                            {order.orderNumber?.startsWith('ORD-') ? order.orderNumber : `#${order.orderNumber}`}
                          </span>
                          {order.tableId && (
                            <span className="badge badge-neutral" style={{ padding: '2px 6px' }}>
                              <Armchair size={10} /> T-{order.tableId.tableNumber || '?'}
                            </span>
                          )}
                        </div>
                        <span className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.72rem', fontWeight: 700, color: getTimeColor(order.createdAt) }}>
                          <Clock size={11} /> {getTimeSince(order.createdAt)}
                        </span>
                      </div>

                      {(order.assignedTo || order.createdBy) && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 10 }}>
                          {order.assignedTo && (
                            <span className="badge badge-accent" style={{ fontSize: '0.68rem' }}>
                              <ChefHat size={10} /> {order.assignedTo.name?.split(' ')[0]}
                            </span>
                          )}
                          {order.createdBy && (
                            <span className="badge badge-neutral" style={{ fontSize: '0.68rem' }}>
                              <User size={10} /> {order.createdBy.name?.split(' ')[0]}
                            </span>
                          )}
                        </div>
                      )}

                      <div style={{ marginBottom: 12 }}>
                        {order.items.map((item, i) => (
                          <div key={i} style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6,
                            padding: '6px 0', borderBottom: i < order.items.length - 1 ? '1px solid var(--border-subtle)' : 'none'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, flex: 1 }}>
                              <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 12, height: 12 }} />
                              <div style={{ minWidth: 0 }}>
                                <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                                  {item.quantity}× {item.name}
                                </span>
                                {item.notes && <div style={{ fontSize: '0.7rem', color: 'var(--accent)' }}>{item.notes}</div>}
                              </div>
                            </div>
                            {order.status === 'preparing' && item.status !== 'ready' && (
                              <button
                                className="btn btn-success btn-sm"
                                style={{ height: 24, padding: '0 8px', fontSize: '0.7rem' }}
                                onClick={() => handleItemStatus(order._id, item._id, 'ready')}
                              >
                                Done
                              </button>
                            )}
                            {item.status === 'ready' && (
                              <span style={{ color: 'var(--success)', display: 'inline-flex', alignItems: 'center' }}><Check size={14} /></span>
                            )}
                          </div>
                        ))}
                      </div>

                      <button
                        className="btn btn-sm"
                        style={{
                          width: '100%',
                          background: cfg.color,
                          color: order.status === 'preparing' ? '#141410' : '#ffffff',
                          fontWeight: 700
                        }}
                        onClick={() => handleOrderStatus(order._id, cfg.nextAction)}
                      >
                        {cfg.nextLabel}
                      </button>
                    </div>
                  );
                })}
                {col.orders.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '44px 12px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                    No tickets
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
