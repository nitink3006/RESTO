import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import { useSocket } from '../context/SocketContext';
import toast from 'react-hot-toast';
import { HiOutlineRefresh, HiOutlineSwitchHorizontal, HiOutlineX, HiOutlineClock, HiOutlineFire, HiOutlineCheckCircle, HiOutlineLightningBolt } from 'react-icons/hi';

export default function KitchenBoard() {
  const { user } = useAuth();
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

  // Auto refresh every 30s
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
    e.currentTarget.style.opacity = '0.4';
  };

  const handleDragEnd = (e) => {
    e.currentTarget.style.opacity = '1';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.currentTarget.style.background = 'rgba(255,107,53,0.05)';
  };

  const handleDragLeave = (e) => {
    e.currentTarget.style.background = 'var(--bg-secondary)';
  };

  const handleDrop = async (e, targetMemberId) => {
    e.preventDefault();
    e.currentTarget.style.background = 'var(--bg-secondary)';
    
    const orderId = e.dataTransfer.getData('orderId');
    const currentMemberId = e.dataTransfer.getData('currentMemberId');
    
    if (currentMemberId === targetMemberId) return;

    const res = await api.reassignOrder(orderId, { kitchenMemberId: targetMemberId });
    if (res.success) {
      toast.success('Order reassigned via Drag & Drop!');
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
    if (mins > 20) return '#ff1744';
    if (mins > 10) return '#ffc107';
    return '#00e676';
  };

  const statusColors = {
    pending: { bg: 'rgba(244, 67, 54, 0.12)', color: '#ff1744', border: '#ff1744', label: 'NEW', icon: '🔴' },
    confirmed: { bg: 'rgba(33, 150, 243, 0.12)', color: '#2196f3', border: '#2196f3', label: 'CONFIRMED', icon: '🔵' },
    preparing: { bg: 'rgba(255, 193, 7, 0.12)', color: '#e6a700', border: '#ffc107', label: 'COOKING', icon: '🟡' },
    ready: { bg: 'rgba(76, 175, 80, 0.12)', color: '#388e3c', border: '#4caf50', label: 'READY', icon: '🟢' },
    served: { bg: 'rgba(0, 191, 165, 0.12)', color: '#00bfa5', border: '#00bfa5', label: 'SERVED', icon: '🍽️' },
  };

  if (loading) return (
    <div className="flex-center" style={{ padding: 60 }}>
      <div className="resto-loader"></div>
    </div>
  );

  const totalPending = board.reduce((s, c) => s + c.stats.pending, 0);
  const totalCooking = board.reduce((s, c) => s + c.stats.preparing, 0);
  const totalReady = board.reduce((s, c) => s + c.stats.ready, 0);
  const totalServed = board.reduce((s, c) => s + (c.stats.served || 0), 0);

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="flex-between" style={{ marginBottom: 20 }}>
        <div>
          <h1 className="page-title">👨‍🍳 Kitchen Board</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Track and manage order assignments across kitchen staff
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Auto-Assign Active Badge */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '7px 14px', borderRadius: 20,
            background: 'linear-gradient(135deg, rgba(0,230,118,0.12), rgba(0,200,83,0.08))',
            border: '1px solid rgba(0,230,118,0.25)',
            fontSize: '0.78rem', fontWeight: 600, color: '#00e676',
            animation: 'pulse 2s ease-in-out infinite',
          }}>
            <HiOutlineLightningBolt size={14} style={{ filter: 'drop-shadow(0 0 4px rgba(0,230,118,0.5))' }} />
            <span>Auto-Assign Active</span>
            <span style={{
              width: 7, height: 7, borderRadius: '50%',
              background: '#00e676',
              boxShadow: '0 0 6px rgba(0,230,118,0.6)',
              display: 'inline-block',
              animation: 'pulse 1.5s ease-in-out infinite',
            }} />
          </div>
          <button className="btn btn-secondary" onClick={loadBoard} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <HiOutlineRefresh /> Refresh
          </button>
        </div>
      </div>

      {/* Summary Stats Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12, marginBottom: 24 }}>
        <div className="glass-card" style={{ padding: '16px 18px', borderTop: '3px solid var(--accent)' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>Total Active</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-heading)', color: 'var(--accent)' }}>{totalActive}</div>
        </div>
        <div className="glass-card" style={{ padding: '16px 18px', borderTop: '3px solid #ff1744' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>🔴 Pending</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-heading)', color: '#ff1744' }}>{totalPending}</div>
        </div>
        <div className="glass-card" style={{ padding: '16px 18px', borderTop: '3px solid #ffc107' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>🟡 Cooking</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-heading)', color: '#e6a700' }}>{totalCooking}</div>
        </div>
        <div className="glass-card" style={{ padding: '16px 18px', borderTop: '3px solid #4caf50' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>🟢 Ready</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-heading)', color: '#388e3c' }}>{totalReady}</div>
        </div>
        <div className="glass-card" style={{ padding: '16px 18px', borderTop: '3px solid #00bfa5' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>🍽️ Served</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-heading)', color: '#00bfa5' }}>{totalServed}</div>
        </div>
      </div>

      {/* Kitchen Members Section */}
      {board.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>👨‍🍳</div>
          <div style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 8 }}>No Kitchen Staff Added</div>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 20 }}>Add kitchen staff from the Staff Management page to start assigning orders</div>
          <a href="/staff" className="btn btn-primary">Go to Staff Management</a>
        </div>
      ) : (
        <>
          {/* Member Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, fontFamily: 'var(--font-heading)' }}>
              Kitchen Staff ({board.length})
            </h2>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Orders are automatically distributed based on staff workload
            </span>
          </div>

          {/* Members Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${Math.min(board.length, 3)}, 1fr)`,
            gap: 16, minHeight: '40vh'
          }}>
            {board.map(col => {
              const loadLevel = col.stats.total > 5 ? 'overloaded' : col.stats.total > 2 ? 'busy' : 'normal';
              const loadColor = loadLevel === 'overloaded' ? '#ff1744' : loadLevel === 'busy' ? '#ffc107' : '#4caf50';
              const loadBg = loadLevel === 'overloaded' ? 'rgba(244,67,54,0.08)' : loadLevel === 'busy' ? 'rgba(255,193,7,0.08)' : 'rgba(76,175,80,0.08)';
              const loadLabel = loadLevel === 'overloaded' ? '🔥 Overloaded' : loadLevel === 'busy' ? '⚡ Busy' : '✅ Normal';

              return (
                <div key={col.member._id} style={{ display: 'flex', flexDirection: 'column' }}>
                  {/* Column Header Card */}
                  <div style={{
                    padding: '16px 18px',
                    background: loadBg,
                    borderRadius: '14px 14px 0 0',
                    borderBottom: `3px solid ${loadColor}`,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                      <div style={{
                        width: 40, height: 40, borderRadius: '50%',
                        background: 'var(--accent-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontWeight: 700, fontSize: '0.95rem', color: '#fff', flexShrink: 0,
                        boxShadow: '0 2px 8px rgba(255,107,53,0.3)'
                      }}>
                        {col.member.name?.charAt(0)?.toUpperCase()}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{col.member.name}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                          <span style={{ color: loadColor }}>{loadLabel}</span>
                        </div>
                      </div>
                      <div style={{
                        width: 36, height: 36, borderRadius: 10,
                        background: loadColor, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontWeight: 800, fontSize: '1.1rem', color: '#fff'
                      }}>
                        {col.stats.total}
                      </div>
                    </div>

                    {/* Status pills */}
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{
                        display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.72rem',
                        padding: '3px 8px', borderRadius: 8, background: 'rgba(244,67,54,0.1)', color: '#ff1744', fontWeight: 600
                      }}>
                        <HiOutlineClock size={12} /> {col.stats.pending} New
                      </div>
                      <div style={{
                        display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.72rem',
                        padding: '3px 8px', borderRadius: 8, background: 'rgba(255,193,7,0.1)', color: '#e6a700', fontWeight: 600
                      }}>
                        <HiOutlineFire size={12} /> {col.stats.preparing} Cooking
                      </div>
                      <div style={{
                        display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.72rem',
                        padding: '3px 8px', borderRadius: 8, background: 'rgba(76,175,80,0.1)', color: '#388e3c', fontWeight: 600
                      }}>
                        <HiOutlineCheckCircle size={12} /> {col.stats.ready} Ready
                      </div>
                      <div style={{
                        display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.72rem',
                        padding: '3px 8px', borderRadius: 8, background: 'rgba(0,191,165,0.1)', color: '#00bfa5', fontWeight: 600
                      }}>
                        🍽️ {col.stats.served || 0} Served
                      </div>
                    </div>
                  </div>

                  {/* Orders List (Drop Zone) */}
                  <div 
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, col.member._id)}
                    style={{
                      background: 'var(--bg-secondary)', borderRadius: '0 0 14px 14px',
                      padding: 12, flex: 1, display: 'flex', flexDirection: 'column', gap: 10,
                      border: '1px solid var(--glass-border)', borderTop: 'none',
                      minHeight: 160, transition: 'background 0.2s'
                    }}
                  >
                    {col.orders.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '30px 10px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                        <div style={{ fontSize: 28, marginBottom: 8, opacity: 0.5 }}>✨</div>
                        All clear — No orders
                      </div>
                    ) : (
                      col.orders.map(order => {
                        const sc = statusColors[order.status] || statusColors.pending;
                        return (
                          <div 
                            key={order._id}
                            draggable
                            onDragStart={(e) => handleDragStart(e, order._id, col.member._id)}
                            onDragEnd={handleDragEnd}
                            style={{
                              background: 'var(--bg-tertiary)', borderRadius: 10, padding: 12,
                              borderLeft: `3px solid ${sc.border}`,
                              transition: 'all 0.2s ease', cursor: 'grab',
                              boxShadow: 'var(--shadow-sm)'
                            }}
                          >
                            {/* Order header */}
                            <div className="flex-between" style={{ marginBottom: 6 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                                  {order.orderNumber?.startsWith('ORD-') ? order.orderNumber : `#${order.orderNumber}`}
                                </span>
                                <span style={{
                                  padding: '2px 7px', borderRadius: 10, fontSize: '0.62rem',
                                  fontWeight: 700, background: sc.bg, color: sc.color
                                }}>
                                  {sc.icon} {sc.label}
                                </span>
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                                <span style={{ fontSize: '0.68rem', fontWeight: 600, color: getTimeColor(order.createdAt) }}>
                                  ⏱ {getTimeSince(order.createdAt)}
                                </span>
                                {order.estimatedPrepTime > 0 && (
                                  <span style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                                    ~{order.estimatedPrepTime}m prep
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Table + Customer */}
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 6, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                              {order.tableId && <span>🪑 T-{order.tableId.tableNumber || '?'}</span>}
                              {order.customerInfo?.name && <span>👤 {order.customerInfo.name}</span>}
                              {(order.tableId?.assignedWaiter || order.createdBy) && (
                                <span style={{ color: '#ff6b35', fontWeight: 600 }}>
                                  💁‍♂️ {order.tableId?.assignedWaiter?.name || order.createdBy?.name}
                                </span>
                              )}
                            </div>

                            {/* Items */}
                            <div style={{ marginBottom: 8 }}>
                              {order.items.map((item, i) => (
                                <div key={i} style={{
                                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                  padding: '3px 0', fontSize: '0.8rem',
                                  borderBottom: i < order.items.length - 1 ? '1px solid var(--glass-border)' : 'none'
                                }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                    <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 11, height: 11 }} />
                                    <span style={{ fontWeight: 500 }}>{item.quantity}× {item.name}</span>
                                  </div>
                                  {item.status === 'ready' && <span style={{ color: 'var(--success)', fontSize: '0.68rem', fontWeight: 700 }}>✓ Done</span>}
                                  {item.status === 'preparing' && <span style={{ color: '#e6a700', fontSize: '0.68rem', fontWeight: 600 }}>🔥</span>}
                                </div>
                              ))}
                            </div>

                            {/* Reassign */}
                            <button
                              className="btn btn-ghost btn-sm"
                              style={{
                                width: '100%', fontSize: '0.72rem', padding: '5px 8px',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                                border: '1px dashed var(--glass-border)', color: 'var(--text-muted)',
                                borderRadius: 8
                              }}
                              onClick={() => setReassignModal({
                                orderId: order._id,
                                currentMemberId: col.member._id,
                                orderNumber: order.orderNumber
                              })}
                            >
                              <HiOutlineSwitchHorizontal size={12} /> Reassign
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
        </>
      )}

      {/* All Done State */}
      {board.length > 0 && totalActive === 0 && (
        <div className="glass-card" style={{ textAlign: 'center', padding: '50px 20px', marginTop: 20 }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🎉</div>
          <div style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 6 }}>All Caught Up!</div>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>No active orders in the kitchen right now</div>
        </div>
      )}

      {/* Reassign Modal */}
      {reassignModal && (
        <div className="modal-overlay" onClick={() => setReassignModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div className="modal-header">
              <h3 className="modal-title">Reassign Order</h3>
              <button className="btn-icon btn-ghost sm" onClick={() => setReassignModal(null)}><HiOutlineX /></button>
            </div>
            <div style={{ marginBottom: 16, padding: '10px 14px', background: 'var(--bg-tertiary)', borderRadius: 10, fontSize: '0.88rem' }}>
              <span style={{ fontWeight: 700 }}>
                {reassignModal.orderNumber?.startsWith('ORD-') ? reassignModal.orderNumber : `Order #${reassignModal.orderNumber}`}
              </span>
              <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>→ Select new kitchen member</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {kitchenStaff.map(member => {
                const isCurrent = member._id === reassignModal.currentMemberId;
                const memberBoard = board.find(b => b.member._id === member._id);
                const activeCount = memberBoard?.stats.total || 0;
                return (
                  <button
                    key={member._id}
                    className="btn btn-ghost"
                    style={{
                      width: '100%', textAlign: 'left', padding: '14px 16px',
                      display: 'flex', alignItems: 'center', gap: 12,
                      border: isCurrent ? '1px solid var(--accent)' : '1px solid var(--glass-border)',
                      borderRadius: 12,
                      opacity: isCurrent ? 0.5 : 1,
                      cursor: isCurrent ? 'not-allowed' : 'pointer',
                      background: isCurrent ? 'var(--accent-glow)' : 'transparent'
                    }}
                    disabled={isCurrent}
                    onClick={() => handleReassign(reassignModal.orderId, member._id)}
                  >
                    <div style={{
                      width: 38, height: 38, borderRadius: '50%',
                      background: 'var(--accent-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontWeight: 700, fontSize: '0.85rem', color: '#fff'
                    }}>
                      {member.name?.charAt(0)?.toUpperCase()}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{member.name}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {isCurrent ? '(Currently Assigned)' : `${activeCount} active orders`}
                      </div>
                    </div>
                    {!isCurrent && (
                      <div style={{ color: 'var(--accent)', fontSize: '0.78rem', fontWeight: 600 }}>Assign →</div>
                    )}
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

