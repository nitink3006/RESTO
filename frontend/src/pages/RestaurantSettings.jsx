import React, { useState, useEffect } from 'react';
import { useAuth, BACKEND_URL } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import { HiOutlineDownload, HiOutlineLocationMarker, HiOutlinePlus } from 'react-icons/hi';
import { Store, QrCode, Receipt, Settings2, Building2, Copy, ExternalLink, Crown, Save, Upload, RotateCcw, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import Dropdown from '../components/Dropdown';
import { useSocket } from '../context/SocketContext';

export default function RestaurantSettings() {
  const { restaurant, setRestaurant, fetchUser } = useAuth();
  const { activeBranch, branches } = useBranch();
  const [form, setForm] = useState(null);
  const [qrUrl, setQrUrl] = useState('');
  const [menuUrl, setMenuUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('general');
  const { socket } = useSocket();

  useEffect(() => {
    if (socket) {
      const handleUpdate = () => { if (fetchUser) fetchUser(); };
      socket.on('restaurantUpdate', handleUpdate);
      return () => { socket.off('restaurantUpdate', handleUpdate); };
    }
  }, [socket, fetchUser]);

  useEffect(() => {
    const handleOpenBranches = () => setActiveTab('branches');
    window.addEventListener('open-branches', handleOpenBranches);
    return () => window.removeEventListener('open-branches', handleOpenBranches);
  }, []);

  useEffect(() => {
    if (activeBranch) {
      setForm({
        name: activeBranch.name || '',
        slug: activeBranch.slug || '',
        logo: activeBranch.logo || '',
        description: activeBranch.description || '',
        gstNumber: activeBranch.gstNumber || '',
        fssaiNumber: activeBranch.fssaiNumber || '',
        'contact.phone': activeBranch.contact?.phone || '',
        'contact.email': activeBranch.contact?.email || '',
        'address.street': activeBranch.address?.street || '',
        'address.city': activeBranch.address?.city || '',
        'address.state': activeBranch.address?.state || '',
        'address.pincode': activeBranch.address?.pincode || '',
        'settings.taxRate': activeBranch.settings?.taxRate || 5,
        'settings.serviceCharge': activeBranch.settings?.serviceCharge || 0,
        'settings.autoAcceptOrders': activeBranch.settings?.autoAcceptOrders ?? true,
        'settings.enableDineIn': activeBranch.settings?.enableDineIn ?? true,
        'settings.enableTakeaway': activeBranch.settings?.enableTakeaway ?? true,
        'settings.enableDelivery': activeBranch.settings?.enableDelivery ?? false,
        'settings.enableLoyalty': activeBranch.settings?.enableLoyalty ?? false,
        'settings.loyaltyRewardPercent': activeBranch.settings?.loyaltyRewardPercent || 10,
        'settings.loyaltyTiers.bronzeMax': activeBranch.settings?.loyaltyTiers?.bronzeMax || 3000,
        'settings.loyaltyTiers.silverMax': activeBranch.settings?.loyaltyTiers?.silverMax || 8000,
        'settings.loyaltyTiers.goldMax': activeBranch.settings?.loyaltyTiers?.goldMax || 15000,
        'settings.themeColor': activeBranch.settings?.themeColor || '#0f5132',
        'settings.fontFamily': activeBranch.settings?.fontFamily || 'Inter, sans-serif',
      });
      setQrUrl(activeBranch.qrCodeUrl || '');
      setMenuUrl(`${window.location.origin}/menu/${activeBranch.slug}`);
    }
  }, [activeBranch]);

  const handleSave = async () => {
    setLoading(true);
    const data = {
      name: form.name, slug: form.slug, logo: form.logo, description: form.description,
      gstNumber: form.gstNumber, fssaiNumber: form.fssaiNumber,
      contact: { phone: form['contact.phone'], email: form['contact.email'] },
      address: { street: form['address.street'], city: form['address.city'], state: form['address.state'], pincode: form['address.pincode'] },
      settings: {
        taxRate: Number(form['settings.taxRate']),
        serviceCharge: Number(form['settings.serviceCharge']),
        autoAcceptOrders: form['settings.autoAcceptOrders'],
        enableDineIn: form['settings.enableDineIn'],
        enableTakeaway: form['settings.enableTakeaway'],
        enableDelivery: form['settings.enableDelivery'],
        enableLoyalty: form['settings.enableLoyalty'],
        loyaltyRewardPercent: Number(form['settings.loyaltyRewardPercent']),
        loyaltyTiers: {
          bronzeMax: Number(form['settings.loyaltyTiers.bronzeMax']),
          silverMax: Number(form['settings.loyaltyTiers.silverMax']),
          goldMax: Number(form['settings.loyaltyTiers.goldMax']),
        },
        themeColor: form['settings.themeColor'],
        fontFamily: form['settings.fontFamily'],
      }
    };
    const res = await api.updateRestaurant(activeBranch._id, data);
    setLoading(false);
    if (res.success) {
      if (activeBranch._id === restaurant._id) setRestaurant(res.data);
      toast.success('Settings saved!');
    } else toast.error(res.message);
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('image', file);
    const loadingToast = toast.loading('Uploading logo...');
    try {
      const res = await api.uploadImage(formData);
      if (res.success) {
        setForm({ ...form, logo: res.url });
        toast.success('Logo uploaded!', { id: loadingToast });
      } else toast.error(res.message || 'Upload failed', { id: loadingToast });
    } catch (err) {
      toast.error('Upload failed: ' + err.message, { id: loadingToast });
    }
  };

  if (!form) return null;

  const tabs = [
    { id: 'general', label: 'General', icon: <Store size={14} /> },
    { id: 'qr', label: 'QR Menu', icon: <QrCode size={14} /> },
    { id: 'billing', label: 'Billing & Tax', icon: <Receipt size={14} /> },
    { id: 'features', label: 'Features', icon: <Settings2 size={14} /> },
    { id: 'security', label: 'Security', icon: <ShieldCheck size={14} /> },
  ];
  const currentPlan = activeBranch?.subscription?.plan || 'basic';
  if (!activeBranch?.hqId) tabs.push({ id: 'branches', label: 'Branches', icon: <Building2 size={14} /> });

  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Configure outlet details, branding, taxes, QR ordering, and branches.</p>
        </div>
        <button className="btn btn-primary" onClick={handleSave} disabled={loading}>
          {loading ? <span className="resto-loader-sm" /> : <><Save size={15} /> Save Changes</>}
        </button>
      </div>

      <div style={{ marginBottom: 22 }}>
        <div className="tabs">
          {tabs.map(t => (
            <button key={t.id} className={`tab-btn ${activeTab === t.id ? 'active' : ''}`} onClick={() => setActiveTab(t.id)}>
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'general' && (
        <div className="glass-card settings-card-pad">
          <h3 className="section-title" style={{ marginBottom: 20 }}>General Information</h3>
          <div className="grid-2" style={{ gap: 16 }}>
            <div className="input-group"><label>Restaurant Name</label><input className="input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
            <div className="input-group"><label>Custom URL Slug</label><input className="input mono" value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} placeholder="my-restaurant-name" /></div>
            <div className="input-group"><label>Phone</label><input className="input tabular" value={form['contact.phone']} onChange={e => setForm({ ...form, 'contact.phone': e.target.value })} /></div>
            <div className="input-group"><label>Email</label><input className="input" value={form['contact.email']} onChange={e => setForm({ ...form, 'contact.email': e.target.value })} /></div>
          </div>

          <div className="divider" style={{ margin: '24px 0' }} />

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <h4 className="section-title">White-Label Branding</h4>
            {currentPlan !== 'enterprise' && <span className="badge badge-warning">Enterprise</span>}
          </div>

          {currentPlan === 'enterprise' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="brand-logo-row" style={{ background: 'var(--bg-tertiary)', padding: 16, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                {form.logo ? (
                  <img src={form.logo.startsWith('http') ? form.logo : `${BACKEND_URL}${form.logo}`} alt="Logo preview" style={{ width: 60, height: 60, borderRadius: 10, objectFit: 'contain', background: '#fff', padding: 4, border: '1px solid var(--border-subtle)' }} />
                ) : (
                  <div style={{ width: 60, height: 60, borderRadius: 10, background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed var(--border-strong)', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    No Logo
                  </div>
                )}
                <div style={{ flex: 1 }}>
                  <input type="file" accept="image/*" onChange={handleLogoUpload} style={{ display: 'none' }} id="logo-upload" />
                  <label htmlFor="logo-upload" className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', marginBottom: 6 }}>
                    <Upload size={14} /> Upload Logo
                  </label>
                  <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Recommended: 200×200px square transparent PNG.</p>
                </div>
              </div>

              <div className="grid-2" style={{ gap: 16 }}>
                <div className="input-group">
                  <label>Brand Accent Color</label>
                  <div className="brand-color-row">
                    <input type="color" value={form['settings.themeColor']} onChange={e => setForm({ ...form, 'settings.themeColor': e.target.value })} style={{ width: 42, height: 38, border: '1px solid var(--border-default)', borderRadius: 8, cursor: 'pointer', padding: 2, background: 'var(--bg-secondary)', flexShrink: 0 }} />
                    <input className="input mono" value={form['settings.themeColor']} onChange={e => setForm({ ...form, 'settings.themeColor': e.target.value })} style={{ flex: '1 1 120px', minWidth: 0 }} />
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setForm({ ...form, 'settings.themeColor': '#0f5132' })}>
                      <RotateCcw size={13} /> Reset
                    </button>
                  </div>
                </div>
                <div className="input-group">
                  <label>Typography</label>
                  <Dropdown
                    value={form['settings.fontFamily']}
                    onChange={val => setForm({ ...form, 'settings.fontFamily': val })}
                    options={[
                      { label: 'Modern (Inter)', value: 'Inter, sans-serif' },
                      { label: 'Classic (Playfair Display)', value: "'Playfair Display', serif" },
                      { label: 'Geometric (Plus Jakarta Sans)', value: "'Plus Jakarta Sans', sans-serif" },
                      { label: 'Clean (Roboto)', value: "'Roboto', sans-serif" }
                    ]}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div style={{ background: 'var(--bg-tertiary)', padding: 28, borderRadius: 'var(--radius-md)', textAlign: 'center', border: '1px solid var(--border-subtle)' }}>
              <Crown size={28} color="var(--warning)" style={{ marginBottom: 10 }} />
              <h4 style={{ fontWeight: 700, marginBottom: 6 }}>Unlock Custom Branding</h4>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', maxWidth: 420, margin: '0 auto 16px' }}>
                Upload your logo, pick a custom accent color, and rebrand both the admin portal and guest QR menu.
              </p>
              <button className="btn btn-primary btn-sm" onClick={() => setActiveTab('billing')}>View Plans</button>
            </div>
          )}

          <div className="divider" style={{ margin: '24px 0' }} />

          <div className="grid-2" style={{ gap: 16 }}>
            <div className="input-group" style={{ gridColumn: '1 / -1' }}><label>Description</label><textarea className="input textarea" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
            <div className="input-group"><label>Street Address</label><input className="input" value={form['address.street']} onChange={e => setForm({ ...form, 'address.street': e.target.value })} /></div>
            <div className="input-group"><label>City</label><input className="input" value={form['address.city']} onChange={e => setForm({ ...form, 'address.city': e.target.value })} /></div>
            <div className="input-group"><label>State</label><input className="input" value={form['address.state']} onChange={e => setForm({ ...form, 'address.state': e.target.value })} /></div>
            <div className="input-group"><label>Pincode</label><input className="input mono" value={form['address.pincode']} onChange={e => setForm({ ...form, 'address.pincode': e.target.value })} /></div>
            <div className="input-group"><label>GST Number</label><input className="input mono" value={form.gstNumber} onChange={e => setForm({ ...form, gstNumber: e.target.value })} /></div>
            <div className="input-group"><label>FSSAI Number</label><input className="input mono" value={form.fssaiNumber} onChange={e => setForm({ ...form, fssaiNumber: e.target.value })} /></div>
          </div>
        </div>
      )}

      {activeTab === 'qr' && (
        <div className="glass-card settings-card-pad">
          <h3 className="section-title" style={{ marginBottom: 20 }}>QR Code & Digital Menu</h3>
          <div className="qr-settings-layout">
            <div style={{ textAlign: 'center', maxWidth: '100%' }}>
              <div style={{ padding: 16, background: '#fff', borderRadius: 'var(--radius-lg)', display: 'inline-block', maxWidth: '100%', marginBottom: 14, border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-sm)' }}>
                <QRCodeSVG
                  id="restaurant-qr-code"
                  value={menuUrl}
                  size={210}
                  style={{ maxWidth: '100%', height: 'auto', display: 'block' }}
                  bgColor="#ffffff"
                  fgColor="#0c231a"
                  level="H"
                  includeMargin
                  imageSettings={{
                    src: activeBranch?.logo
                      ? (activeBranch.logo.startsWith('http') ? activeBranch.logo : `${BACKEND_URL}${activeBranch.logo}`)
                      : `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#0c231a"/><text x="50" y="68" font-family="Georgia,serif" font-weight="700" font-size="56" text-anchor="middle" fill="#e5c168">${(activeBranch?.name?.charAt(0) || 'R').toUpperCase()}</text></svg>`)}`,
                    height: 44, width: 44, excavate: true,
                  }}
                />
              </div>
              <div>
                <button className="btn btn-primary btn-sm" onClick={() => {
                  const svg = document.getElementById('restaurant-qr-code');
                  if (!svg) return;
                  const svgData = new XMLSerializer().serializeToString(svg);
                  const canvas = document.createElement('canvas');
                  const ctx = canvas.getContext('2d');
                  const img = new Image();
                  img.onload = () => {
                    canvas.width = img.width; canvas.height = img.height;
                    ctx.drawImage(img, 0, 0);
                    const downloadLink = document.createElement('a');
                    downloadLink.download = `QR_${activeBranch?.slug || 'menu'}.png`;
                    downloadLink.href = canvas.toDataURL('image/png');
                    downloadLink.click();
                  };
                  img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
                }}>
                  <HiOutlineDownload size={15} /> Download HD QR
                </button>
              </div>
            </div>

            <div style={{ flex: '1 1 240px', minWidth: 0 }}>
              <div className="input-group" style={{ marginBottom: 14 }}>
                <label>Public Menu URL</label>
                <div className="qr-url-row">
                  <input className="input mono" readOnly value={menuUrl} style={{ color: 'var(--accent)' }} />
                  <button className="btn btn-secondary" onClick={() => { navigator.clipboard.writeText(menuUrl); toast.success('Link copied!'); }}>
                    <Copy size={15} /> Copy
                  </button>
                </div>
              </div>
              <a href={menuUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm" style={{ marginBottom: 20 }}>
                <ExternalLink size={14} /> Preview Customer Menu
              </a>
              <div style={{ padding: 16, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.75 }}>
                <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>How it works</strong>
                1. Print this universal QR code and place it on every table.<br />
                2. Guests scan, enter their details & table number, and browse.<br />
                3. Orders route directly to Live Orders and Kitchen Display.
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'billing' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="glass-card settings-card-pad" style={{ borderTop: '3px solid var(--gold)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--gold-text)', marginBottom: 4 }}>
                  Current Subscription
                </div>
                <h3 style={{ fontSize: '1.35rem', fontWeight: 700, textTransform: 'capitalize', display: 'flex', alignItems: 'center', gap: 10 }}>
                  {currentPlan} Plan
                  <span className="badge badge-success">
                    {activeBranch?.subscription?.isActive === false ? 'Inactive' : 'Active'}
                  </span>
                </h3>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  {activeBranch?.subscription?.expiresAt
                    ? `Trial / renewal date: ${new Date(activeBranch.subscription.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
                    : (currentPlan === 'basic' ? 'Core POS, QR menu, GST billing & expenses included.' : 'Full access to plan features for your outlet.')}
                </p>
              </div>
              <div className="subscription-price-col">
                <div className="tabular" style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {currentPlan === 'enterprise' ? '₹4,999' : currentPlan === 'pro' ? '₹2,499' : '₹999'}
                  <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-muted)' }}>/mo</span>
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  Contact support to upgrade or renew billing
                </div>
              </div>
            </div>
          </div>

          <div className="glass-card settings-card-pad">
            <h3 className="section-title" style={{ marginBottom: 20 }}>Billing & Tax Configuration</h3>
            <div style={{ maxWidth: 480, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="input-group">
                <label>Total GST % (CGST + SGST)</label>
                <input className="input tabular" type="number" value={form['settings.taxRate']} onChange={e => setForm({ ...form, 'settings.taxRate': e.target.value })} />
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  Invoices automatically split tax into <strong>CGST @ {(Number(form['settings.taxRate']) || 0) / 2}%</strong> and <strong>SGST @ {(Number(form['settings.taxRate']) || 0) / 2}%</strong>.
                </p>
              </div>
              <div className="input-group">
                <label>Service Charge (%)</label>
                <input className="input tabular" type="number" value={form['settings.serviceCharge']} onChange={e => setForm({ ...form, 'settings.serviceCharge': e.target.value })} />
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                All online payments (UPI, Card, NetBanking, Wallets) are processed securely through <strong>Razorpay</strong>.
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'features' && (
        <div className="glass-card settings-card-pad">
          <h3 className="section-title" style={{ marginBottom: 20 }}>Operational Features</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[
              { key: 'settings.autoAcceptOrders', label: 'Auto Accept Orders', desc: 'Automatically confirm incoming QR menu orders.' },
              { key: 'settings.enableDineIn', label: 'Dine-In Ordering', desc: 'Allow guests to place orders for tables.' },
              { key: 'settings.enableTakeaway', label: 'Takeaway Orders', desc: 'Enable counter pickup ordering.' },
              { key: 'settings.enableDelivery', label: 'Delivery Orders', desc: 'Accept direct delivery orders.' },
              { key: 'settings.enableLoyalty', label: 'Loyalty Program', desc: 'Reward customers with points on every bill.' },
            ].map(toggle => (
              <div key={toggle.key} style={{ padding: '14px 18px', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{toggle.label}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{toggle.desc}</div>
                  </div>
                  <button
                    type="button"
                    className={`toggle-switch ${form[toggle.key] ? 'on' : ''}`}
                    onClick={() => setForm({ ...form, [toggle.key]: !form[toggle.key] })}
                    aria-label={toggle.label}
                  />
                </div>

                {toggle.key === 'settings.enableLoyalty' && form['settings.enableLoyalty'] && (
                  <div style={{ borderTop: '1px dashed var(--border-default)', paddingTop: 16, marginTop: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                      <div>
                        <div style={{ fontSize: '0.86rem', fontWeight: 600 }}>Reward Percentage</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Guests earn {form['settings.loyaltyRewardPercent'] || 10}% of bill value as points.</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <input type="number" className="input tabular" style={{ width: 80, textAlign: 'center' }} value={form['settings.loyaltyRewardPercent']} onChange={e => setForm({ ...form, 'settings.loyaltyRewardPercent': e.target.value })} min="1" max="100" />
                        <span style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>%</span>
                      </div>
                    </div>
                    <div className="grid-4" style={{ gap: 12 }}>
                      <div className="input-group"><label>Bronze Max (₹)</label><input type="number" className="input tabular" value={form['settings.loyaltyTiers.bronzeMax']} onChange={e => setForm({ ...form, 'settings.loyaltyTiers.bronzeMax': e.target.value })} /></div>
                      <div className="input-group"><label>Silver Max (₹)</label><input type="number" className="input tabular" value={form['settings.loyaltyTiers.silverMax']} onChange={e => setForm({ ...form, 'settings.loyaltyTiers.silverMax': e.target.value })} /></div>
                      <div className="input-group"><label>Gold Max (₹)</label><input type="number" className="input tabular" value={form['settings.loyaltyTiers.goldMax']} onChange={e => setForm({ ...form, 'settings.loyaltyTiers.goldMax': e.target.value })} /></div>
                      <div className="input-group"><label>Platinum Tier</label><input type="text" className="input tabular" disabled value={`Above ₹${form['settings.loyaltyTiers.goldMax'] || 15000}`} /></div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'security' && <SecurityTab />}

      {activeTab === 'branches' && !activeBranch?.hqId && (
        currentPlan === 'enterprise' ? (
          <BranchesTab hqId={restaurant._id} currentBranches={branches.filter(b => !b.isHQ)} />
        ) : (
          <div className="glass-card">
            <div className="empty-state" style={{ padding: '56px 24px' }}>
              <div className="empty-state-icon"><Building2 size={24} /></div>
              <div className="empty-state-title">Multi-Branch Management</div>
              <div className="empty-state-text">Manage multiple outlets and branch managers from one dashboard. Available on the Enterprise plan.</div>
              <button className="btn btn-primary" onClick={() => setActiveTab('billing')}>Upgrade Subscription</button>
            </div>
          </div>
        )
      )}
    </div>
  );
}

function SecurityTab() {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (form.newPassword.length < 6) return toast.error('New password must be at least 6 characters.');
    if (form.newPassword !== form.confirmPassword) return toast.error('New passwords do not match.');
    setSaving(true);
    const res = await api.changePassword({
      currentPassword: form.currentPassword,
      newPassword: form.newPassword,
    });
    setSaving(false);
    if (res.success) {
      toast.success('Password updated successfully!');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    }
  };

  return (
    <div className="glass-card settings-card-pad">
      <h3 className="section-title" style={{ marginBottom: 6 }}>Account Security</h3>
      <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 20 }}>
        Update your password regularly to protect outlet billing and staff settings.
      </p>
      <form onSubmit={handleChangePassword} style={{ maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 15 }}>
        <div className="input-group">
          <label htmlFor="sec-current">Current Password</label>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input
              id="sec-current"
              className="input"
              type={show ? 'text' : 'password'}
              value={form.currentPassword}
              onChange={e => setForm({ ...form, currentPassword: e.target.value })}
              style={{ paddingRight: 40 }}
              required
            />
            <button type="button" className="auth-eye-btn" onClick={() => setShow(prev => !prev)} aria-label="Toggle password visibility">
              {show ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>
        <div className="input-group">
          <label htmlFor="sec-new">New Password</label>
          <input
            id="sec-new"
            className="input"
            type={show ? 'text' : 'password'}
            placeholder="Minimum 6 characters"
            value={form.newPassword}
            onChange={e => setForm({ ...form, newPassword: e.target.value })}
            minLength={6}
            required
          />
        </div>
        <div className="input-group">
          <label htmlFor="sec-confirm">Confirm New Password</label>
          <input
            id="sec-confirm"
            className="input"
            type={show ? 'text' : 'password'}
            placeholder="Re-enter new password"
            value={form.confirmPassword}
            onChange={e => setForm({ ...form, confirmPassword: e.target.value })}
            minLength={6}
            required
          />
        </div>
        <div style={{ paddingTop: 4 }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <span className="resto-loader-sm" /> : <><ShieldCheck size={15} /> Update Password</>}
          </button>
        </div>
      </form>
    </div>
  );
}

function BranchesTab({ hqId, currentBranches }) {
  const [form, setForm] = useState({ name: '', slug: '', managerEmail: '', managerPassword: '', managerName: '' });
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    if (!form.name || !form.slug || !form.managerEmail || !form.managerPassword) return toast.error('Please fill in all fields');
    setLoading(true);
    const res = await api.createBranch(hqId, form);
    setLoading(false);
    if (res.success) { toast.success('Branch created!'); setTimeout(() => window.location.reload(), 1200); }
    else toast.error(res.message);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="glass-card settings-card-pad">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          <h3 className="section-title">Your Outlets</h3>
          <span className="badge badge-accent tabular">{currentBranches.length} Branch{currentBranches.length !== 1 ? 'es' : ''}</span>
        </div>
        {currentBranches.length === 0 ? (
          <div className="empty-state" style={{ padding: 32 }}>
            <div className="empty-state-title">No branches added yet</div>
            <div className="empty-state-text">Use the form below to launch your next outlet.</div>
          </div>
        ) : (
          <div className="grid-3" style={{ gap: 14 }}>
            {currentBranches.map(b => (
              <div key={b._id} style={{ padding: 16, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <HiOutlineLocationMarker className="text-accent" size={18} />
                  <h4 style={{ fontWeight: 700, fontSize: '0.96rem' }}>{b.name}</h4>
                </div>
                <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>/{b.slug}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass-card settings-card-pad">
        <h3 className="section-title" style={{ marginBottom: 18 }}>Add New Branch</h3>
        <div className="grid-2" style={{ gap: 14, marginBottom: 18 }}>
          <div className="input-group"><label>Branch Name *</label><input className="input" placeholder="Downtown Outlet" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
          <div className="input-group"><label>Branch Slug *</label><input className="input mono" placeholder="myresto-downtown" value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} /></div>
          <div style={{ gridColumn: '1 / -1', marginTop: 6 }}>
            <h4 style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: 2 }}>Branch Manager Credentials</h4>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Creates a dedicated manager login scoped to this outlet.</p>
          </div>
          <div className="input-group"><label>Manager Name</label><input className="input" placeholder="John Doe" value={form.managerName} onChange={e => setForm({ ...form, managerName: e.target.value })} /></div>
          <div className="input-group"><label>Manager Email *</label><input className="input" type="email" placeholder="manager@branch.com" value={form.managerEmail} onChange={e => setForm({ ...form, managerEmail: e.target.value })} /></div>
          <div className="input-group"><label>Manager Password *</label><input className="input" type="password" placeholder="Min 6 chars" value={form.managerPassword} onChange={e => setForm({ ...form, managerPassword: e.target.value })} /></div>
        </div>
        <button className="btn btn-primary" onClick={handleCreate} disabled={loading}>
          <HiOutlinePlus size={16} /> {loading ? 'Creating...' : 'Create Branch'}
        </button>
      </div>
    </div>
  );
}
