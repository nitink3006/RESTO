import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import { HiOutlineCurrencyRupee, HiOutlineShoppingBag, HiOutlineUsers, HiOutlineTrendingUp, HiOutlineClipboardList } from 'react-icons/hi';
import { useSocket } from '../context/SocketContext';

export default function Dashboard() {
  const { activeBranch } = useBranch();
  const [stats, setStats] = useState(null);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);

  const { socket } = useSocket();

  useEffect(() => {
    if (activeBranch?._id) {
      loadStats();
    } else {
      setLoading(false);
    }
  }, [activeBranch]);

  useEffect(() => {
    if (socket) {
      const handleUpdate = () => loadStats();
      socket.on('tableUpdate', handleUpdate);
      return () => {
        socket.off('tableUpdate', handleUpdate);
      };
    }
  }, [socket, activeBranch]);

  const loadStats = async () => {
    try {
      const [ordersRes, analyticsRes, tablesRes] = await Promise.all([
        api.getOrderHistory(activeBranch._id),
        api.getAnalytics(activeBranch._id),
        api.getTables(activeBranch._id)
      ]);
      const combined = {
        today: { revenue: 0, orders: 0, avgOrderValue: 0, customers: 0 },
        last7Days: [],
        orderTypes: {},
        recentOrders: [],
      };
      if (ordersRes.success) {
        const todayStr = new Date().toDateString();
        const todayOrders = ordersRes.data.filter(o => new Date(o.createdAt).toDateString() === todayStr);
        const todayRevenue = todayOrders.filter(o => o.status === 'completed').reduce((s, o) => s + o.total, 0);
        combined.today = {
          revenue: todayRevenue,
          orders: todayOrders.length,
          avgOrderValue: todayOrders.length ? todayRevenue / todayOrders.length : 0,
          customers: new Set(todayOrders.map(o => o.customerId?.phone).filter(Boolean)).size,
        };
        combined.recentOrders = ordersRes.data.slice(0, 5);
        ordersRes.data.forEach(o => {
          const t = o.orderType || 'dine-in';
          combined.orderTypes[t] = (combined.orderTypes[t] || 0) + 1;
        });
      }
      if (analyticsRes.success) {
        combined.last7Days = analyticsRes.data.revenueByDay.map(d => ({ date: d.date, revenue: d.revenue }));
      }
      if (tablesRes.success) {
        setTables(tablesRes.data);
      }
      setStats(combined);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="resto-loader"></div></div>;

  const safeStats = stats || { today: {}, last7Days: [], orderTypes: {}, recentOrders: [] };

  const statCards = [
    { label: "Gross Revenue", value: `₹${(safeStats.today?.revenue || 0).toLocaleString()}`, icon: <HiOutlineCurrencyRupee />, color: 'var(--success)', bg: 'var(--success-bg)' },
    { label: "Today's Expenses", value: `₹${(safeStats.today?.expenses || 0).toLocaleString()}`, icon: <HiOutlineClipboardList />, color: 'var(--danger)', bg: 'rgba(239, 68, 68, 0.1)' },
    { label: "Net Profit", value: `₹${(safeStats.today?.netProfit || 0).toLocaleString()}`, icon: <HiOutlineTrendingUp />, color: 'var(--accent)', bg: 'var(--accent-glow)' },
    { label: "Today's Orders", value: safeStats.today?.orders || 0, icon: <HiOutlineShoppingBag />, color: 'var(--info)', bg: 'var(--info-bg)' },
  ];

  return (
    <div className="animate-fadeIn">
      <h1 className="page-title">Dashboard</h1>
      <p className="page-subtitle">Welcome back! Here's what's happening today.</p>

      {/* Stat Cards */}
      <div className="grid-4" style={{ marginBottom: 32 }}>
        {statCards.map((s, i) => (
          <div key={i} className="stat-card">
            <div className="stat-icon" style={{ background: s.bg, color: s.color }}>{s.icon}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid-2" style={{ marginBottom: 32 }}>
        {/* Revenue Chart */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 10 }}>📊 Last 7 Days Revenue</h3>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 180, paddingTop: 10 }}>
            {(safeStats.last7Days || []).map((d, i) => {
              const max = Math.max(...(safeStats.last7Days || []).map(x => x.revenue), 1);
              const h = (d.revenue / max) * 120; // Reduced from 140 to leave room for labels
              return (
                <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>₹{d.revenue >= 1000 ? (d.revenue/1000).toFixed(1)+'k' : Math.round(d.revenue)}</span>
                  <div style={{ width: '100%', height: h || 4, background: d.revenue > 0 ? 'var(--accent-gradient)' : 'var(--bg-elevated)', borderRadius: 6, minHeight: 4, transition: 'height 0.5s ease', animation: 'growUp 1s cubic-bezier(0.2, 0.8, 0.2, 1) forwards', animationDelay: `${i * 0.1}s`, transformOrigin: 'bottom' }} />
                  <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textAlign:'center' }}>{d.date}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Order Types */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 20 }}>🍽️ Order Types Today</h3>
          {Object.entries(safeStats.orderTypes || {}).length === 0 && (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', textAlign: 'center', padding: '20px 0' }}>No orders yet today</div>
          )}
          {Object.entries(safeStats.orderTypes || {}).map(([type, count]) => {
            const total = Object.values(safeStats.orderTypes).reduce((s, v) => s + v, 0) || 1;
            const pct = Math.round((count / total) * 100);
            return (
              <div key={type} style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 500, textTransform: 'capitalize' }}>{type}</span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{count} ({pct}%)</span>
                </div>
                <div style={{ height: 8, background: 'var(--bg-elevated)', borderRadius: 4 }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent-gradient)', borderRadius: 4, transition: 'width 0.6s ease', animation: 'growRight 1.2s cubic-bezier(0.2, 0.8, 0.2, 1) forwards', transformOrigin: 'left' }} />
                </div>
              </div>
            );
          })}
          <div style={{ marginTop: 24, display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--bg-tertiary)', borderRadius: 12 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Today's Total Orders</span>
            <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--accent)' }}>{safeStats.today?.orders || 0}</span>
          </div>
        </div>
      </div>

      {/* Recent Orders & Quick Actions */}
      <div className="grid-2">
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 20 }}>🕐 Recent Orders</h3>
          {(safeStats.recentOrders || []).length === 0 && (
            <div className="empty-state" style={{ padding: 30 }}>
              <div style={{ fontSize: '2rem', marginBottom: 8 }}>📋</div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>No orders yet. Once customers order, they'll appear here!</p>
            </div>
          )}
          {(safeStats.recentOrders || []).map((o, i) => (
            <div key={o._id} className="clickable" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 10px', borderRadius: 8, borderBottom: i < (safeStats.recentOrders.length - 1) ? '1px solid var(--glass-border)' : 'none', transition: 'all 0.2s' }}
              onClick={() => window.location.href = `/orders?id=${o._id}`}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                  {o.orderNumber?.startsWith('ORD-') ? o.orderNumber : `#${o.orderNumber || o._id}`} · {o.tableId?.tableNumber ? `Table ${o.tableId.tableNumber}` : o.orderType}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {o.customerId?.name || 'Walk-in'} · {o.items?.length} items
                  {o.assignedTo && <span style={{ color: 'var(--accent)', marginLeft: 6, fontWeight: 600 }}>👨‍🍳 {o.assignedTo.name}</span>}
                  {o.createdBy && <span style={{ color: '#ff6b35', marginLeft: 6, fontWeight: 600 }}>💁‍♂️ {o.createdBy.name}</span>}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>₹{o.total?.toFixed(0)}</div>
                <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: 20, background: o.status === 'completed' ? '#e8f5e9' : '#fff3e0', color: o.status === 'completed' ? '#2e7d32' : '#e65100' }}>{o.status}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 20 }}>🪑 Table Status Overview</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
            {[
              { label: 'Available', count: tables.filter(t => t.status === 'available').length, color: 'var(--success)' },
              { label: 'Occupied', count: tables.filter(t => t.status === 'occupied').length, color: 'var(--accent)' },
              { label: 'Maintenance', count: tables.filter(t => t.status === 'maintenance').length, color: 'var(--danger)' },
              { label: 'Reserved', count: tables.filter(t => t.status === 'reserved').length, color: 'var(--warning)' },
            ].map((s, i) => (
              <div key={i} style={{ background: 'var(--bg-tertiary)', padding: '12px 16px', borderRadius: 16, border: '1px solid var(--glass-border-dark)', borderLeft: `4px solid ${s.color}` }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 800 }}>{s.count}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{s.label}</div>
              </div>
            ))}
          </div>
          
          <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: 16 }}>
            <h4 style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 12 }}>Live Occupancy</h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {tables.map(t => (
                <div key={t._id} style={{ 
                  width: 36, height: 36, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 700,
                  background: t.status === 'occupied' ? 'var(--accent)' : t.status === 'maintenance' ? 'var(--danger)' : 'var(--bg-tertiary)',
                  color: (t.status === 'occupied' || t.status === 'maintenance') ? '#fff' : 'var(--text-muted)',
                  border: '1px solid var(--glass-border-dark)', boxShadow: 'var(--shadow-sm)'
                }} title={`Table ${t.tableNumber} - ${t.status}`}>
                  {t.tableNumber}
                </div>
              ))}
              {tables.length === 0 && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>No tables configured</div>}
            </div>
          </div>
        </div>

        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 20 }}>⚡ Quick Actions</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {[
              { label: 'QR Code', icon: '📱', desc: 'View/Download', link: '/settings' },
              { label: 'New Order', icon: '➕', desc: 'POS Order', link: '/orders' },
              { label: 'Direct Invoice', icon: '🧾', desc: 'Manual Bill', link: '/invoices' },
              { label: 'Add Item', icon: '🍕', desc: 'Menu Item', link: '/menu' },
              { label: 'Kitchen', icon: '🔥', desc: 'KDS View', link: '/kitchen' },
              { label: 'Add Table', icon: '🪑', desc: 'Table Setup', link: '/tables' },
              { label: 'Add Staff', icon: '👤', desc: 'Team Member', link: '/staff' },
            ].map((action, i) => (
              <a key={i} href={action.link} className="glass-card" style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: 'inherit', cursor: 'pointer' }}>
                <span style={{ fontSize: '1.5rem' }}>{action.icon}</span>
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700 }}>{action.label}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{action.desc}</div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

