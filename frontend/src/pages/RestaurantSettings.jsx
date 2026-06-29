import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import { HiOutlineQrcode, HiOutlineDownload, HiOutlineRefresh, HiOutlineOfficeBuilding, HiOutlineLocationMarker, HiOutlinePlus } from 'react-icons/hi';
import Dropdown from '../components/Dropdown';
import { useSocket } from '../context/SocketContext';

export default function RestaurantSettings() {
  const { user, restaurant, setRestaurant, fetchUser } = useAuth();
  const { activeBranch, branches } = useBranch();
  const [form, setForm] = useState(null);
  const [qrUrl, setQrUrl] = useState('');
  const [menuUrl, setMenuUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('general');

  const { socket } = useSocket();

  useEffect(() => {
    if (socket) {
      const handleUpdate = () => {
        if (fetchUser) fetchUser();
      };
      socket.on('restaurantUpdate', handleUpdate);
      return () => {
        socket.off('restaurantUpdate', handleUpdate);
      };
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
        'settings.themeColor': activeBranch.settings?.themeColor || '#ff6b35',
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
    }
    else toast.error(res.message);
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
        toast.success('Logo uploaded successfully!', { id: loadingToast });
      } else {
        toast.error(res.message || 'Upload failed', { id: loadingToast });
      }
    } catch (err) {
      toast.error('Upload failed: ' + err.message, { id: loadingToast });
    }
  };

  const handleRegenQR = async () => {
    const res = await api.regenerateQR(activeBranch._id);
    if (res.success) { setQrUrl(res.data.qrCodeUrl); setMenuUrl(res.data.menuUrl); toast.success('QR regenerated!'); }
  };

  if (!form) return null;

  const tabs = [
    { id: 'general', label: '🏪 General' },
    { id: 'qr', label: '📱 QR Code' },
    { id: 'billing', label: '💰 Billing' },
    { id: 'features', label: '⚙️ Features' },
  ];

  const currentPlan = activeBranch?.subscription?.plan || 'basic';
  if (!activeBranch?.hqId) {
    tabs.push({ id: 'branches', label: '🏢 Branches' });
  }

  return (
    <div className="animate-fadeIn">
      <div className="flex-between" style={{ marginBottom: 32 }}>
        <div>
          <h1 className="page-title">Restaurant Settings</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Manage your restaurant configuration</p>
        </div>
        <button className="btn btn-primary" onClick={handleSave} disabled={loading}>
          {loading ? 'Saving...' : '💾 Save Changes'}
        </button>
      </div>

      <div className="flex gap-1" style={{ marginBottom: 24 }}>
        {tabs.map(t => (
          <button key={t.id} className={`btn ${activeTab === t.id ? 'btn-primary' : 'btn-ghost'} btn-sm`}
            onClick={() => setActiveTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'general' && (
        <div className="glass-card" style={{ padding: 32 }}>
          <h3 style={{ marginBottom: 24, fontWeight: 700 }}>General Information</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div className="input-group"><label>Restaurant Name</label><input className="input" value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></div>
            <div className="input-group"><label>Custom URL Slug (e.g. my-restaurant)</label><input className="input" value={form.slug} onChange={e => setForm({...form, slug: e.target.value})} placeholder="my-restaurant-name" /></div>
            <div className="input-group"><label>Phone</label><input className="input" value={form['contact.phone']} onChange={e => setForm({...form, 'contact.phone': e.target.value})} /></div>
            
            <div className="input-group" style={{ gridColumn: 'span 2', marginTop: 24, borderTop: '1px solid var(--glass-border-dark)', paddingTop: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                <h4 style={{ fontWeight: 800, margin: 0 }}>🎨 Premium Whitelabeling</h4>
                {currentPlan !== 'enterprise' && <span className="badge badge-warning" style={{ fontSize: '0.7rem' }}>ENTERPRISE ONLY</span>}
              </div>
              
              {currentPlan === 'enterprise' ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 20 }}>
                  <div className="input-group">
                    <label>Restaurant Logo (Displayed in QR Code center, Sidebar, and Tabs)</label>
                    <div style={{ display: 'flex', gap: 16, alignItems: 'center', background: 'var(--bg-tertiary)', padding: 16, borderRadius: 12 }}>
                      {form.logo ? (
                        <img src={form.logo.startsWith('http') ? form.logo : `${import.meta.env.VITE_BACKEND_URL}${form.logo}`} alt="Logo preview" style={{ width: 60, height: 60, borderRadius: 8, objectFit: 'contain', background: '#fff', padding: 4, border: '1px solid var(--glass-border)' }} />
                      ) : (
                        <div style={{ width: 60, height: 60, borderRadius: 8, background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed var(--text-muted)' }}>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No Logo</span>
                        </div>
                      )}
                      <div style={{ flex: 1 }}>
                        <input type="file" accept="image/*" onChange={handleLogoUpload} style={{ display: 'none' }} id="logo-upload" />
                        <label htmlFor="logo-upload" className="btn btn-secondary btn-sm" style={{ display: 'inline-block', cursor: 'pointer', marginBottom: 8 }}>
                          📸 Upload Logo Image
                        </label>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>* Recommended dimensions: <b>200x200px (Square)</b>. Transparent PNG works best.</p>
                      </div>
                    </div>
                  </div>

                  <div className="input-group">
                    <label>Brand Theme Color</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <input type="color" value={form['settings.themeColor']} onChange={e => setForm({...form, 'settings.themeColor': e.target.value})} style={{ width: 50, height: 50, border: 'none', borderRadius: 8, cursor: 'pointer', padding: 0, background: 'transparent' }} />
                      <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 16 }}>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0, flex: 1 }}>This color will be applied across the admin portal and customer menu to match your brand identity.</p>
                        <button 
                          className="btn btn-secondary btn-sm" 
                          onClick={() => setForm({...form, 'settings.themeColor': '#ff6b35'})}
                          style={{ whiteSpace: 'nowrap' }}
                        >
                          🔄 Reset
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="input-group">
                    <label>Typography (App Font)</label>
                    <Dropdown 
                      value={form['settings.fontFamily']} 
                      onChange={val => setForm({...form, 'settings.fontFamily': val})}
                      options={[
                        { label: 'Modern (Inter)', value: 'Inter, sans-serif' },
                        { label: 'Classic & Elegant (Playfair Display)', value: "'Playfair Display', serif" },
                        { label: 'Playful (Outfit)', value: "'Outfit', sans-serif" },
                        { label: 'Clean & Minimal (Roboto)', value: "'Roboto', sans-serif" }
                      ]}
                    />
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 8 }}>Select the primary font family for your customer menu and admin portal.</p>
                  </div>
                </div>
              ) : (
                <div style={{ background: 'var(--bg-tertiary)', padding: 30, borderRadius: 12, textAlign: 'center', border: '1px solid var(--glass-border-dark)', position: 'relative', overflow: 'hidden' }}>
                  <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>👑</div>
                  <h4 style={{ fontWeight: 800, marginBottom: 8 }}>Unlock Custom Branding</h4>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: 400, margin: '0 auto 20px' }}>
                    Upload your own logo, change the app theme color, and dynamically rebrand the entire portal and customer menu.
                  </p>
                  <button className="btn btn-primary" onClick={() => setActiveTab('billing')} style={{ background: 'var(--accent-gradient)' }}>
                    Upgrade to Enterprise
                  </button>
                </div>
              )}
            </div>

            <div className="input-group" style={{ gridColumn: 'span 2', marginTop: 24, borderTop: '1px solid var(--glass-border-dark)', paddingTop: 24 }}><label>Description</label><textarea className="input textarea" value={form.description} onChange={e => setForm({...form, description: e.target.value})} /></div>
            <div className="input-group"><label>Street Address</label><input className="input" value={form['address.street']} onChange={e => setForm({...form, 'address.street': e.target.value})} /></div>
            <div className="input-group"><label>City</label><input className="input" value={form['address.city']} onChange={e => setForm({...form, 'address.city': e.target.value})} /></div>
            <div className="input-group"><label>State</label><input className="input" value={form['address.state']} onChange={e => setForm({...form, 'address.state': e.target.value})} /></div>
            <div className="input-group"><label>Pincode</label><input className="input" value={form['address.pincode']} onChange={e => setForm({...form, 'address.pincode': e.target.value})} /></div>
            <div className="input-group"><label>GST Number</label><input className="input" value={form.gstNumber} onChange={e => setForm({...form, gstNumber: e.target.value})} /></div>
            <div className="input-group"><label>FSSAI Number</label><input className="input" value={form.fssaiNumber} onChange={e => setForm({...form, fssaiNumber: e.target.value})} /></div>
          </div>
        </div>
      )}

      {activeTab === 'qr' && (
        <div className="glass-card" style={{ padding: 32 }}>
          <h3 style={{ marginBottom: 24, fontWeight: 700 }}>📱 QR Code & Digital Menu</h3>
          <div style={{ display: 'flex', gap: 40, flexWrap: 'wrap' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ padding: 20, background: '#fff', borderRadius: 16, display: 'inline-block', marginBottom: 16, boxShadow: '0 8px 32px rgba(0,0,0,0.1)' }}>
                <QRCodeSVG
                  id="restaurant-qr-code"
                  value={menuUrl}
                  size={220}
                  bgColor={"#ffffff"}
                  fgColor={"#1a1a2e"}
                  level={"H"}
                  includeMargin={true}
                  imageSettings={{
                    src: activeBranch?.logo 
                      ? (activeBranch.logo.startsWith('http') ? activeBranch.logo : `${import.meta.env.VITE_BACKEND_URL}${activeBranch.logo}`)
                      : "https://cdn-icons-png.flaticon.com/512/1046/1046784.png",
                    height: 50,
                    width: 50,
                    excavate: true,
                  }}
                />
              </div>
              <div className="flex gap-1" style={{ justifyContent: 'center' }}>
                <button className="btn btn-primary btn-sm" onClick={() => {
                  const svg = document.getElementById('restaurant-qr-code');
                  if (!svg) return;
                  const svgData = new XMLSerializer().serializeToString(svg);
                  const canvas = document.createElement("canvas");
                  const ctx = canvas.getContext("2d");
                  const img = new Image();
                  img.onload = () => {
                    canvas.width = img.width;
                    canvas.height = img.height;
                    ctx.drawImage(img, 0, 0);
                    const pngFile = canvas.toDataURL("image/png");
                    const downloadLink = document.createElement("a");
                    downloadLink.download = `QR_${activeBranch?.slug || 'menu'}.png`;
                    downloadLink.href = pngFile;
                    downloadLink.click();
                  };
                  img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgData)));
                }}><HiOutlineDownload /> Download HD QR</button>
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 250 }}>
              <h4 style={{ marginBottom: 16, fontWeight: 600 }}>Menu Link</h4>
              <div style={{ padding: 14, background: 'var(--bg-tertiary)', borderRadius: 12, wordBreak: 'break-all', fontSize: '0.85rem', color: 'var(--accent)', marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span>{menuUrl}</span>
                <button className="btn btn-ghost btn-sm" style={{ whiteSpace: 'nowrap' }} onClick={() => { navigator.clipboard.writeText(menuUrl); toast.success('Link copied!'); }}>📋 Copy</button>
              </div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                <a href={menuUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm" style={{ flex: 1, textAlign: 'center', textDecoration: 'none' }}>
                  👁️ Preview Customer Menu
                </a>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                🪑 Print this QR code and place it on each table<br/>
                📱 Customers scan → Enter name, phone, table → Browse menu → Order<br/>
                🔔 Orders appear instantly on Kitchen Display and Orders page<br/>
                💡 One universal QR code works for all tables
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'billing' && (
        <div className="glass-card" style={{ padding: 32 }}>
          <h3 style={{ marginBottom: 24, fontWeight: 700 }}>💰 Billing & Tax Settings</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, maxWidth: 500 }}>
            <div className="input-group" style={{ gridColumn: 'span 2' }}>
              <label>Total GST % (CGST + SGST)</label>
              <input className="input" type="number" value={form['settings.taxRate']} onChange={e => setForm({...form, 'settings.taxRate': e.target.value})} />
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 8 }}>
                * The system will automatically split this total tax equally into <b>CGST @ {(Number(form['settings.taxRate']) || 0) / 2}%</b> and <b>SGST @ {(Number(form['settings.taxRate']) || 0) / 2}%</b> on the printed invoices.
              </p>
            </div>
            <div className="input-group"><label>Service Charge (%)</label><input className="input" type="number" value={form['settings.serviceCharge']} onChange={e => setForm({...form, 'settings.serviceCharge': e.target.value})} /></div>
          </div>
        </div>
      )}

      {activeTab === 'features' && (
        <div className="glass-card" style={{ padding: 32 }}>
          <h3 style={{ marginBottom: 24, fontWeight: 700 }}>⚙️ Feature Toggles</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {[
              { key: 'settings.autoAcceptOrders', label: 'Auto Accept Orders', desc: 'Automatically confirm new orders' },
              { key: 'settings.enableDineIn', label: 'Dine-In Ordering', desc: 'Accept dine-in orders' },
              { key: 'settings.enableTakeaway', label: 'Takeaway Orders', desc: 'Accept takeaway orders' },
              { key: 'settings.enableDelivery', label: 'Delivery Orders', desc: 'Accept delivery orders' },
              { key: 'settings.enableLoyalty', label: 'Loyalty Program', desc: 'Enable customer loyalty points' },
            ].map(toggle => (
              <div key={toggle.key} style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '14px 20px', background: 'var(--bg-tertiary)', borderRadius: 12 }}>
                <div className="flex-between">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{toggle.label}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{toggle.desc}</div>
                  </div>
                  <button
                    style={{
                      width: 50, height: 28, borderRadius: 14, border: 'none', cursor: 'pointer',
                      background: form[toggle.key] ? 'var(--accent)' : 'var(--bg-elevated)',
                      position: 'relative', transition: 'var(--transition-base)'
                    }}
                    onClick={() => setForm({...form, [toggle.key]: !form[toggle.key]})}>
                    <div style={{
                      width: 22, height: 22, borderRadius: '50%', background: '#fff',
                      position: 'absolute', top: 3,
                      left: form[toggle.key] ? 25 : 3,
                      transition: 'var(--transition-base)',
                      boxShadow: '0 1px 4px rgba(0,0,0,0.3)'
                    }} />
                  </button>
                </div>
                {toggle.key === 'settings.enableLoyalty' && form['settings.enableLoyalty'] && (
                  <div style={{ borderTop: '1px dashed var(--glass-border)', paddingTop: 16, marginTop: 16, display: 'flex', flexDirection: 'column', gap: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>Reward Percentage</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4 }}>Customers earn {form['settings.loyaltyRewardPercent'] || 10}% of their order total as points.</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input 
                          type="number" 
                          className="input" 
                          style={{ width: 80, height: 36, textAlign: 'center', padding: 0 }} 
                          value={form['settings.loyaltyRewardPercent']} 
                          onChange={(e) => setForm({...form, 'settings.loyaltyRewardPercent': e.target.value})} 
                          min="1" max="100" 
                        />
                        <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-secondary)' }}>%</span>
                      </div>
                    </div>

                    <div style={{ borderTop: '1px dashed var(--glass-border)', paddingTop: 16 }}>
                      <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>Loyalty Tiers Configuration</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4, marginBottom: 12 }}>Set the MAXIMUM total spent required for a customer to remain in each tier. Above Gold Max, they become Platinum.</div>
                      
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
                        <div className="input-group">
                          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: '#cd7f32' }}></span> Bronze Tier Max (₹)</label>
                          <input type="number" className="input" value={form['settings.loyaltyTiers.bronzeMax'] || 3000} onChange={(e) => setForm({...form, 'settings.loyaltyTiers.bronzeMax': e.target.value})} />
                        </div>
                        <div className="input-group">
                          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: '#C0C0C0' }}></span> Silver Tier Max (₹)</label>
                          <input type="number" className="input" value={form['settings.loyaltyTiers.silverMax'] || 8000} onChange={(e) => setForm({...form, 'settings.loyaltyTiers.silverMax': e.target.value})} />
                        </div>
                        <div className="input-group">
                          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: '#FFD700' }}></span> Gold Tier Max (₹)</label>
                          <input type="number" className="input" value={form['settings.loyaltyTiers.goldMax'] || 15000} onChange={(e) => setForm({...form, 'settings.loyaltyTiers.goldMax': e.target.value})} />
                        </div>
                        <div className="input-group">
                          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: '#E5E4E2' }}></span> Platinum Tier</label>
                          <input type="text" className="input" style={{ background: 'var(--bg-elevated)', cursor: 'not-allowed', color: 'var(--text-muted)' }} value={`Above ₹${form['settings.loyaltyTiers.goldMax'] || 15000}`} disabled />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'branches' && !activeBranch?.hqId && (
        currentPlan === 'enterprise' ? (
          <BranchesTab hqId={restaurant._id} currentBranches={branches.filter(b => !b.isHQ)} />
        ) : (
          <div className="glass-card" style={{ padding: '60px 40px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ fontSize: '4rem', marginBottom: 20 }}>🏢</div>
            <h2 style={{ fontSize: '1.8rem', fontWeight: 800, marginBottom: 12 }}>Multi-Branch Management</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem', maxWidth: 500, marginBottom: 32, lineHeight: 1.6 }}>
              Expand your restaurant empire! Add and manage multiple outlets from a single dashboard. This feature requires the <strong>Enterprise Plan</strong>.
            </p>
            <button className="btn btn-primary btn-lg" style={{ background: 'var(--accent-gradient)' }} onClick={() => setActiveTab('billing')}>
              Upgrade Subscription
            </button>
          </div>
        )
      )}
    </div>
  );
}

