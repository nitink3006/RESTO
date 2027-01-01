import React, { useState, useEffect } from 'react';
import { useAuth, BACKEND_URL } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { generateBillHTML } from '../utils/printUtils';
import { startRazorpayPayment } from '../utils/paymentUtils';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { useSocket } from '../context/SocketContext';
import { HiOutlinePlus, HiOutlineTrash, HiOutlinePrinter, HiOutlineSearch, HiOutlineX } from 'react-icons/hi';
import { Armchair, Star } from 'lucide-react';
import SplitBillModal from '../components/SplitBillModal';
import Dropdown from '../components/Dropdown';
import PageLoader from '../components/PageLoader';

export default function ManualInvoice() {
  const { activeBranch } = useBranch();
  const { restaurant: authRestaurant } = useAuth();
  const restaurant = activeBranch || authRestaurant;
  const [menu, setMenu] = useState([]);
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState('');
  const [items, setItems] = useState([]);
  const [customer, setCustomer] = useState({ name: '', phone: '', loyaltyPoints: 0 });
  const [useLoyaltyPoints, setUseLoyaltyPoints] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isLoadingMenu, setIsLoadingMenu] = useState(true);
  const [showTableModal, setShowTableModal] = useState(false);
  const [activeCategory, setActiveCategory] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [orderType, setOrderType] = useState('takeaway');
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('online');
  const { socket } = useSocket();

  useEffect(() => {
    if (customer.phone.length === 10 && restaurant?._id) {
      api.getCustomerByPhone(restaurant._id, customer.phone).then(res => {
        if (res.success && res.data) {
          setCustomer(prev => ({
            ...prev,
            name: res.data.name,
            loyaltyPoints: res.data.loyaltyPoints || 0,
            loyaltyTier: res.data.loyaltyTier || 'Bronze',
            rfmSegment: res.data.rfmSegment || 'new',
            favoriteItems: res.data.preferences?.favoriteItems || []
          }));
          toast.success(`Customer ${res.data.name} found!`, { id: 'cust-found' });
        } else {
          setCustomer(prev => ({ ...prev, name: '', loyaltyPoints: 0, loyaltyTier: '', rfmSegment: '', favoriteItems: [] }));
          setUseLoyaltyPoints(false);
        }
      }).catch(() => {});
    }
  }, [customer.phone, restaurant]);

  useEffect(() => {
    if (restaurant?._id) loadMenu();
  }, [restaurant]);

  useEffect(() => {
    if (socket && restaurant?._id) {
      const handleTableUpdate = () => {
        api.getTables(restaurant._id).then(res => {
          if (res.success) setTables(res.data.filter(t => t.status === 'available'));
        });
      };
      socket.on('tableUpdate', handleTableUpdate);
      return () => { socket.off('tableUpdate', handleTableUpdate); };
    }
  }, [socket, restaurant]);

  const loadMenu = async () => {
    setIsLoadingMenu(true);
    const [mRes, tRes] = await Promise.all([
      api.getFullMenu(restaurant._id),
      api.getTables(restaurant._id)
    ]);
    if (mRes.success) {
      setMenu(mRes.data);
      if (mRes.data.length > 0) setActiveCategory(mRes.data[0]._id);
    }
    if (tRes.success) {
      setTables(tRes.data.filter(t => t.status === 'available'));
    }
    setIsLoadingMenu(false);
  };

  const filteredMenu = menu.map(cat => ({
    ...cat,
    items: cat.items.filter(i =>
      (vegOnly ? i.isVeg : true) &&
      i.name.toLowerCase().includes(searchQuery.toLowerCase())
    )
  })).filter(cat => cat.items.length > 0);

  const addItem = (menuItem) => {
    const ex = items.find(i => i.menuItemId === menuItem._id);
    if (ex) setItems(items.map(i => i.menuItemId === menuItem._id ? { ...i, quantity: i.quantity + 1 } : i));
    else setItems([...items, { menuItemId: menuItem._id, name: menuItem.name, price: menuItem.discountPrice > 0 ? menuItem.discountPrice : menuItem.price, quantity: 1, isVeg: menuItem.isVeg }]);
    toast.success(`${menuItem.name} added`, { duration: 900 });
  };

  const updateQty = (id, q) => {
    setItems(items.map(i => i.menuItemId === id ? { ...i, quantity: i.quantity + q } : i).filter(i => i.quantity > 0));
  };
  const removeItem = (id) => setItems(items.filter(i => i.menuItemId !== id));

  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const taxRate = restaurant?.settings?.taxRate || 5;
  const taxAmount = subtotal * (taxRate / 100);
  const discount = useLoyaltyPoints ? Math.min(customer.loyaltyPoints || 0, subtotal) : 0;
  const total = Math.max(0, subtotal + taxAmount - discount);

  const handleGenerate = async () => {
    if (paymentMethod === 'split') {
      setShowSplitModal(true);
      return;
    }
    setLoading(true);
    const cleanPhone = String(customer.phone || '').replace(/\D/g, '').slice(-10);
    const customerInfo = (customer.name || cleanPhone.length === 10)
      ? {
          ...(customer.name ? { name: customer.name } : {}),
          ...(cleanPhone.length === 10 ? { phone: cleanPhone } : {})
        }
      : undefined;
    if (customer.phone && cleanPhone.length !== 10) {
      setLoading(false);
      toast.error('Please enter a valid 10-digit customer phone number.');
      return;
    }
    const isOnline = paymentMethod === 'online';
    await finalizeOrder({
      restaurantId: restaurant._id,
      tableId: selectedTable || null,
      items: items.map(i => ({ ...i, status: 'served' })),
      orderType, source: 'pos',
      ...(customerInfo ? { customerInfo } : {}),
      status: isOnline ? 'pending' : 'completed',
      paymentStatus: isOnline ? 'unpaid' : 'paid',
      paymentMethod: isOnline ? 'online' : paymentMethod,
      ...(useLoyaltyPoints && discount > 0 ? { redeemPoints: Math.round(discount) } : {}),
      subtotal, taxAmount, discount, total
    }, isOnline);
  };

  const printInvoice = (orderDoc) => {
    try {
      const html = generateBillHTML(orderDoc, restaurant);
      const billWindow = window.open('', '_blank', 'width=500,height=700');
      if (billWindow) {
        billWindow.document.write(html);
        billWindow.document.close();
      } else { toast.error('Popup blocked! Allow popups to print the invoice.'); }
    } catch (err) { toast.error('Print error: ' + err.message); }
  };

  const finalizeOrder = async (orderData, launchRazorpay = false) => {
    const res = await api.createOrder(orderData);
    setLoading(false);
    if (!res.success) {
      toast.error(res.message || 'Failed to generate invoice');
      return;
    }

    if (launchRazorpay) {
      await startRazorpayPayment({
        order: res.data,
        restaurant,
        prefill: { name: customer.name || '', contact: customer.phone || '' },
        onSuccess: (verifiedOrder) => {
          toast.success('Payment verified & invoice generated!');
          printInvoice(verifiedOrder);
          setItems([]);
          setCustomer({ name: '', phone: '', loyaltyPoints: 0 });
          setUseLoyaltyPoints(false);
        },
      });
      return;
    }

    toast.success('Invoice Generated!');
    printInvoice(res.data);
    setItems([]);
    setCustomer({ name: '', phone: '', loyaltyPoints: 0 });
    setUseLoyaltyPoints(false);
  };

  const handleSplitSave = async (splits) => {
    const cleanPhone = String(customer.phone || '').replace(/\D/g, '').slice(-10);
    if (customer.phone && cleanPhone.length !== 10) {
      toast.error('Please enter a valid 10-digit customer phone number.');
      return;
    }
    setShowSplitModal(false);
    setLoading(true);
    const customerInfo = (customer.name || cleanPhone.length === 10)
      ? {
          ...(customer.name ? { name: customer.name } : {}),
          ...(cleanPhone.length === 10 ? { phone: cleanPhone } : {})
        }
      : undefined;
    await finalizeOrder({
      restaurantId: restaurant._id,
      tableId: selectedTable || null,
      items: items.map(i => ({ ...i, status: 'served' })),
      orderType, source: 'pos',
      ...(customerInfo ? { customerInfo } : {}),
      status: 'completed', paymentStatus: 'paid', paymentMethod: 'split',
      splitPayments: splits,
      ...(useLoyaltyPoints && discount > 0 ? { redeemPoints: Math.round(discount) } : {}),
      subtotal, taxAmount, discount, total
    });
  };

  if (isLoadingMenu) return <PageLoader sublabel="Loading POS catalog..." />;

  return (
    <div className="animate-fadeIn">
      <div className="page-header" style={{ marginBottom: 18 }}>
        <div>
          <h1 className="page-title">Direct Billing (POS)</h1>
          <p className="page-subtitle">Fast counter checkout & instant GST invoice generation.</p>
        </div>
      </div>

      <div className="pos-layout">
        {/* Left: Product Catalog */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          <div className="glass-card" style={{ padding: 12, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="search-wrap" style={{ flex: '1 1 180px' }}>
              <span className="search-icon"><HiOutlineSearch size={16} /></span>
              <input
                className="input"
                placeholder="Search dishes by name..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
            <button
              className={`btn ${vegOnly ? 'btn-success' : 'btn-secondary'}`}
              onClick={() => setVegOnly(!vegOnly)}
            >
              {vegOnly ? 'Veg Only' : 'All Items'}
            </button>
          </div>

          <div style={{ maxWidth: '100%', overflowX: 'auto', paddingBottom: 2 }}>
            <div className="tabs">
              {menu.map(cat => (
                <button
                  key={cat._id}
                  className={`tab-btn ${activeCategory === cat._id ? 'active' : ''}`}
                  onClick={() => setActiveCategory(cat._id)}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className="pos-catalog-scroll auto-grid-pos">
            {filteredMenu.filter(c => !activeCategory || c._id === activeCategory).map(cat => (
              cat.items.map(item => (
                <div
                  key={item._id}
                  className="glass-card menu-item-card clickable"
                  onClick={() => addItem(item)}
                  style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
                >
                  <div style={{ height: 96, position: 'relative', background: 'var(--bg-tertiary)' }}>
                    <img
                      src={item.image ? (item.image.startsWith('http') ? item.image : `${BACKEND_URL}${item.image}`) : 'https://placehold.co/400x300?text=Dish'}
                      alt={item.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <div style={{ position: 'absolute', top: 6, right: 6 }}>
                      <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 13, height: 13 }} />
                    </div>
                  </div>
                  <div style={{ padding: '10px 11px', display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                    <div className="truncate" style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                      {item.name}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                      <span className="tabular" style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                        ₹{item.discountPrice > 0 ? item.discountPrice : item.price}
                      </span>
                      <button
                        className="btn btn-primary btn-icon sm"
                        style={{ width: 26, height: 26 }}
                        onClick={(e) => { e.stopPropagation(); addItem(item); }}
                      >
                        <HiOutlinePlus size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ))}
          </div>
        </div>

        {/* Right: Invoice Panel */}
        <div id="pos-bill-panel" className="glass-card pos-bill-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 12 }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>Current Bill</h3>
            <span className="badge badge-neutral tabular">{items.reduce((s, i) => s + i.quantity, 0)} items</span>
          </div>

          {/* Guest & Order Details */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="grid-2" style={{ gap: 8 }}>
              <div className="input-group">
                <label>Phone</label>
                <input className="input tabular" placeholder="10-digit" style={{ minHeight: 34 }} value={customer.phone} onChange={e => setCustomer({ ...customer, phone: e.target.value })} />
              </div>
              <div className="input-group">
                <label>Guest Name</label>
                <input className="input" placeholder="Walk-in" style={{ minHeight: 34 }} value={customer.name} onChange={e => setCustomer({ ...customer, name: e.target.value })} />
              </div>
            </div>

            {customer.name && (
              <div style={{ background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)', padding: '9px 11px', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="badge badge-warning">{customer.loyaltyTier || 'Bronze'}</span>
                  <span className="badge badge-accent" style={{ textTransform: 'capitalize' }}>{customer.rfmSegment?.replace('_', ' ')}</span>
                </div>
                {customer.favoriteItems?.length > 0 && (
                  <div style={{ marginTop: 6 }}>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: 4 }}>Suggest favorites:</div>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {customer.favoriteItems.slice(0, 3).map((fav, idx) => (
                        <span key={idx} className="badge badge-neutral" style={{ fontSize: '0.66rem' }}>{fav.name}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="grid-2" style={{ gap: 8 }}>
              <div className="input-group">
                <label>Table</label>
                <button
                  type="button"
                  className="input"
                  style={{ minHeight: 34, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '0.82rem' }}
                  onClick={() => setShowTableModal(true)}
                >
                  <span className="truncate">{selectedTable ? `T-${tables.find(t => t._id === selectedTable)?.tableNumber}` : 'No Table'}</span>
                  <Armchair size={14} color="var(--text-muted)" />
                </button>
              </div>
              <div className="input-group">
                <label>Order Type</label>
                <Dropdown
                  value={orderType}
                  onChange={setOrderType}
                  options={[
                    { label: 'Takeaway', value: 'takeaway' },
                    { label: 'Dine-in', value: 'dine-in' },
                    { label: 'Delivery', value: 'delivery' }
                  ]}
                  style={{ height: 34 }}
                />
              </div>
            </div>
          </div>

          {/* Cart Items */}
          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Items</span>
              {items.length > 0 && (
                <button onClick={() => setItems([])} style={{ background: 'none', border: 'none', color: 'var(--danger)', fontSize: '0.74rem', fontWeight: 600, cursor: 'pointer' }}>
                  Clear all
                </button>
              )}
            </div>
            {items.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '22px 10px', color: 'var(--text-muted)', fontSize: '0.82rem', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)' }}>
                Click any dish to add it to the bill
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {items.map(i => (
                  <div key={i.menuItemId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 10px', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', gap: 8 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                        <div className={`veg-indicator ${i.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 11, height: 11 }} />
                        <span className="truncate" style={{ fontWeight: 600, fontSize: '0.82rem' }}>{i.name}</span>
                      </div>
                      <div className="tabular" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        ₹{i.price} × {i.quantity} = <strong style={{ color: 'var(--text-primary)' }}>₹{i.price * i.quantity}</strong>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-xs)', border: '1px solid var(--border-default)' }}>
                        <button style={{ width: 24, height: 24, border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-primary)' }} onClick={() => updateQty(i.menuItemId, -1)}>−</button>
                        <span className="tabular" style={{ minWidth: 20, textAlign: 'center', fontSize: '0.78rem', fontWeight: 700 }}>{i.quantity}</span>
                        <button style={{ width: 24, height: 24, border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-primary)' }} onClick={() => updateQty(i.menuItemId, 1)}>+</button>
                      </div>
                      <button className="btn-icon sm text-danger" style={{ width: 26, height: 26 }} onClick={() => removeItem(i.menuItemId)}>
                        <HiOutlineTrash size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Totals */}
          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12, marginTop: 'auto', fontSize: '0.82rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: 'var(--text-secondary)' }}>Subtotal</span><span className="tabular">₹{subtotal.toFixed(0)}</span></div>
            {customer.loyaltyPoints > 0 && (
              <label style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                margin: '8px 0', padding: '8px 10px', background: 'var(--warning-bg)',
                borderRadius: 'var(--radius-xs)', border: '1px solid var(--warning-border)', cursor: 'pointer'
              }}>
                <div>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--warning)', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Star size={12} /> Redeem {customer.loyaltyPoints} pts
                  </div>
                  <div className="tabular" style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Save ₹{Math.min(customer.loyaltyPoints, subtotal)}</div>
                </div>
                <input type="checkbox" style={{ width: 16, height: 16, accentColor: 'var(--warning)' }} checked={useLoyaltyPoints} onChange={e => setUseLoyaltyPoints(e.target.checked)} />
              </label>
            )}
            {useLoyaltyPoints && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, color: 'var(--warning)' }}><span>Points Redeemed</span><span className="tabular">-₹{discount.toFixed(0)}</span></div>}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: 'var(--text-secondary)' }}>CGST ({taxRate / 2}%)</span><span className="tabular">₹{(taxAmount / 2).toFixed(2)}</span></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span style={{ color: 'var(--text-secondary)' }}>SGST ({taxRate / 2}%)</span><span className="tabular">₹{(taxAmount / 2).toFixed(2)}</span></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.12rem', paddingTop: 10, borderTop: '1px solid var(--border-default)', marginBottom: 12 }}>
              <span>Total</span>
              <span className="tabular" style={{ color: 'var(--accent)' }}>₹{total.toFixed(2)}</span>
            </div>

            <div className="input-group" style={{ marginBottom: 10 }}>
              <Dropdown
                value={paymentMethod}
                onChange={setPaymentMethod}
                options={[
                  { label: 'Pay Online', value: 'online' },
                  { label: 'Cash', value: 'cash' },
                  { label: 'Split Payment', value: 'split' }
                ]}
              />
            </div>

            <button className="btn btn-primary btn-lg" style={{ width: '100%' }} onClick={handleGenerate} disabled={loading || items.length === 0}>
              {loading ? <span className="resto-loader-sm" /> : <><HiOutlinePrinter size={17} /> {paymentMethod === 'online' ? 'Pay' : 'Generate & Pay'}</>}
            </button>
          </div>
        </div>
      </div>

      {items.length > 0 && (
        <button
          type="button"
          className="pos-mobile-bill-bar"
          onClick={() => document.getElementById('pos-bill-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          style={{
            position: 'fixed',
            bottom: 'calc(14px + var(--safe-bottom))',
            left: 14,
            right: 14,
            zIndex: 45,
            background: '#0c231a',
            color: '#f4f7f4',
            border: '1px solid rgba(200, 155, 60, 0.35)',
            borderRadius: 12,
            padding: '12px 16px',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 12px 28px rgba(12, 35, 26, 0.32)',
            fontWeight: 700,
            fontSize: '0.88rem',
            cursor: 'pointer'
          }}
        >
          <span className="tabular">{items.reduce((s, i) => s + i.quantity, 0)} items · ₹{total.toFixed(0)}</span>
          <span style={{ color: '#ecc976' }}>View Bill ↓</span>
        </button>
      )}

      {showTableModal && (
        <div className="modal-overlay" onClick={() => setShowTableModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <h3 className="modal-title">Select Available Table</h3>
              <button className="btn-icon sm" onClick={() => setShowTableModal(false)}><HiOutlineX size={18} /></button>
            </div>
            <button
              className={`btn btn-sm ${!selectedTable ? 'btn-primary' : 'btn-secondary'}`}
              style={{ width: '100%', marginBottom: 16 }}
              onClick={() => { setSelectedTable(''); setShowTableModal(false); }}
            >
              Takeaway / No Table
            </button>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))', gap: 10 }}>
              {tables.map(t => {
                const selected = selectedTable === t._id;
                return (
                  <button
                    key={t._id}
                    onClick={() => { setSelectedTable(t._id); setShowTableModal(false); }}
                    style={{
                      padding: '12px 8px', borderRadius: 'var(--radius-sm)',
                      border: `1.5px solid ${selected ? 'var(--accent)' : 'var(--border-subtle)'}`,
                      background: selected ? 'var(--accent-glow)' : 'var(--bg-tertiary)',
                      color: selected ? 'var(--accent)' : 'var(--text-primary)',
                      cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3
                    }}
                  >
                    <span className="tabular" style={{ fontSize: '1.05rem', fontWeight: 800 }}>T-{t.tableNumber}</span>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{t.capacity} seats</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {showSplitModal && (
        <SplitBillModal order={{ total }} onClose={() => setShowSplitModal(false)} onSave={handleSplitSave} />
      )}
    </div>
  );
}
