import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import { useSocket } from '../context/SocketContext';
import toast from 'react-hot-toast';
import { HiOutlineRefresh, HiOutlineSwitchHorizontal, HiOutlineX } from 'react-icons/hi';
import { ChefHat, Zap, Clock, Check, Armchair, User } from 'lucide-react';
import PageLoader from '../components/PageLoader';

export default function KitchenBoard() {
  const { activeBranch } = useBranch();
  const [board, setBoard] = useState([]);
  const [totalActive, setTotalActive] = useState(0);
  const [loading, setLoading] = useState(true);
  const [reassignModal, setReassignModal] = useState(null);
  const [kitchenStaff, setKitchenStaff] = useState([]);
  const { socket } = useSocket();

  useEffect(() => {
    if (activeBranch?._id) {
      loadBoard();
      loadKitchenStaff();
    }
  }, [activeBranch]);

  useEffect(() => {
    if (socket) {
      const handleUpdate = () => loadBoard();
      socket.on('newOrder', handleUpdate);
      socket.on('orderUpdate', handleUpdate);
      socket.on('orderReassigned', handleUpdate);
      return () => {
        socket.off('newOrder', handleUpdate);
        socket.off('orderUpdate', handleUpdate);
        socket.off('orderReassigned', handleUpdate);
      };
    }
  }, [socket, activeBranch]);

  useEffect(() => {
    const interval = setInterval(() => { if (activeBranch?._id) loadBoard(); }, 30000);
    return () => clearInterval(interval);
  }, [activeBranch]);

  const loadBoard = async () => {
    if (!activeBranch?._id) return;
    const res = await api.getKitchenBoard(activeBranch._id);
    if (res.success) {
      setBoard(res.data.board);
      setTotalActive(res.data.totalActive);
    }
    setLoading(false);
  };

  const loadKitchenStaff = async () => {
    if (!activeBranch?._id) return;
    const res = await api.getKitchenStaff(activeBranch._id);
    if (res.success) setKitchenStaff(res.data);
  };

  const handleReassign = async (orderId, newMemberId) => {
    const res = await api.reassignOrder(orderId, { kitchenMemberId: newMemberId });
    if (res.success) {
      toast.success('Order reassigned!');
      setReassignModal(null);
      loadBoard();
    } else {
      toast.error(res.message || 'Failed to reassign');
    }
  };

  const handleDragStart = (e, orderId, currentMemberId) => {
    e.dataTransfer.setData('orderId', orderId);
    e.dataTransfer.setData('currentMemberId', currentMemberId);
    e.currentTarget.style.opacity = '0.45';
  };

  const handleDragEnd = (e) => { e.currentTarget.style.opacity = '1'; };
  const handleDragOver = (e) => { e.preventDefault(); e.currentTarget.style.background = 'var(--accent-glow)'; };
  const handleDragLeave = (e) => { e.currentTarget.style.background = 'var(--bg-tertiary)'; };

  const handleDrop = async (e, targetMemberId) => {
    e.preventDefault();
    e.currentTarget.style.background = 'var(--bg-tertiary)';
    const orderId = e.dataTransfer.getData('orderId');
    const currentMemberId = e.dataTransfer.getData('currentMemberId');
    if (currentMemberId === targetMemberId) return;
    const res = await api.reassignOrder(orderId, { kitchenMemberId: targetMemberId });
    if (res.success) {
      toast.success('Order reassigned!');
      loadBoard();
    } else {
      toast.error(res.message || 'Failed to reassign');
    }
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

  const statusMeta = {
    pending: { bg: 'var(--danger-bg)', color: 'var(--danger)', label: 'New' },
    confirmed: { bg: 'var(--info-bg)', color: 'var(--info)', label: 'Confirmed' },
    preparing: { bg: 'var(--warning-bg)', color: 'var(--warning)', label: 'Cooking' },
    ready: { bg: 'var(--success-bg)', color: 'var(--success)', label: 'Ready' },
    served: { bg: 'var(--info-bg)', color: 'var(--info)', label: 'Served' },
  };

  if (loading) return <PageLoader sublabel="Loading kitchen workload..." />;

  const totalPending = board.reduce((s, c) => s + c.stats.pending, 0);
  const totalCooking = board.reduce((s, c) => s + c.stats.preparing, 0);
  const totalReady = board.reduce((s, c) => s + c.stats.ready, 0);
  const totalServed = board.reduce((s, c) => s + (c.stats.served || 0), 0);

  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <div>
          <h1 className="page-title">Kitchen Workload Board</h1>
          <p className="page-subtitle">Balance and reassign active tickets across kitchen staff.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="badge badge-success" style={{ padding: '6px 12px', fontSize: '0.78rem' }}>
            <Zap size={13} /> Auto-Assign Active
          </span>
          <button className="btn btn-secondary" onClick={loadBoard}>
            <HiOutlineRefresh size={16} /> Refresh
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 22 }}>
        {[
          { label: 'Total Active', val: totalActive, color: 'var(--accent)' },
          { label: 'Pending', val: totalPending, color: 'var(--danger)' },
          { label: 'Cooking', val: totalCooking, color: 'var(--warning)' },
          { label: 'Ready', val: totalReady, color: 'var(--success)' },
          { label: 'Served', val: totalServed, color: 'var(--info)' },
        ].map(s => (
          <div key={s.label} className="stat-card" style={{ padding: '14px 18px', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.color }} />
              <span className="stat-label">{s.label}</span>
            </div>
            <div className="stat-value" style={{ fontSize: '1.45rem' }}>{s.val}</div>
          </div>
        ))}
      </div>

      {board.length === 0 ? (
        <div className="glass-card">
          <div className="empty-state">
            <div className="empty-state-icon"><ChefHat size={24} /></div>
            <div className="empty-state-title">No kitchen staff added</div>
            <div className="empty-state-text">Add team members with the Kitchen role to enable workload balancing.</div>
            <Link to="/staff" className="btn btn-primary">Go to Staff Management</Link>
          </div>
        </div>
      ) : (
        <div className="kds-grid" style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(board.length, 3)}, minmax(0, 1fr))`, gap: 16 }}>
          {board.map(col => {
            const loadLevel = col.stats.total > 5 ? 'overloaded' : col.stats.total > 2 ? 'busy' : 'normal';
            const loadColor = loadLevel === 'overloaded' ? 'var(--danger)' : loadLevel === 'busy' ? 'var(--warning)' : 'var(--success)';
            const loadLabel = loadLevel === 'overloaded' ? 'Overloaded' : loadLevel === 'busy' ? 'Busy' : 'Available';

            return (
              <div key={col.member._id} style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{
                  padding: 16, background: 'var(--bg-secondary)',
                  borderRadius: 'var(--radius-md) var(--radius-md) 0 0',
                  border: '1px solid var(--border-subtle)', borderBottom: `2.5px solid ${loadColor}`
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                    <div className="sidebar-avatar" style={{ width: 38, height: 38, fontSize: '0.9rem' }}>
                      {col.member.name?.charAt(0)?.toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="truncate" style={{ fontWeight: 700, fontSize: '0.94rem' }}>{col.member.name}</div>
                      <div style={{ fontSize: '0.74rem', fontWeight: 600, color: loadColor }}>{loadLabel}</div>
                    </div>
                    <div className="tabular" style={{
                      minWidth: 34, height: 34, borderRadius: 'var(--radius-xs)',
                      background: loadColor, color: '#fff', display: 'flex',
                      alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1rem'
                    }}>
                      {col.stats.total}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span className="badge badge-danger tabular">{col.stats.pending} New</span>
                    <span className="badge badge-warning tabular">{col.stats.preparing} Cooking</span>
                    <span className="badge badge-success tabular">{col.stats.ready} Ready</span>
                    <span className="badge badge-info tabular">{col.stats.served || 0} Served</span>
                  </div>
                </div>

                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, col.member._id)}
                  style={{
                    background: 'var(--bg-tertiary)',
                    borderRadius: '0 0 var(--radius-md) var(--radius-md)',
                    padding: 10, flex: 1, minHeight: 200,
                    display: 'flex', flexDirection: 'column', gap: 10,
                    border: '1px solid var(--border-subtle)', borderTop: 'none',
                    transition: 'background var(--transition-fast)'
                  }}
                >
                  {col.orders.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '36px 12px', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                      No active orders
                    </div>
                  ) : (
                    col.orders.map(order => {
                      const sc = statusMeta[order.status] || statusMeta.pending;
                      return (
                        <div
                          key={order._id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, order._id, col.member._id)}
                          onDragEnd={handleDragEnd}
                          style={{
                            background: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)',
                            padding: 12, border: '1px solid var(--border-subtle)',
                            borderLeft: `3px solid ${sc.color}`, cursor: 'grab',
                            boxShadow: 'var(--shadow-xs)'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span className="mono" style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                                {order.orderNumber?.startsWith('ORD-') ? order.orderNumber : `#${order.orderNumber}`}
                              </span>
                              <span className="badge" style={{ background: sc.bg, color: sc.color, fontSize: '0.66rem' }}>{sc.label}</span>
                            </div>
                            <span className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.72rem', fontWeight: 700, color: getTimeColor(order.createdAt) }}>
                              <Clock size={11} /> {getTimeSince(order.createdAt)}
                            </span>
                          </div>

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8, fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            {order.tableId && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Armchair size={11} /> T-{order.tableId.tableNumber || '?'}</span>}
                            {order.customerInfo?.name && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><User size={11} /> {order.customerInfo.name}</span>}
                          </div>

                          <div style={{ marginBottom: 8 }}>
                            {order.items.map((item, i) => (
                              <div key={i} style={{
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                padding: '4px 0', fontSize: '0.8rem',
                                borderBottom: i < order.items.length - 1 ? '1px solid var(--border-subtle)' : 'none'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 11, height: 11 }} />
                                  <span style={{ fontWeight: 500 }}>{item.quantity}× {item.name}</span>
                                </div>
                                {item.status === 'ready' && <span style={{ color: 'var(--success)' }}><Check size={13} /></span>}
                              </div>
                            ))}
                          </div>

                          <button
                            className="btn btn-secondary btn-sm"
                            style={{ width: '100%', height: 28, fontSize: '0.74rem' }}
                            onClick={() => setReassignModal({
                              orderId: order._id,
                              currentMemberId: col.member._id,
                              orderNumber: order.orderNumber
                            })}
                          >
                            <HiOutlineSwitchHorizontal size={13} /> Reassign Chef
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {reassignModal && (
        <div className="modal-overlay" onClick={() => setReassignModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Reassign Order</h3>
                <p className="mono" style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  {reassignModal.orderNumber?.startsWith('ORD-') ? reassignModal.orderNumber : `Order #${reassignModal.orderNumber}`}
                </p>
              </div>
              <button className="btn-icon sm" onClick={() => setReassignModal(null)}><HiOutlineX size={18} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {kitchenStaff.map(member => {
                const isCurrent = member._id === reassignModal.currentMemberId;
                const memberBoard = board.find(b => b.member._id === member._id);
                const activeCount = memberBoard?.stats.total || 0;
                return (
                  <button
                    key={member._id}
                    disabled={isCurrent}
                    onClick={() => handleReassign(reassignModal.orderId, member._id)}
                    style={{
                      width: '100%', textAlign: 'left', padding: '12px 14px',
                      display: 'flex', alignItems: 'center', gap: 12,
                      border: `1px solid ${isCurrent ? 'var(--accent)' : 'var(--border-subtle)'}`,
                      borderRadius: 'var(--radius-sm)',
                      background: isCurrent ? 'var(--accent-glow)' : 'var(--bg-tertiary)',
                      opacity: isCurrent ? 0.65 : 1,
                      cursor: isCurrent ? 'not-allowed' : 'pointer',
                      color: 'var(--text-primary)',
                      transition: 'all var(--transition-fast)'
                    }}
                  >
                    <div className="sidebar-avatar" style={{ width: 34, height: 34 }}>
                      {member.name?.charAt(0)?.toUpperCase()}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{member.name}</div>
                      <div className="tabular" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {isCurrent ? 'Currently assigned' : `${activeCount} active order${activeCount !== 1 ? 's' : ''}`}
                      </div>
                    </div>
                    {!isCurrent && <span style={{ color: 'var(--accent)', fontSize: '0.8rem', fontWeight: 600 }}>Assign →</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