function BranchesTab({ hqId, currentBranches }) {
  const [form, setForm] = useState({ name: '', slug: '', managerEmail: '', managerPassword: '', managerName: '' });
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    if (!form.name || !form.slug || !form.managerEmail || !form.managerPassword) {
      return toast.error('Please fill in all fields');
    }
    setLoading(true);
    const res = await api.createBranch(hqId, form);
    setLoading(false);
    if (res.success) {
      toast.success('Branch created successfully!');
      setTimeout(() => window.location.reload(), 1500); // Reload to fetch new branch access
    } else {
      toast.error(res.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div className="glass-card" style={{ padding: 32 }}>
        <div className="flex-between" style={{ marginBottom: 24 }}>
          <h3 style={{ fontWeight: 700 }}>Your Branches</h3>
          <span className="badge badge-accent">{currentBranches.length} Branches</span>
        </div>
        
        {currentBranches.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🏢</div>
            <div className="empty-state-title">No branches yet</div>
            <div className="empty-state-text">Expand your restaurant empire! Multi-branch requires Pro or Enterprise subscription.</div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
            {currentBranches.map(b => (
              <div key={b._id} style={{ padding: 20, background: 'var(--bg-tertiary)', borderRadius: 12, border: '1px solid var(--glass-border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <HiOutlineLocationMarker className="text-accent" size={20} />
                  <h4 style={{ fontWeight: 700, fontSize: '1.1rem' }}>{b.name}</h4>
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>/{b.slug}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass-card" style={{ padding: 32 }}>
        <h3 style={{ marginBottom: 24, fontWeight: 700 }}>Add New Branch</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
          <div className="input-group"><label>Branch Name *</label><input className="input" placeholder="Downtown Outlet" value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></div>
          <div className="input-group"><label>Branch URL Slug *</label><input className="input" placeholder="myresto-downtown" value={form.slug} onChange={e => setForm({...form, slug: e.target.value})} /></div>
          
          <div className="input-group" style={{ gridColumn: 'span 2', marginTop: 16 }}>
            <h4 style={{ fontWeight: 600, marginBottom: 8 }}>Branch Manager Credentials</h4>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 12 }}>A new user account will be created for the Branch Manager. They can log in to manage this specific branch.</p>
          </div>
          <div className="input-group"><label>Manager Name</label><input className="input" placeholder="John Doe" value={form.managerName} onChange={e => setForm({...form, managerName: e.target.value})} /></div>
          <div className="input-group"><label>Manager Email *</label><input className="input" type="email" placeholder="manager@branch.com" value={form.managerEmail} onChange={e => setForm({...form, managerEmail: e.target.value})} /></div>
          <div className="input-group"><label>Manager Password *</label><input className="input" type="password" placeholder="Min 6 chars" value={form.managerPassword} onChange={e => setForm({...form, managerPassword: e.target.value})} /></div>
        </div>
        <button className="btn btn-primary" onClick={handleCreate} disabled={loading}>
          <HiOutlinePlus /> {loading ? 'Creating...' : 'Create Branch'}
        </button>
      </div>
    </div>
  );
}

