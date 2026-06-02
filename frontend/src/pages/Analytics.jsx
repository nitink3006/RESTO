import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlineTrendingUp, HiOutlineShoppingCart, HiOutlineCurrencyRupee, HiOutlineChartBar, HiOutlineFire } from 'react-icons/hi';
import Dropdown from '../components/Dropdown';

export default function Analytics() {
  const { restaurant } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const [dateFilter, setDateFilter] = useState('week');
  const [customDateRange, setCustomDateRange] = useState({ start: '', end: '' });

  useEffect(() => {
    if (restaurant?._id) {
      if (dateFilter === 'custom' && (!customDateRange.start || !customDateRange.end)) return;
      loadAnalytics();
    }
  }, [restaurant, dateFilter, customDateRange]);

  const loadAnalytics = async () => {
    setLoading(true);
    let params = '';
    
    if (dateFilter !== 'all') {
      const now = new Date();
      let start, end = new Date(now);
      
      if (dateFilter === 'today') {
        start = new Date(now);
      } else if (dateFilter === 'week') {
        start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      } else if (dateFilter === 'month') {
        start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      } else if (dateFilter === 'year') {
        start = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
      } else if (dateFilter === 'custom') {
        start = new Date(customDateRange.start);
        end = new Date(customDateRange.end);
      }
      
      if (start && end) {
        params = `?startDate=${start.toISOString()}&endDate=${end.toISOString()}`;
      }
    }

    const res = await api.getAnalytics(restaurant._id, params);
    if (res.success) setData(res.data);
    else toast.error('Failed to load analytics');
    setLoading(false);
  };

  if (loading) return <div className="flex-center" style={{ padding: 80 }}><div className="resto-loader"></div></div>;
  if (!data) return null;

  const { summary, revenueByDay, topItems, statusBreakdown, paymentBreakdown, popularHours = [], typeBreakdown = {} } = data;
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

  const downloadReport = () => {
    let csv = `RESTAURANT ANALYTICS REPORT - ${restaurant?.name}\n\n`;
    
    csv += `SUMMARY\n`;
    csv += `Total Revenue,Rs ${summary.totalRevenue.toFixed(2)}\n`;
    csv += `Total Orders,${summary.totalOrders}\n`;
    csv += `Completed Orders,${summary.completedOrders}\n`;
    csv += `Avg Order Value,Rs ${summary.avgOrderValue.toFixed(2)}\n\n`;

    csv += `REVENUE BY DAY (Last 7 Days)\n`;
    csv += `Date,Revenue,Orders\n`;
    revenueByDay.forEach(d => {
      csv += `${d.date},Rs ${d.revenue.toFixed(2)},${d.count}\n`;
    });
    csv += `\n`;

    csv += `TOP SELLING ITEMS\n`;
    csv += `Item Name,Quantity Sold,Revenue Generated\n`;
    topItems.forEach(i => {
      csv += `"${i.name}",${i.qty},Rs ${i.revenue.toFixed(2)}\n`;
    });
    csv += `\n`;

    csv += `ORDER TYPES\n`;
    csv += `Type,Count\n`;
    Object.entries(typeBreakdown).forEach(([k, v]) => csv += `${k},${v}\n`);
    csv += `\n`;

    csv += `PAYMENT METHODS\n`;
    csv += `Method,Count\n`;
    Object.entries(paymentBreakdown).forEach(([k, v]) => csv += `${k},${v}\n`);
    csv += `\n`;
    
    csv += `POPULAR HOURS\n`;
    csv += `Hour,Order Count\n`;
    popularHours.forEach(h => {
      const displayHour = h.hour === 0 ? '12 AM' : h.hour < 12 ? `${h.hour} AM` : h.hour === 12 ? '12 PM' : `${h.hour - 12} PM`;
      csv += `${displayHour},${h.count}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Analytics_${restaurant?.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Analytics report downloaded successfully!');
  };

  return (
    <div className="animate-fadeIn">
      <div className="flex-between" style={{ marginBottom: 28, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">Business insights for {restaurant?.name}</p>
        </div>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Dropdown
              value={dateFilter}
              onChange={setDateFilter}
              options={[
                { value: 'today', label: 'Today' },
                { value: 'week', label: 'Last 7 Days' },
                { value: 'month', label: 'Last 30 Days' },
                { value: 'year', label: 'Last 365 Days' },
                { value: 'all', label: 'All Time' },
                { value: 'custom', label: 'Custom Range' }
              ]}
              style={{ width: 140, height: 38 }}
            />
            {dateFilter === 'custom' && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="date" className="input" style={{ width: 130 }} value={customDateRange.start} onChange={e => setCustomDateRange(prev => ({ ...prev, start: e.target.value }))} />
                <span style={{ color: 'var(--text-muted)' }}>to</span>
                <input type="date" className="input" style={{ width: 130 }} value={customDateRange.end} onChange={e => setCustomDateRange(prev => ({ ...prev, end: e.target.value }))} />
              </div>
            )}
          </div>
          <button className="btn btn-primary" onClick={downloadReport} style={{ background: '#00b894', color: '#fff', border: 'none' }}>
            ⬇️ Download Report (CSV)
          </button>
        </div>
      </div>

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

        {/* Popular Hours */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontWeight: 700, marginBottom: 20, fontSize: '1rem' }}>Peak Traffic Hours</h3>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 180 }}>
            {popularHours.filter(h => h.hour >= 8 && h.hour <= 23).map((h, i) => {
              const maxCount = Math.max(...popularHours.map(x => x.count), 1);
              const pct = maxCount > 0 ? (h.count / maxCount) * 100 : 0;
              const displayHour = h.hour === 12 ? '12p' : h.hour > 12 ? `${h.hour - 12}p` : `${h.hour}a`;
              return (
                <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <div style={{ fontSize: '0.6rem', color: 'var(--text-secondary)', fontWeight: 600 }}>{h.count > 0 ? h.count : ''}</div>
                  <div style={{ width: '100%', height: `${Math.max(pct, 4)}%`, background: h.count > 0 ? '#ff6b35' : 'var(--bg-elevated)', borderRadius: '4px 4px 0 0', transition: 'height 0.5s ease', minHeight: 4 }} title={`${h.count} orders at ${displayHour}`} />
                  <div style={{ fontSize: '0.55rem', color: 'var(--text-muted)', textAlign: 'center', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>{displayHour}</div>
                </div>
              );
            })}
          </div>
        </div>

      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20, marginBottom: 20 }}>
        {/* Order Status Breakdown */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontWeight: 700, marginBottom: 20, fontSize: '1rem' }}>Order Status</h3>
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

        {/* Order Types */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontWeight: 700, marginBottom: 20, fontSize: '1rem' }}>Order Types</h3>
          {Object.keys(typeBreakdown || {}).length === 0 ? (
            <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>No data</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {Object.entries(typeBreakdown).map(([type, count], i) => {
                const total = Object.values(typeBreakdown).reduce((a, b) => a + b, 0);
                const pct = (count / total) * 100;
                const colors = ['#0984e3', '#fdcb6e', '#d63031'];
                return (
                  <div key={type}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: 4 }}>
                      <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{type}</span>
                      <span style={{ color: 'var(--text-secondary)' }}>{count} ({pct.toFixed(0)}%)</span>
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

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 20 }}>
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
      </div>
    </div>
  );
}
