import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlineTrendingUp, HiOutlineShoppingCart, HiOutlineCurrencyRupee, HiOutlineChartBar, HiOutlineFire } from 'react-icons/hi';

export default function Analytics() {
  const { restaurant } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (restaurant?._id) loadAnalytics();
  }, [restaurant]);

  const loadAnalytics = async () => {
    setLoading(true);
    const res = await api.getAnalytics(restaurant._id);
    if (res.success) setData(res.data);
    else toast.error('Failed to load analytics');
    setLoading(false);
  };

  if (loading) return <div className="flex-center" style={{ padding: 80 }}><div className="animate-spin" style={{ width: 40, height: 40, border: '3px solid var(--glass-border)', borderTop: '3px solid var(--accent)', borderRadius: '50%' }} /></div>;
  if (!data) return null;

  const { summary, revenueByDay, topItems, statusBreakdown, paymentBreakdown } = data;
  const maxRevenue = Math.max(...revenueByDay.map(d => d.revenue), 1);
  const maxQty = Math.max(...(topItems.map(i => i.qty)), 1);

  const totalStatusCount = Object.values(statusBreakdown).reduce((a, b) => a + b, 0);

  const statusConfig = {
    completed: { color: '#00b894', label: 'Completed' },
    pending: { color: '#fdcb6e', label: 'Pending' },
    preparing: { color: '#0984e3', label: 'Preparing' },
    ready: { color: '#6c5ce7', label: 'Ready' },
    served: { color: '#a29bfe', label: 'Served' },
    cancelled: { color: '#d63031', label: 'Cancelled' },
  };

  return (
    <div className="animate-fadeIn">
      <h1 className="page-title">Analytics</h1>
      <p className="page-subtitle">Business insights for {restaurant?.name}</p>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 28 }}>
        {[
          { label: 'Total Revenue', value: `₹${summary.totalRevenue.toFixed(0)}`, icon: <HiOutlineCurrencyRupee />, color: '#00b894', bg: 'rgba(0,184,148,0.1)' },
          { label: 'Total Orders', value: summary.totalOrders, icon: <HiOutlineShoppingCart />, color: '#6c5ce7', bg: 'rgba(108,92,231,0.1)' },
          { label: 'Completed Orders', value: summary.completedOrders, icon: <HiOutlineTrendingUp />, color: '#0984e3', bg: 'rgba(9,132,227,0.1)' },
          { label: 'Avg Order Value', value: `₹${summary.avgOrderValue.toFixed(0)}`, icon: <HiOutlineChartBar />, color: '#fdcb6e', bg: 'rgba(253,203,110,0.1)' },
        ].map((k, i) => (
          <div key={i} className="glass-card" style={{ padding: 24, display: 'flex', gap: 16, alignItems: 'center' }}>
            <div style={{ width: 48, height: 48, borderRadius: 12, background: k.bg, color: k.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', flexShrink: 0 }}>{k.icon}</div>
            <div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: k.color }}>{k.value}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 2 }}>{k.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>

        {/* Revenue Chart (last 7 days) */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontWeight: 700, marginBottom: 20, fontSize: '1rem' }}>Revenue — Last 7 Days</h3>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 180 }}>
            {revenueByDay.map((d, i) => {
              const pct = maxRevenue > 0 ? (d.revenue / maxRevenue) * 100 : 0;
              return (
                <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <div style={{ fontSize: '0.65rem', color: 'var(--accent)', fontWeight: 700 }}>
                    {d.revenue > 0 ? `₹${d.revenue.toFixed(0)}` : ''}
                  </div>
                  <div style={{ width: '100%', height: `${Math.max(pct, 4)}%`, background: d.revenue > 0 ? 'var(--accent-gradient)' : 'var(--bg-elevated)', borderRadius: 6, transition: 'height 0.5s ease', minHeight: 4 }} title={`₹${d.revenue.toFixed(2)}`} />
                  <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.2 }}>{d.date}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Order Status Breakdown */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontWeight: 700, marginBottom: 20, fontSize: '1rem' }}>Order Status Breakdown</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {Object.entries(statusBreakdown).map(([status, count]) => {
              const cfg = statusConfig[status] || { color: '#999', label: status };
              const pct = totalStatusCount > 0 ? (count / totalStatusCount) * 100 : 0;
              return (
                <div key={status}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: '0.8rem' }}>
                    <span style={{ color: cfg.color, fontWeight: 600 }}>{cfg.label}</span>
                    <span style={{ color: 'var(--text-secondary)' }}>{count} ({pct.toFixed(0)}%)</span>
                  </div>
                  <div style={{ height: 8, background: 'var(--bg-elevated)', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: cfg.color, borderRadius: 4, transition: 'width 0.6s ease' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>

        {/* Top Selling Items */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontWeight: 700, marginBottom: 20, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <HiOutlineFire style={{ color: '#e17055' }} /> Top Selling Items
          </h3>
          {topItems.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)', fontSize: '0.9rem' }}>No sales data yet</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {topItems.map((item, i) => {
                const pct = (item.qty / maxQty) * 100;
                const medal = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'][i] || '';
                return (
                  <div key={i}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: 4 }}>
                      <span style={{ fontWeight: 600 }}>{medal} {item.name}</span>
                      <span style={{ color: 'var(--text-secondary)' }}>{item.qty} sold · ₹{item.revenue.toFixed(0)}</span>
                    </div>
                    <div style={{ height: 8, background: 'var(--bg-elevated)', borderRadius: 4 }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: i === 0 ? 'var(--accent-gradient)' : 'var(--bg-elevated-2, #c0c0c0)', borderRadius: 4, transition: 'width 0.6s ease', opacity: 1 - i * 0.12 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Payment Method Breakdown */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontWeight: 700, marginBottom: 20, fontSize: '1rem' }}>Payment Methods</h3>
          {Object.keys(paymentBreakdown).length === 0 ? (
            <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)', fontSize: '0.9rem' }}>No payment data yet</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {Object.entries(paymentBreakdown).map(([method, count], i) => {
                const total = Object.values(paymentBreakdown).reduce((a, b) => a + b, 0);
                const pct = (count / total) * 100;
                const colors = ['#6c5ce7', '#00b894', '#0984e3', '#fdcb6e', '#e17055'];
                return (
                  <div key={method}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: 4 }}>
                      <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{method}</span>
                      <span style={{ color: 'var(--text-secondary)' }}>{count} orders ({pct.toFixed(0)}%)</span>
                    </div>
                    <div style={{ height: 8, background: 'var(--bg-elevated)', borderRadius: 4 }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: colors[i % colors.length], borderRadius: 4, transition: 'width 0.6s ease' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
