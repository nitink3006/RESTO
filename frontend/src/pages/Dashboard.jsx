import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import {
  HiOutlineCurrencyRupee, HiOutlineShoppingBag, HiOutlineTrendingUp, HiOutlineClipboardList
} from 'react-icons/hi';
import {
  QrCode, Plus, FileText, UtensilsCrossed, Flame, Armchair, Users, ArrowUpRight, Clock, BarChart3
} from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import PageLoader from '../components/PageLoader';

export default function Dashboard() {
  const { user } = useAuth();
  const { activeBranch } = useBranch();
  const navigate = useNavigate();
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
      socket.on('newOrder', handleUpdate);
      socket.on('orderUpdate', handleUpdate);
      return () => {
        socket.off('tableUpdate', handleUpdate);
        socket.off('newOrder', handleUpdate);
        socket.off('orderUpdate', handleUpdate);
      };
    }
  }, [socket, activeBranch]);

  const loadStats = async () => {
    try {
      const [ordersRes, analyticsRes, tablesRes, expensesRes] = await Promise.all([
        api.getOrderHistory(activeBranch._id),
        api.getAnalytics(activeBranch._id),
        api.getTables(activeBranch._id),
        api.getExpenses(activeBranch._id)
      ]);
      const combined = {
        today: { revenue: 0, expenses: 0, netProfit: 0, orders: 0, avgOrderValue: 0, customers: 0 },
        last7Days: [],
        orderTypes: {},
        recentOrders: [],
      };
      const todayStr = new Date().toDateString();
      let todayRevenue = 0;
      let todayExpenses = 0;

      if (expensesRes?.success && Array.isArray(expensesRes.data)) {
        todayExpenses = expensesRes.data
          .filter(e => new Date(e.date).toDateString() === todayStr)
          .reduce((s, e) => s + Number(e.amount || 0), 0);
      }

      if (ordersRes.success) {
        const todayOrders = ordersRes.data.filter(o => new Date(o.createdAt).toDateString() === todayStr);
        todayRevenue = todayOrders.filter(o => o.status === 'completed').reduce((s, o) => s + Number(o.total || 0), 0);
        combined.today = {
          revenue: todayRevenue,
          expenses: todayExpenses,
          netProfit: todayRevenue - todayExpenses,
          orders: todayOrders.length,
          avgOrderValue: todayOrders.length ? todayRevenue / todayOrders.length : 0,
          customers: new Set(todayOrders.map(o => o.customerId?.phone).filter(Boolean)).size,
        };
        combined.recentOrders = ordersRes.data.slice(0, 6);
        ordersRes.data.forEach(o => {
          const t = o.orderType || 'dine-in';
          combined.orderTypes[t] = (combined.orderTypes[t] || 0) + 1;
        });
      } else {
        combined.today.expenses = todayExpenses;
        combined.today.netProfit = -todayExpenses;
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

  if (loading) return <PageLoader sublabel="Loading dashboard metrics..." />;

  const safeStats = stats || { today: {}, last7Days: [], orderTypes: {}, recentOrders: [] };

  const statCards = [
    { label: 'Gross Revenue', value: `₹${(safeStats.today?.revenue || 0).toLocaleString('en-IN')}`, sub: 'Completed orders today', icon: <HiOutlineCurrencyRupee size={20} />, color: 'var(--success)', bg: 'var(--success-bg)' },
    { label: "Today's Expenses", value: `₹${(safeStats.today?.expenses || 0).toLocaleString('en-IN')}`, sub: 'Recorded outflows', icon: <HiOutlineClipboardList size={20} />, color: 'var(--danger)', bg: 'var(--danger-bg)' },
    { label: 'Net Profit', value: `₹${(safeStats.today?.netProfit || 0).toLocaleString('en-IN')}`, sub: 'After daily expenses', icon: <HiOutlineTrendingUp size={20} />, color: (safeStats.today?.netProfit || 0) >= 0 ? 'var(--accent)' : 'var(--danger)', bg: (safeStats.today?.netProfit || 0) >= 0 ? 'var(--accent-glow)' : 'var(--danger-bg)' },
    { label: "Today's Orders", value: safeStats.today?.orders || 0, sub: `Avg ₹${Math.round(safeStats.today?.avgOrderValue || 0).toLocaleString('en-IN')}`, icon: <HiOutlineShoppingBag size={20} />, color: 'var(--info)', bg: 'var(--info-bg)' },
  ];

  const statusBadgeClass = (status) => {
    if (status === 'completed' || status === 'ready') return 'badge-success';
    if (status === 'cancelled') return 'badge-danger';
    if (status === 'preparing' || status === 'confirmed') return 'badge-info';
    return 'badge-warning';
  };

  const quickActions = [
    { label: 'New Order', desc: 'View live orders', icon: <Plus size={18} />, link: '/orders' },
    { label: 'Direct Bill', desc: 'Manual invoice', icon: <FileText size={18} />, link: '/invoices' },
    { label: 'Menu Items', desc: 'Manage dishes', icon: <UtensilsCrossed size={18} />, link: '/menu' },
    { label: 'Kitchen KDS', desc: 'Live prep board', icon: <Flame size={18} />, link: '/kitchen' },
    { label: 'Tables', desc: 'Floor layout', icon: <Armchair size={18} />, link: '/tables' },
    { label: 'QR Menu', desc: 'Share & download', icon: <QrCode size={18} />, link: '/settings' },
    { label: 'Staff', desc: 'Team & access', icon: <Users size={18} />, link: '/staff' },
    { label: 'Analytics', desc: 'Sales insights', icon: <BarChart3 size={18} />, link: '/analytics' },
  ];

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.name?.split(' ')[0];
  const occupiedCount = tables.filter(t => t.status === 'occupied').length;
  const occupancyPct = tables.length > 0 ? Math.round((occupiedCount / tables.length) * 100) : 0;

  const formatChartDate = (raw) => {
    const str = String(raw || '').trim();
    if (str.includes(',')) {
      const [day, rest] = str.split(',').map(s => s.trim());
      return { top: day, bottom: rest };
    }
    return { top: str, bottom: '' };
  };

  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <div>
          <h1 className="page-title">{greeting}{firstName ? `, ${firstName}` : ''}</h1>
          <p className="page-subtitle">
            Live service pulse for <strong style={{ color: 'var(--text-primary)' }}>{activeBranch?.name || 'your restaurant'}</strong> · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}
          </p>
        </div>
        <div className="header-actions">
          <Link to="/invoices" className="btn btn-secondary">
            <FileText size={16} /> Direct Billing
          </Link>
          <Link to="/orders" className="btn btn-primary">
            <Plus size={16} /> Live Orders
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="kpi-grid-4" style={{ marginBottom: 20 }}>
        {statCards.map((s, i) => (
          <div key={i} className={`stat-card ${i === 2 ? 'stat-card-featured' : ''}`}>
            <div className="stat-header">
              <span className="stat-label">{s.label}</span>
              <div className="stat-icon" style={{ background: s.bg, color: s.color }}>{s.icon}</div>
            </div>
            <div className="stat-value">{s.value}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="dashboard-split" style={{ marginBottom: 20 }}>
        {/* Revenue Chart */}
        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="section-title">Last 7 Days Revenue</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>Daily gross sales trend</p>
            </div>
            <Link to="/analytics" style={{ fontSize: '0.8rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              Report <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="card-body">
            <div className="chart-scroll-wrap">
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 200, paddingTop: 12, minWidth: 300 }}>
                {(safeStats.last7Days || []).map((d, i) => {
                  const max = Math.max(...(safeStats.last7Days || []).map(x => x.revenue), 1);
                  const isPeak = d.revenue > 0 && d.revenue === max;
                  const pct = d.revenue > 0 ? Math.max((d.revenue / max) * 100, 6) : 3;
                  const lbl = formatChartDate(d.date);
                  return (
                    <div key={i} style={{ flex: 1, minWidth: 0, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                      <span className="tabular" style={{ fontSize: '0.67rem', fontWeight: isPeak ? 700 : 600, color: isPeak ? 'var(--gold-text)' : (d.revenue > 0 ? 'var(--text-secondary)' : 'var(--text-muted)'), whiteSpace: 'nowrap' }}>
                        {d.revenue > 0 ? `₹${d.revenue >= 1000 ? (d.revenue / 1000).toFixed(1) + 'k' : Math.round(d.revenue)}` : '—'}
                      </span>
                      <div
                        title={`${d.date}: ₹${d.revenue.toFixed(0)}${isPeak ? ' (Peak)' : ''}`}
                        style={{
                          width: '100%', maxWidth: 38, height: `${pct}%`,
                          background: isPeak ? 'var(--gold)' : (d.revenue > 0 ? 'var(--ink-solid)' : 'var(--bg-tertiary)'),
                          borderRadius: '5px 5px 2px 2px',
                          transition: 'height 0.45s ease',
                          animation: 'growUp 0.65s cubic-bezier(0.2, 0.8, 0.2, 1) forwards',
                          animationDelay: `${i * 0.04}s`,
                          transformOrigin: 'bottom'
                        }}
                      />
                      <span style={{ fontSize: '0.66rem', lineHeight: 1.2, color: isPeak ? 'var(--text-primary)' : 'var(--text-muted)', fontWeight: isPeak ? 600 : 400, textAlign: 'center' }}>
                        <span style={{ display: 'block' }}>{lbl.top}</span>
                        {lbl.bottom && <span style={{ display: 'block', fontSize: '0.62rem', opacity: 0.82 }}>{lbl.bottom}</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Order Types */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="card-header">
            <div>
              <h3 className="section-title">Order Channels</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>Distribution across dine-in, takeaway & delivery</p>
            </div>
          </div>
          <div className="card-body" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              {Object.entries(safeStats.orderTypes || {}).length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem', textAlign: 'center', padding: '36px 0' }}>
                  No order activity recorded yet
                </div>
              ) : (
                Object.entries(safeStats.orderTypes || {}).map(([type, count], idx) => {
                  const total = Object.values(safeStats.orderTypes).reduce((s, v) => s + v, 0) || 1;
                  const pct = Math.round((count / total) * 100);
                  const colors = ['var(--accent)', 'var(--gold)', 'var(--info)', 'var(--success)'];
                  return (
                    <div key={type} style={{ marginBottom: 16 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span style={{ fontSize: '0.86rem', fontWeight: 600, textTransform: 'capitalize', color: 'var(--text-primary)' }}>{type}</span>
                        <span className="tabular" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                          <strong style={{ color: 'var(--text-primary)' }}>{count}</strong> ({pct}%)
                        </span>
                      </div>
                      <div style={{ height: 8, background: 'var(--bg-tertiary)', borderRadius: 999, overflow: 'hidden' }}>
                        <div style={{
                          width: `${pct}%`, height: '100%', background: colors[idx % colors.length],
                          borderRadius: 999, transition: 'width 0.5s ease'
                        }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div style={{
              marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '12px 14px', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)'
            }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 500, color: 'var(--text-secondary)' }}>Today's Total Orders</span>
              <span className="tabular" style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--accent)' }}>
                {safeStats.today?.orders || 0}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom 2-Column Balanced Row */}
      <div className="dashboard-split" style={{ alignItems: 'start' }}>
        {/* Recent Orders */}
        <div className="glass-card" style={{ overflow: 'hidden' }}>
          <div className="card-header">
            <h3 className="section-title"><Clock size={17} color="var(--text-muted)" /> Recent Orders</h3>
            <Link to="/history" style={{ fontSize: '0.8rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              View all <ArrowUpRight size={14} />
            </Link>
          </div>
          {(safeStats.recentOrders || []).length === 0 ? (
            <div className="empty-state" style={{ padding: '40px 20px' }}>
              <div className="empty-state-icon"><HiOutlineClipboardList /></div>
              <div className="empty-state-title">No orders yet</div>
              <div className="empty-state-text">Orders will appear here as soon as guests or staff place them.</div>
            </div>
          ) : (
            <div>
              {safeStats.recentOrders.map((o, i) => (
                <div
                  key={o._id}
                  className="clickable"
                  onClick={() => navigate(`/orders?id=${o._id}`)}
                  style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10,
                    padding: '13px 16px', flexWrap: 'wrap',
                    borderBottom: i < safeStats.recentOrders.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                    transition: 'background var(--transition-fast)'
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                >
                  <div style={{ minWidth: 0, flex: '1 1 170px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3, flexWrap: 'wrap' }}>
                      <span className="mono" style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                        {o.orderNumber?.startsWith('ORD-') ? o.orderNumber : `#${o.orderNumber || o._id.slice(-5)}`}
                      </span>
                      <span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>
                        {o.tableId?.tableNumber ? `Table ${o.tableId.tableNumber}` : o.orderType}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {o.customerId?.name || 'Walk-in'} · {o.items?.length || 0} item{o.items?.length !== 1 ? 's' : ''}
                      {o.assignedTo && <span style={{ color: 'var(--info)', marginLeft: 8 }}>Chef: {o.assignedTo.name?.split(' ')[0]}</span>}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div className="tabular" style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: 3 }}>
                      ₹{o.total?.toFixed(0)}
                    </div>
                    <span className={`badge ${statusBadgeClass(o.status)}`} style={{ textTransform: 'capitalize' }}>
                      {o.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Stack: Table Status + Quick Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="glass-card">
            <div className="card-header">
              <h3 className="section-title"><Armchair size={17} color="var(--text-muted)" /> Table Status</h3>
              <Link to="/tables" style={{ fontSize: '0.8rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                Floor plan <ArrowUpRight size={14} />
              </Link>
            </div>
            <div className="card-body">
              <div className="table-status-mini-grid" style={{ marginBottom: 16 }}>
                {[
                  { label: 'Available', count: tables.filter(t => t.status === 'available').length, color: 'var(--success)' },
                  { label: 'Occupied', count: tables.filter(t => t.status === 'occupied').length, color: 'var(--accent)' },
                  { label: 'Reserved', count: tables.filter(t => t.status === 'reserved').length, color: 'var(--warning)' },
                  { label: 'Cleaning', count: tables.filter(t => t.status === 'maintenance').length, color: 'var(--danger)' },
                ].map((s, i) => (
                  <div key={i} style={{
                    background: 'var(--bg-tertiary)', padding: '10px 12px', borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.color }} />
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 500 }}>{s.label}</span>
                    </div>
                    <div className="tabular" style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>{s.count}</div>
                  </div>
                ))}
              </div>
              <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Live Occupancy
                  </span>
                  <span className="tabular" style={{ fontSize: '0.76rem', fontWeight: 700, color: occupancyPct > 0 ? 'var(--accent)' : 'var(--text-muted)' }}>
                    {occupancyPct}% floor in use
                  </span>
                </div>
                <div style={{ height: 5, background: 'var(--bg-tertiary)', borderRadius: 999, overflow: 'hidden', marginBottom: 12 }}>
                  <div style={{
                    height: '100%',
                    width: `${occupancyPct}%`,
                    background: 'linear-gradient(90deg, var(--accent) 0%, var(--gold) 100%)',
                    borderRadius: 999,
                    transition: 'width 0.45s ease'
                  }} />
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {tables.map(t => {
                    const bg = t.status === 'occupied' ? 'var(--accent)' : t.status === 'maintenance' ? 'var(--danger)' : t.status === 'reserved' ? 'var(--warning)' : 'var(--bg-tertiary)';
                    const fg = t.status === 'available' ? 'var(--text-secondary)' : '#ffffff';
                    return (
                      <div
                        key={t._id}
                        className="tabular"
                        title={`Table ${t.tableNumber} — ${t.status}`}
                        style={{
                          minWidth: 34, height: 34, padding: '0 6px', borderRadius: 'var(--radius-xs)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: '0.78rem', fontWeight: 700, background: bg, color: fg,
                          border: t.status === 'available' ? '1px solid var(--border-default)' : 'none'
                        }}
                      >
                        {t.tableNumber}
                      </div>
                    );
                  })}
                  {tables.length === 0 && (
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>No tables configured yet.</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="glass-card">
            <div className="card-header">
              <h3 className="section-title">Quick Actions</h3>
            </div>
            <div className="card-body">
              <div className="quick-actions-grid">
                {quickActions.map((action, i) => (
                  <Link
                    key={i}
                    to={action.link}
                    className="quick-action-tile"
                  >
                    <div style={{
                      width: 34, height: 34, borderRadius: 'var(--radius-xs)',
                      background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: 'var(--accent)', flexShrink: 0
                    }}>
                      {action.icon}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="truncate" style={{ fontSize: '0.84rem', fontWeight: 600 }}>{action.label}</div>
                      <div className="truncate" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{action.desc}</div>
                    </div>
                    <ArrowUpRight size={14} className="qa-arrow" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
