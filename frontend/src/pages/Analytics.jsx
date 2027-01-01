import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlineTrendingUp, HiOutlineShoppingCart, HiOutlineCurrencyRupee, HiOutlineChartBar, HiOutlineFire } from 'react-icons/hi';
import { Download } from 'lucide-react';
import Dropdown from '../components/Dropdown';
import PageLoader from '../components/PageLoader';

export default function Analytics() {
  const { activeBranch } = useBranch();
  const { restaurant: authRestaurant } = useAuth();
  const restaurant = activeBranch || authRestaurant;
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
      if (dateFilter === 'today') start = new Date(now);
      else if (dateFilter === 'week') start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      else if (dateFilter === 'month') start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      else if (dateFilter === 'year') start = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
      else if (dateFilter === 'custom') { start = new Date(customDateRange.start); end = new Date(customDateRange.end); }
      if (start && end) params = `?startDate=${start.toISOString()}&endDate=${end.toISOString()}`;
    }
    const res = await api.getAnalytics(restaurant._id, params);
    if (res.success) setData(res.data);
    else toast.error('Failed to load analytics');
    setLoading(false);
  };

  if (loading) return <PageLoader sublabel="Loading analytics report..." />;
  if (!data) return null;

  const { summary, revenueByDay, topItems, statusBreakdown, paymentBreakdown, popularHours = [], typeBreakdown = {} } = data;
  const maxRevenue = Math.max(...revenueByDay.map(d => d.revenue), 1);
  const maxQty = Math.max(...topItems.map(i => i.qty), 1);
  const totalStatusCount = Object.values(statusBreakdown).reduce((a, b) => a + b, 0);

  const statusConfig = {
    completed: { color: 'var(--success)', label: 'Completed' },
    pending: { color: 'var(--warning)', label: 'Pending' },
    preparing: { color: 'var(--info)', label: 'Preparing' },
    ready: { color: 'var(--secondary)', label: 'Ready' },
    served: { color: '#0ea5e9', label: 'Served' },
    cancelled: { color: 'var(--danger)', label: 'Cancelled' },
  };

  const downloadReport = () => {
    let csv = `RESTAURANT ANALYTICS REPORT - ${restaurant?.name}\n\n`;
    csv += `SUMMARY\nTotal Revenue,Rs ${summary.totalRevenue.toFixed(2)}\nTotal Orders,${summary.totalOrders}\nCompleted Orders,${summary.completedOrders}\nAvg Order Value,Rs ${summary.avgOrderValue.toFixed(2)}\n\n`;
    csv += `REVENUE BY DAY (Last 7 Days)\nDate,Revenue,Orders\n`;
    revenueByDay.forEach(d => { csv += `${d.date},Rs ${d.revenue.toFixed(2)},${d.count}\n`; });
    csv += `\nTOP SELLING ITEMS\nItem Name,Quantity Sold,Revenue Generated\n`;
    topItems.forEach(i => { csv += `"${i.name}",${i.qty},Rs ${i.revenue.toFixed(2)}\n`; });
    csv += `\nORDER TYPES\nType,Count\n`;
    Object.entries(typeBreakdown).forEach(([k, v]) => csv += `${k},${v}\n`);
    csv += `\nPAYMENT METHODS\nMethod,Count\n`;
    Object.entries(paymentBreakdown).forEach(([k, v]) => csv += `${k},${v}\n`);
    csv += `\nPOPULAR HOURS\nHour,Order Count\n`;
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
    toast.success('Analytics report downloaded!');
  };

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
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">Revenue trends, peak hours, and performance for {restaurant?.name}.</p>
        </div>
        <div className="header-actions filter-toolbar">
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
            className="filter-dropdown"
          />
          {dateFilter === 'custom' && (
            <div className="date-range-group">
              <input type="date" className="input" value={customDateRange.start} onChange={e => setCustomDateRange(prev => ({ ...prev, start: e.target.value }))} />
              <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>to</span>
              <input type="date" className="input" value={customDateRange.end} onChange={e => setCustomDateRange(prev => ({ ...prev, end: e.target.value }))} />
            </div>
          )}
          <button className="btn btn-primary" onClick={downloadReport}>
            <Download size={15} /> Export CSV
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid-4" style={{ marginBottom: 20 }}>
        {[
          { label: 'Total Revenue', value: `₹${summary.totalRevenue.toFixed(0)}`, icon: <HiOutlineCurrencyRupee size={20} />, color: 'var(--success)', bg: 'var(--success-bg)' },
          { label: 'Total Orders', value: summary.totalOrders, icon: <HiOutlineShoppingCart size={20} />, color: 'var(--secondary)', bg: 'var(--secondary-bg)' },
          { label: 'Completed Orders', value: summary.completedOrders, icon: <HiOutlineTrendingUp size={20} />, color: 'var(--info)', bg: 'var(--info-bg)' },
          { label: 'Avg Order Value', value: `₹${summary.avgOrderValue.toFixed(0)}`, icon: <HiOutlineChartBar size={20} />, color: 'var(--warning)', bg: 'var(--warning-bg)' },
        ].map((k, i) => (
          <div key={i} className="stat-card">
            <div className="stat-header">
              <span className="stat-label">{k.label}</span>
              <div className="stat-icon" style={{ background: k.bg, color: k.color }}>{k.icon}</div>
            </div>
            <div className="stat-value">{k.value}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="dashboard-split" style={{ marginBottom: 20 }}>
        <div className="glass-card">
          <div className="card-header">
            <h3 className="section-title">Revenue Trend</h3>
            <span className="badge badge-neutral">Daily</span>
          </div>
          <div className="card-body">
            <div className="chart-scroll-wrap">
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 200, minWidth: 300 }}>
                {revenueByDay.map((d, i) => {
                  const isPeak = d.revenue > 0 && d.revenue === maxRevenue;
                  const pct = d.revenue > 0 ? Math.max((d.revenue / maxRevenue) * 100, 6) : 3;
                  const lbl = formatChartDate(d.date);
                  return (
                    <div key={i} style={{ flex: 1, minWidth: 0, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                      <span className="tabular" style={{ fontSize: '0.65rem', color: isPeak ? 'var(--gold-text)' : (d.revenue > 0 ? 'var(--text-secondary)' : 'var(--text-muted)'), fontWeight: isPeak ? 700 : 600, whiteSpace: 'nowrap' }}>
                        {d.revenue > 0 ? `₹${d.revenue >= 1000 ? (d.revenue / 1000).toFixed(1) + 'k' : d.revenue.toFixed(0)}` : '—'}
                      </span>
                      <div
                        title={`₹${d.revenue.toFixed(2)}${isPeak ? ' (Peak)' : ''}`}
                        style={{
                          width: '100%', maxWidth: 38, height: `${pct}%`,
                          background: isPeak ? 'var(--gold)' : (d.revenue > 0 ? 'var(--ink-solid)' : 'var(--bg-tertiary)'),
                          borderRadius: '5px 5px 2px 2px', transition: 'height 0.45s ease'
                        }}
                      />
                      <span style={{ fontSize: '0.65rem', lineHeight: 1.2, color: isPeak ? 'var(--text-primary)' : 'var(--text-muted)', fontWeight: isPeak ? 600 : 400, textAlign: 'center' }}>
                        <span style={{ display: 'block' }}>{lbl.top}</span>
                        {lbl.bottom && <span style={{ display: 'block', fontSize: '0.61rem', opacity: 0.82 }}>{lbl.bottom}</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <h3 className="section-title">Peak Traffic Hours</h3>
            <span className="badge badge-neutral">8 AM – 11 PM</span>
          </div>
          <div className="card-body">
            <div className="chart-scroll-wrap">
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 5, height: 200, minWidth: 420 }}>
                {popularHours.filter(h => h.hour >= 8 && h.hour <= 23).map((h, i) => {
                  const maxCount = Math.max(...popularHours.map(x => x.count), 1);
                  const isPeak = h.count > 0 && h.count === maxCount;
                  const pct = h.count > 0 ? Math.max((h.count / maxCount) * 100, 6) : 3;
                  const displayHour = h.hour === 12 ? '12p' : h.hour > 12 ? `${h.hour - 12}p` : `${h.hour}a`;
                  return (
                    <div key={i} style={{ flex: 1, minWidth: 20, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 5 }}>
                      <span className="tabular" style={{ fontSize: '0.6rem', color: isPeak ? 'var(--gold-text)' : 'var(--text-muted)', fontWeight: isPeak ? 700 : 600 }}>{h.count > 0 ? h.count : ''}</span>
                      <div
                        title={`${h.count} orders at ${displayHour}${isPeak ? ' (Peak)' : ''}`}
                        style={{
                          width: '100%', height: `${pct}%`,
                          background: isPeak ? 'var(--gold)' : (h.count > 0 ? 'var(--accent)' : 'var(--bg-tertiary)'),
                          borderRadius: '4px 4px 2px 2px', transition: 'height 0.45s ease'
                        }}
                      />
                      <span style={{ fontSize: '0.6rem', color: isPeak ? 'var(--text-primary)' : 'var(--text-muted)', fontWeight: isPeak ? 600 : 400, whiteSpace: 'nowrap' }}>{displayHour}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Breakdowns Row */}
      <div className="grid-3" style={{ marginBottom: 20 }}>
        <div className="glass-card">
          <div className="card-header"><h3 className="section-title">Order Status</h3></div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {Object.entries(statusBreakdown).map(([status, count]) => {
              const cfg = statusConfig[status] || { color: 'var(--text-muted)', label: status };
              const pct = totalStatusCount > 0 ? (count / totalStatusCount) * 100 : 0;
              return (
                <div key={status}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, fontSize: '0.82rem' }}>
                    <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{cfg.label}</span>
                    <span className="tabular" style={{ color: 'var(--text-muted)' }}>{count} ({pct.toFixed(0)}%)</span>
                  </div>
                  <div style={{ height: 7, background: 'var(--bg-tertiary)', borderRadius: 999, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: cfg.color, borderRadius: 999, transition: 'width 0.5s ease' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header"><h3 className="section-title">Order Types</h3></div>
          <div className="card-body">
            {Object.keys(typeBreakdown).length === 0 ? (
              <div style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)', fontSize: '0.84rem' }}>No data</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {Object.entries(typeBreakdown).map(([type, count], i) => {
                  const total = Object.values(typeBreakdown).reduce((a, b) => a + b, 0);
                  const pct = (count / total) * 100;
                  const colors = ['var(--accent)', 'var(--gold)', 'var(--info)'];
                  return (
                    <div key={type}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 5 }}>
                        <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{type}</span>
                        <span className="tabular" style={{ color: 'var(--text-muted)' }}>{count} ({pct.toFixed(0)}%)</span>
                      </div>
                      <div style={{ height: 7, background: 'var(--bg-tertiary)', borderRadius: 999 }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: colors[i % colors.length], borderRadius: 999 }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header"><h3 className="section-title">Payment Methods</h3></div>
          <div className="card-body">
            {Object.keys(paymentBreakdown).length === 0 ? (
              <div style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)', fontSize: '0.84rem' }}>No payment data yet</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {Object.entries(paymentBreakdown).map(([method, count], i) => {
                  const total = Object.values(paymentBreakdown).reduce((a, b) => a + b, 0);
                  const pct = (count / total) * 100;
                  const colors = ['var(--accent)', 'var(--gold)', 'var(--info)', 'var(--success)', 'var(--secondary)'];
                  return (
                    <div key={method}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 5 }}>
                        <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{method}</span>
                        <span className="tabular" style={{ color: 'var(--text-muted)' }}>{count} ({pct.toFixed(0)}%)</span>
                      </div>
                      <div style={{ height: 7, background: 'var(--bg-tertiary)', borderRadius: 999 }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: colors[i % colors.length], borderRadius: 999 }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Top Selling Items */}
      <div className="glass-card">
        <div className="card-header">
          <h3 className="section-title"><HiOutlineFire color="var(--accent)" size={18} /> Top Selling Dishes</h3>
        </div>
        <div className="card-body">
          {topItems.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)', fontSize: '0.86rem' }}>No sales data yet</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {topItems.map((item, i) => {
                const pct = (item.qty / maxQty) * 100;
                return (
                  <div key={i}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: '0.86rem', marginBottom: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 160px' }}>
                        <span className="badge badge-neutral tabular" style={{ minWidth: 26, justifyContent: 'center', flexShrink: 0 }}>#{i + 1}</span>
                        <span className="truncate" style={{ fontWeight: 600 }}>{item.name}</span>
                      </div>
                      <span className="tabular" style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                        <strong>{item.qty}</strong> sold · ₹{item.revenue.toFixed(0)}
                      </span>
                    </div>
                    <div style={{ height: 7, background: 'var(--bg-tertiary)', borderRadius: 999 }}>
                      <div style={{
                        height: '100%', width: `${pct}%`,
                        background: i === 0 ? 'var(--gold)' : 'var(--accent)',
                        opacity: i === 0 ? 1 : Math.max(0.42, 0.95 - i * 0.1),
                        borderRadius: 999, transition: 'width 0.5s ease'
                      }} />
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
