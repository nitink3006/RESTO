import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { Users, Send, Target, Award, ShieldAlert, Heart, MessageSquare, Lightbulb } from 'lucide-react';
import { motion } from 'framer-motion';
import Dropdown from '../components/Dropdown';
import PageLoader from '../components/PageLoader';

export default function Marketing() {
  const { activeBranch } = useBranch();
  const { restaurant: authRestaurant } = useAuth();
  const restaurant = activeBranch || authRestaurant;
  const [stats, setStats] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [campaign, setCampaign] = useState({ targetSegment: 'champion', offerCode: '', message: '' });
  const [sending, setSending] = useState(false);

  useEffect(() => { if (restaurant?._id) loadStats(); }, [restaurant]);

  const loadStats = async () => {
    try {
      setLoading(true);
      const [res, cmp] = await Promise.all([
        api.getMarketingStats(restaurant._id),
        api.getCampaigns(restaurant._id)
      ]);
      if (res.success) setStats(res.data);
      if (cmp.success) setCampaigns(cmp.data);
    } catch { toast.error('Failed to load marketing stats'); }
    finally { setLoading(false); }
  };

  const handleSendCampaign = async (e) => {
    e.preventDefault();
    if (!campaign.message) { toast.error('Please enter a message'); return; }
    setSending(true);
    try {
      const res = await api.sendCampaign({
        restaurantId: restaurant._id,
        targetSegment: campaign.targetSegment,
        message: campaign.message,
        offerCode: campaign.offerCode
      });
      if (res.success) {
        toast.success(res.message);
        setCampaigns([res.campaign, ...campaigns]);
        setCampaign({ targetSegment: 'champion', offerCode: '', message: '' });
      } else toast.error(res.message);
    } catch { toast.error('Failed to send campaign'); }
    finally { setSending(false); }
  };

  const prefillMessage = (segment) => {
    if (segment === 'champion') return "Hi there! As one of our top customers, enjoy exclusive early access to our Chef's Special menu this weekend. Show this message for a complimentary dessert.";
    if (segment === 'at_risk' || segment === 'lost') return "We've missed you! Visit us this week and use code MISSYOU20 for flat 20% OFF your entire bill. See you soon!";
    if (segment === 'loyal') return "Thanks for being a regular! Earn double Loyalty Points on your next order when you dine in before Sunday.";
    return 'Check out our latest offers!';
  };

  if (loading) return <PageLoader sublabel="Loading marketing insights..." />;
  if (!stats) return <div className="flex-center" style={{ padding: 80, color: 'var(--text-muted)' }}>Failed to load marketing data</div>;

  return (
    <div className="animate-fadeIn" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Marketing Hub</h1>
          <p className="page-subtitle">Engage customer segments with targeted SMS & WhatsApp campaigns.</p>
        </div>
      </div>

      {/* Top KPI Row */}
      <div className="kpi-grid-4">
        {[
          { label: 'Total Audience', value: stats.totalCustomers, icon: <Users size={19} />, color: 'var(--accent)', bg: 'var(--accent-glow)' },
          { label: 'Champions', value: stats.segments.champion || 0, icon: <Award size={19} />, color: 'var(--success)', bg: 'var(--success-bg)' },
          { label: 'At Risk', value: stats.segments.at_risk || 0, icon: <ShieldAlert size={19} />, color: 'var(--warning)', bg: 'var(--warning-bg)' },
          { label: 'SMS Reachable', value: stats.optedIn || 0, icon: <Target size={19} />, color: 'var(--secondary)', bg: 'var(--secondary-bg)' },
        ].map((s, i) => (
          <div key={i} className="stat-card">
            <div className="stat-header">
              <span className="stat-label">{s.label}</span>
              <div className="stat-icon" style={{ background: s.bg, color: s.color }}>{s.icon}</div>
            </div>
            <div className="stat-value">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="dashboard-split" style={{ alignItems: 'start' }}>
        {/* Segmentation */}
        <div className="glass-card">
          <div className="card-header">
            <h3 className="section-title"><Heart size={17} color="var(--accent)" /> Customer Segmentation</h3>
          </div>
          <div className="card-body">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {[
                { id: 'champion', label: 'Champions', count: stats.segments.champion, color: 'var(--success)' },
                { id: 'loyal', label: 'Loyal', count: stats.segments.loyal, color: 'var(--info)' },
                { id: 'new', label: 'New', count: stats.segments.new, color: 'var(--secondary)' },
                { id: 'at_risk', label: 'At Risk', count: stats.segments.at_risk, color: 'var(--warning)' },
                { id: 'lost', label: 'Lost', count: stats.segments.lost, color: 'var(--danger)' }
              ].map(seg => (
                <div key={seg.id} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 92 }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{seg.label}</div>
                    <div className="tabular" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      {stats.totalCustomers ? Math.round((seg.count / stats.totalCustomers) * 100) : 0}%
                    </div>
                  </div>
                  <div style={{ flex: 1, background: 'var(--bg-tertiary)', height: 8, borderRadius: 999, overflow: 'hidden' }}>
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${stats.totalCustomers ? (seg.count / stats.totalCustomers) * 100 : 0}%` }}
                      transition={{ duration: 0.7, delay: 0.1 }}
                      style={{ height: '100%', background: seg.color, borderRadius: 999 }}
                    />
                  </div>
                  <div className="tabular" style={{ width: 36, textAlign: 'right', fontSize: '0.96rem', fontWeight: 800, color: seg.color }}>{seg.count}</div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>
                Loyalty Tiers Breakdown
              </div>
              <div className="kpi-grid-4" style={{ gap: 10 }}>
                {[
                  { label: 'Bronze', count: stats.tiers.Bronze, color: '#b46a28' },
                  { label: 'Silver', count: stats.tiers.Silver, color: '#64748b' },
                  { label: 'Gold', count: stats.tiers.Gold, color: '#d97706' },
                  { label: 'Platinum', count: stats.tiers.Platinum, color: '#4f46e5' }
                ].map(tier => (
                  <div key={tier.label} style={{ background: 'var(--bg-tertiary)', padding: '12px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', borderTop: `2.5px solid ${tier.color}`, textAlign: 'center' }}>
                    <div className="tabular" style={{ fontSize: '1.25rem', fontWeight: 800, color: tier.color }}>{tier.count}</div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)', marginTop: 2 }}>{tier.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Campaign Builder */}
        <div className="glass-card">
          <div className="card-header">
            <h3 className="section-title"><MessageSquare size={17} color="var(--accent)" /> Campaign Broadcaster</h3>
          </div>
          <div className="card-body">
            <form onSubmit={handleSendCampaign} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label>Target Segment</label>
                <Dropdown
                  value={campaign.targetSegment}
                  onChange={val => setCampaign({ ...campaign, targetSegment: val, message: prefillMessage(val) })}
                  options={[
                    { label: `All Customers (${stats.totalCustomers})`, value: 'all' },
                    { label: `Champions (${stats.segments.champion})`, value: 'champion' },
                    { label: `Loyal (${stats.segments.loyal})`, value: 'loyal' },
                    { label: `At Risk (${stats.segments.at_risk})`, value: 'at_risk' },
                    { label: `Lost (${stats.segments.lost})`, value: 'lost' }
                  ]}
                />
                <div className="tabular" style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  Estimated reach: <strong style={{ color: 'var(--success)' }}>
                    {campaign.targetSegment === 'all' ? stats.optedIn : Math.min(stats.optedIn, stats.segments[campaign.targetSegment] || 0)}
                  </strong> opted-in guests
                </div>
              </div>

              <div className="form-group">
                <label>Offer Code (Optional)</label>
                <input className="input mono" placeholder="e.g. MISSYOU20" value={campaign.offerCode} onChange={e => setCampaign({ ...campaign, offerCode: e.target.value.toUpperCase() })} />
              </div>

              <div className="form-group">
                <label>Message</label>
                <textarea className="input textarea" rows="4" placeholder="Write your promotional message..." value={campaign.message} onChange={e => setCampaign({ ...campaign, message: e.target.value })} />
                <div className="tabular" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'right' }}>{campaign.message.length} chars</div>
              </div>

              <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={sending}>
                {sending ? <span className="resto-loader-sm" /> : <><Send size={16} /> Launch Campaign</>}
              </button>
            </form>

            <div style={{ marginTop: 14, padding: '11px 14px', background: 'var(--success-bg)', border: '1px solid var(--success-border)', borderRadius: 'var(--radius-sm)', display: 'flex', gap: 9, alignItems: 'flex-start' }}>
              <Lightbulb size={16} color="var(--success)" style={{ flexShrink: 0, marginTop: 2 }} />
              <p style={{ fontSize: '0.78rem', color: 'var(--text-primary)', margin: 0, lineHeight: 1.45 }}>
                Send win-back offers to <strong>At Risk</strong> customers on Thursday evenings to drive weekend reservations.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Campaign History */}
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <div className="card-header">
          <h3 className="section-title"><Send size={16} color="var(--text-muted)" /> Campaign History</h3>
        </div>
        {campaigns.length === 0 ? (
          <div className="empty-state" style={{ padding: 36 }}>
            <div className="empty-state-title">No campaigns launched yet</div>
            <div className="empty-state-text">Use the broadcaster above to reach your audience.</div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date Sent</th>
                  <th>Segment</th>
                  <th>Message</th>
                  <th>Offer Code</th>
                  <th>Reach</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map(cmp => (
                  <tr key={cmp._id}>
                    <td className="tabular" style={{ fontSize: '0.82rem', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                      {new Date(cmp.sentAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
                    </td>
                    <td>
                      <span className={`badge ${cmp.targetSegment === 'champion' ? 'badge-success' : cmp.targetSegment === 'all' ? 'badge-neutral' : 'badge-warning'}`} style={{ textTransform: 'capitalize' }}>
                        {cmp.targetSegment}
                      </span>
                    </td>
                    <td style={{ maxWidth: 320 }}>
                      <div className="truncate" style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }} title={cmp.message}>{cmp.message}</div>
                    </td>
                    <td>{cmp.offerCode ? <span className="badge badge-accent mono">{cmp.offerCode}</span> : '—'}</td>
                    <td className="tabular" style={{ fontWeight: 700 }}>{cmp.targetedCount}</td>
                    <td><span className={`badge ${cmp.status === 'sent' ? 'badge-success' : 'badge-danger'}`} style={{ textTransform: 'uppercase' }}>{cmp.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
