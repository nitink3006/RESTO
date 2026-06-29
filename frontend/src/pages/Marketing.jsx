import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { Users, Send, Target, Award, ShieldAlert, Heart, MessageSquare } from 'lucide-react';
import { motion } from 'framer-motion';
import Dropdown from '../components/Dropdown';

export default function Marketing() {
  const { restaurant } = useAuth();
  const [stats, setStats] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [campaign, setCampaign] = useState({
    targetSegment: 'champion',
    offerCode: '',
    message: ''
  });
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (restaurant?._id) {
      loadStats();
    }
  }, [restaurant]);

  const loadStats = async () => {
    try {
      setLoading(true);
      const [res, cmp] = await Promise.all([
        api.getMarketingStats(restaurant._id),
        api.getCampaigns(restaurant._id)
      ]);
      if (res.success) setStats(res.data);
      if (cmp.success) setCampaigns(cmp.data);
    } catch (err) {
      toast.error('Failed to load marketing stats');
    } finally {
      setLoading(false);
    }
  };

  const handleSendCampaign = async (e) => {
    e.preventDefault();
    if (!campaign.message) {
      toast.error('Please enter a message');
      return;
    }
    
    setSending(true);
    try {
      const res = await api.sendCampaign({
        restaurantId: restaurant._id,
        targetSegment: campaign.targetSegment,
        message: campaign.message,
        offerCode: campaign.offerCode
      });
      if (res.success) {
        toast.success(res.message, { icon: '🚀' });
        setCampaigns([res.campaign, ...campaigns]);
        setCampaign({ targetSegment: 'champion', offerCode: '', message: '' });
      } else {
        toast.error(res.message);
      }
    } catch (err) {
      toast.error('Failed to send campaign');
    } finally {
      setSending(false);
    }
  };

  const prefillMessage = (segment) => {
    if (segment === 'champion') {
      return "Hi there! As one of our top customers, we're giving you exclusive early access to our Chef's Special menu this weekend! Show this message to claim a complimentary dessert. 🍰";
    }
    if (segment === 'at_risk' || segment === 'lost') {
      return "We've missed you! 🥺 Come back this week and use code MISSYOU20 for flat 20% OFF your entire bill. See you soon!";
    }
    if (segment === 'loyal') {
      return "Thanks for being a regular! Here's a quick surprise: Get double Loyalty Points on your next order if you visit us before Sunday. 🎉";
    }
    return "Check out our latest offers!";
  };

  if (loading) return <div className="flex-center" style={{ height: 'calc(100vh - 100px)' }}><div className="resto-loader"></div></div>;
  if (!stats) return <div className="flex-center" style={{ height: 'calc(100vh - 100px)' }}>Failed to load data</div>;

  return (
    <div className="animate-fadeIn" style={{ display: 'flex', flexDirection: 'column', gap: 24, paddingBottom: 40 }}>
      <div>
        <h1 className="page-title">Marketing & CRM 🚀</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Engage your segments and boost retention with smart campaigns.</p>
      </div>

      {/* Top Stats */}
      <div className="grid-4">
        <div className="glass-card" style={{ padding: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 4, fontWeight: 600, textTransform: 'uppercase' }}>Total Audience</div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)' }}>{stats.totalCustomers}</div>
          </div>
          <div style={{ width: 48, height: 48, borderRadius: 14, background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)' }}><Users size={24} /></div>
        </div>
        <div className="glass-card" style={{ padding: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 4, fontWeight: 600, textTransform: 'uppercase' }}>Champions</div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10b981' }}>{stats.segments.champion || 0}</div>
          </div>
          <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(16,185,129,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981' }}><Award size={24} /></div>
        </div>
        <div className="glass-card" style={{ padding: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 4, fontWeight: 600, textTransform: 'uppercase' }}>At Risk</div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#f59e0b' }}>{stats.segments.at_risk || 0}</div>
          </div>
          <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(245,158,11,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f59e0b' }}><ShieldAlert size={24} /></div>
        </div>
        <div className="glass-card" style={{ padding: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 4, fontWeight: 600, textTransform: 'uppercase' }}>SMS Reachable</div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#8b5cf6' }}>{stats.optedIn || 0}</div>
          </div>
          <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(139,92,246,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8b5cf6' }}><Target size={24} /></div>
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Left: RFM Segments Visualization */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Heart size={20} color="var(--accent)" /> Customer Segmentation
          </h2>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {[
              { id: 'champion', label: 'Champions', count: stats.segments.champion, color: '#10b981', desc: 'Top spenders, frequent visitors' },
              { id: 'loyal', label: 'Loyal', count: stats.segments.loyal, color: '#3b82f6', desc: 'Consistent repeat customers' },
              { id: 'new', label: 'New', count: stats.segments.new, color: '#8b5cf6', desc: 'Recently acquired, low frequency' },
              { id: 'at_risk', label: 'At Risk', count: stats.segments.at_risk, color: '#f59e0b', desc: 'Used to come often, haven\'t visited in 30+ days' },
              { id: 'lost', label: 'Lost', count: stats.segments.lost, color: '#ef4444', desc: 'Haven\'t visited in 60+ days' }
            ].map(seg => (
              <div key={seg.id} style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ width: 100 }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>{seg.label}</div>
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{stats.totalCustomers ? Math.round((seg.count / stats.totalCustomers) * 100) : 0}% of total</div>
                </div>
                <div style={{ flex: 1, background: 'var(--bg-tertiary)', height: 10, borderRadius: 5, overflow: 'hidden' }}>
                  <motion.div 
                    initial={{ width: 0 }} 
                    animate={{ width: `${stats.totalCustomers ? (seg.count / stats.totalCustomers) * 100 : 0}%` }} 
                    transition={{ duration: 1, delay: 0.2 }}
                    style={{ height: '100%', background: seg.color, borderRadius: 5, boxShadow: `0 0 10px ${seg.color}80` }} 
                  />
                </div>
                <div style={{ width: 40, textAlign: 'right', fontSize: '1.1rem', fontWeight: 800, color: seg.color }}>{seg.count}</div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 24, padding: 16, background: 'var(--bg-tertiary)', borderRadius: 12, border: '1px solid var(--glass-border-dark)' }}>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: 12 }}>Gamified Tiers Breakdown</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, textAlign: 'center' }}>
              {[
                { label: 'Bronze', count: stats.tiers.Bronze, color: '#cd7f32' },
                { label: 'Silver', count: stats.tiers.Silver, color: '#c0c0c0' },
                { label: 'Gold', count: stats.tiers.Gold, color: '#ffb300' },
                { label: 'Platinum', count: stats.tiers.Platinum, color: '#e5e4e2' }
              ].map(tier => (
                <div key={tier.label} style={{ background: 'var(--bg-secondary)', padding: '16px 12px', borderRadius: 12, border: '1px solid var(--glass-border)', position: 'relative', overflow: 'hidden' }}>
                  <div style={{ position: 'absolute', top: 0, left: 0, width: '4px', height: '100%', background: tier.color }}></div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: tier.color, marginBottom: 4 }}>{tier.count}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700 }}>{tier.label}</div>
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: 8 }}>
                    {stats.totalCustomers ? Math.round((tier.count / stats.totalCustomers) * 100) : 0}% of users
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Campaign Builder */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageSquare size={20} color="var(--accent)" /> Campaign Broadcaster
          </h2>
          
          <form onSubmit={handleSendCampaign} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group">
              <label>Target Audience Segment</label>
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
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: 'var(--success)' }}></span>
                Estimated Reach: <strong style={{ color: 'var(--text-primary)' }}>
                  {campaign.targetSegment === 'all' 
                    ? stats.optedIn 
                    : Math.min(stats.optedIn, stats.segments[campaign.targetSegment] || 0)} opted-in customers
                </strong>
              </div>
            </div>
            
            <div className="form-group">
              <label>Offer Code (Optional)</label>
              <input 
                className="input" 
                placeholder="e.g. MISSYOU20" 
                value={campaign.offerCode} 
                onChange={e => setCampaign({ ...campaign, offerCode: e.target.value })} 
              />
            </div>

            <div className="form-group">
              <label>WhatsApp / SMS Message</label>
              <textarea 
                className="input" 
                rows="4" 
                placeholder="Type your promotional message here..." 
                value={campaign.message} 
                onChange={e => setCampaign({ ...campaign, message: e.target.value })} 
                style={{ resize: 'vertical' }}
              />
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 4, textAlign: 'right' }}>
                {campaign.message.length} characters
              </div>
            </div>

            <button 
              type="submit" 
              className="btn btn-primary" 
              style={{ width: '100%', height: 48, fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              disabled={sending}
            >
              {sending ? <span className="resto-loader" style={{ width: 20, height: 20, borderWidth: 2 }} /> : <><Send size={18} /> Launch Campaign</>}
            </button>
          </form>
          
          <div style={{ marginTop: 16, padding: '12px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: 8, border: '1px dashed #10b981', display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <span style={{ fontSize: '1.2rem' }}>💡</span>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-primary)', margin: 0, lineHeight: 1.5 }}>
              <strong>Pro Tip:</strong> Send "We miss you" campaigns to <em>At Risk</em> customers on Thursday evenings to boost your weekend footfall!
            </p>
          </div>
        </div>
      </div>

      {/* Campaign History Table */}
      <div className="glass-card" style={{ padding: 24 }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Send size={20} color="var(--accent)" /> Campaign History
        </h2>
        {campaigns.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '40px 0', fontSize: '0.9rem' }}>
            No campaigns launched yet. Start engaging your audience!
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="resto-table">
              <thead>
                <tr>
                  <th>Date sent</th>
                  <th>Segment</th>
                  <th>Message Snippet</th>
                  <th>Offer Code</th>
                  <th>Reach</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map(cmp => (
                  <tr key={cmp._id}>
                    <td style={{ fontSize: '0.85rem' }}>{new Date(cmp.sentAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                    <td>
                      <span style={{ 
                        padding: '4px 10px', borderRadius: 6, fontSize: '0.75rem', fontWeight: 700, textTransform: 'capitalize',
                        background: cmp.targetSegment === 'champion' ? 'rgba(16,185,129,0.15)' : cmp.targetSegment === 'all' ? 'var(--bg-tertiary)' : 'rgba(245,158,11,0.15)',
                        color: cmp.targetSegment === 'champion' ? '#10b981' : cmp.targetSegment === 'all' ? 'var(--text-primary)' : '#f59e0b'
                      }}>
                        {cmp.targetSegment}
                      </span>
                    </td>
                    <td style={{ maxWidth: 300 }}>
                      <div className="truncate" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }} title={cmp.message}>
                        {cmp.message}
                      </div>
                    </td>
                    <td>
                      {cmp.offerCode ? <span style={{ fontFamily: 'monospace', fontWeight: 800, color: 'var(--accent)', background: 'var(--accent-glow)', padding: '2px 6px', borderRadius: 4 }}>{cmp.offerCode}</span> : '-'}
                    </td>
                    <td style={{ fontWeight: 800 }}>{cmp.targetedCount}</td>
                    <td>
                      <span style={{ color: cmp.status === 'sent' ? 'var(--success)' : 'var(--danger)', display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.85rem', fontWeight: 600 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: cmp.status === 'sent' ? 'var(--success)' : 'var(--danger)' }}></span>
                        {cmp.status.toUpperCase()}
                      </span>
                    </td>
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
