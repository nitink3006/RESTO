import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { generateBillHTML } from '../utils/printUtils';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { useSocket } from '../context/SocketContext';
import { HiOutlinePlus, HiOutlineTrash, HiOutlinePrinter, HiOutlineSave } from 'react-icons/hi';
import SplitBillModal from '../components/SplitBillModal';
import Dropdown from '../components/Dropdown';

export default function ManualInvoice() {
  const { restaurant } = useAuth();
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
  const [paymentMethod, setPaymentMethod] = useState('cash');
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
          toast.success(`Customer ${res.data.name} found! ${res.data.loyaltyPoints ? `(${res.data.loyaltyPoints} points)` : ''}`, { icon: '👋', id: 'cust-found' });
        } else {
          setCustomer(prev => ({ ...prev, name: '', loyaltyPoints: 0, loyaltyTier: '', rfmSegment: '', favoriteItems: [] }));
          setUseLoyaltyPoints(false);
        }
      }).catch(() => {});
    }
  }, [customer.phone, restaurant]);

  useEffect(() => {
    if (restaurant?._id) {
      loadMenu();
    }
  }, [restaurant]);

  useEffect(() => {
    if (socket && restaurant?._id) {
      const handleTableUpdate = () => {
        api.getTables(restaurant._id).then(res => {
          if (res.success) setTables(res.data.filter(t => t.status === 'available'));
        });
      };
      socket.on('tableUpdate', handleTableUpdate);
      return () => {
        socket.off('tableUpdate', handleTableUpdate);
      };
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
      // Filter only available tables
      setTables(tRes.data.filter(t => t.status === 'available'));
    }
    setIsLoadingMenu(false);
  };

  const filteredMenu = menu.map(cat => ({
    ...cat,
    items: cat.items.filter(i => 
      (vegOnly ? i.isVeg : true) && 
      (i.name.toLowerCase().includes(searchQuery.toLowerCase()))
    )
  })).filter(cat => cat.items.length > 0);

  const addItem = (menuItem) => {
    const ex = items.find(i => i.menuItemId === menuItem._id);
    if (ex) setItems(items.map(i => i.menuItemId === menuItem._id ? { ...i, quantity: i.quantity + 1 } : i));
    else setItems([...items, { menuItemId: menuItem._id, name: menuItem.name, price: menuItem.discountPrice > 0 ? menuItem.discountPrice : menuItem.price, quantity: 1, isVeg: menuItem.isVeg }]);
    toast.success(`${menuItem.name} added!`, { duration: 1000 });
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
    const orderData = {
      restaurantId: restaurant._id,
      tableId: selectedTable || null,
      items: items.map(i => ({ ...i, status: 'served' })),
      orderType,
      source: 'pos',
      customerInfo: customer,
      status: 'completed',
      paymentStatus: 'paid',
      paymentMethod,
      redeemPoints: useLoyaltyPoints ? discount : 0,
      subtotal,
      taxAmount,
      discount,
      total
    };
    await finalizeOrder(orderData);
  };

  const finalizeOrder = async (orderData) => {
    const res = await api.createOrder(orderData);
    setLoading(false);
    if (res.success) {
      toast.success('Invoice Generated!');
      try {
        const html = generateBillHTML(res.data, restaurant);
        const billWindow = window.open('', '_blank', 'width=500,height=700');
        if (billWindow) {
          billWindow.document.write(html);
          billWindow.document.close();
        } else { alert('Popup blocked!'); }
      } catch (err) { alert('Print Error: ' + err.message); }
      setItems([]);
      setCustomer({ name: '', phone: '', loyaltyPoints: 0 });
      setUseLoyaltyPoints(false);
    } else {
      toast.error(res.message || 'Failed to generate invoice');
    }
  };

  const handleSplitSave = async (splits) => {
    setShowSplitModal(false);
    setLoading(true);
    const orderData = {
      restaurantId: restaurant._id,
      tableId: selectedTable || null,
      items: items.map(i => ({ ...i, status: 'served' })),
      orderType,
      source: 'pos',
      customerInfo: customer,
      status: 'completed',
      paymentStatus: 'paid',
      paymentMethod: 'split',
      splitPayments: splits,
      redeemPoints: useLoyaltyPoints ? discount : 0,
      subtotal,
      taxAmount,
      discount,
      total
    };
    await finalizeOrder(orderData);
  };

  if (isLoadingMenu) return <div className="flex-center" style={{ height: 'calc(100vh - 100px)' }}><div className="resto-loader"></div></div>;

  return (
    <div className="animate-fadeIn" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="flex-between">
        <div>
          <h1 className="page-title" style={{ fontSize: '1.25rem', marginBottom: 2 }}>Direct Billing</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Quick invoice generation</p>
        </div>
      </div>

      <div className="grid-2" style={{ gridTemplateColumns: '1fr 310px', alignItems: 'start', gap: 16 }}>
        {/* Left: Compact Menu Selection */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Search & Filter */}
          <div className="glass-card" style={{ padding: '10px 14px', display: 'flex', gap: 10, alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <input className="input" placeholder="Search..." style={{ paddingLeft: 32, paddingRight: 8, height: 34, fontSize: '0.85rem', width: '100%' }} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
              <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontSize: '0.9rem', opacity: 0.5 }}>🔍</span>
            </div>
            <button className={`btn ${vegOnly ? 'btn-success' : 'btn-ghost'} btn-sm`} onClick={() => setVegOnly(!vegOnly)} style={{ borderRadius: 8, height: 34, padding: '0 10px', fontSize: '0.75rem' }}>
              {vegOnly ? '🟢 Veg' : '🥬 All'}
            </button>
          </div>

          {/* Categories */}
          <div className="flex gap-1" style={{ overflowX: 'auto', paddingBottom: 2, scrollbarWidth: 'none' }}>
            {menu.map(cat => (
              <button key={cat._id} className={`btn ${activeCategory === cat._id ? 'btn-primary' : 'btn-secondary'} btn-sm`} onClick={() => setActiveCategory(cat._id)} style={{ whiteSpace: 'nowrap', fontSize: '0.75rem', padding: '4px 10px', height: 30 }}>{cat.name}</button>
            ))}
          </div>

          {/* Compact Grid */}
          <div style={{ maxHeight: 'calc(100vh - 220px)', overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))', gap: 12, paddingRight: 4 }}>
            {filteredMenu.filter(c => !activeCategory || c._id === activeCategory).map(cat => (
              cat.items.map(item => (
                <div key={item._id} className="glass-card menu-item-card" onClick={() => addItem(item)}
                  style={{ overflow: 'hidden', border: '1px solid var(--glass-border)', cursor: 'pointer', borderRadius: 10 }}>
                  <div style={{ height: 85, position: 'relative' }}>
                    <img src={item.image ? (item.image.startsWith('http') ? item.image : `${import.meta.env.VITE_BACKEND_URL}${item.image}`) : 'https://placehold.co/400x300?text=Food'} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <div style={{ position: 'absolute', top: 4, right: 4 }}><div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ background: '#fff', padding: 1, borderRadius: 3, width: 10, height: 10 }} /></div>
                  </div>
                  <div style={{ padding: '8px 10px' }}>
                    <div style={{ fontWeight: 600, fontSize: '0.8rem', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.name}</div>
                    <div className="flex-between">
                      <span style={{ fontWeight: 700, color: 'var(--accent)', fontSize: '0.85rem' }}>₹{item.discountPrice > 0 ? item.discountPrice : item.price}</span>
                      <button className="btn btn-primary btn-icon sm" style={{ width: 24, height: 24, borderRadius: 6 }} onClick={(e) => { e.stopPropagation(); addItem(item); }}><HiOutlinePlus style={{ fontSize: '0.8rem' }} /></button>
                    </div>
                  </div>
                </div>
              ))
            ))}
          </div>
        </div>

        {/* Right: Compact Summary Sidebar */}
        <div className="glass-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 100px)', position: 'sticky', top: 85, gap: 14, overflowY: 'auto' }}>
          <div>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 800, marginBottom: 12 }}>Summary</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="input-group"><label style={{ fontSize: '0.65rem', marginBottom: 2 }}>Name</label><input className="input" placeholder="Guest Name" style={{ height: 32, fontSize: '0.8rem' }} value={customer.name} onChange={e => setCustomer({ ...customer, name: e.target.value })} /></div>
              <div className="input-group"><label style={{ fontSize: '0.65rem', marginBottom: 2 }}>Phone</label><input className="input" placeholder="Phone" style={{ height: 32, fontSize: '0.8rem' }} value={customer.phone} onChange={e => setCustomer({ ...customer, phone: e.target.value })} /></div>
              
              {/* Smart CRM Upselling */}
              {customer.name && (
                <div style={{ background: 'var(--bg-tertiary)', borderRadius: 8, padding: '8px 10px', border: '1px solid var(--glass-border)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase', color: customer.loyaltyTier === 'Platinum' ? '#e5e4e2' : customer.loyaltyTier === 'Gold' ? '#ffb300' : customer.loyaltyTier === 'Silver' ? '#c0c0c0' : '#cd7f32' }}>
                      🌟 {customer.loyaltyTier || 'Bronze'} Member
                    </span>
                    <span style={{ fontSize: '0.6rem', padding: '2px 6px', borderRadius: 4, background: 'var(--accent-glow)', color: 'var(--accent)', fontWeight: 700 }}>
                      {customer.rfmSegment === 'champion' ? '🏆 Champion' : customer.rfmSegment === 'at_risk' ? '⚠️ At Risk' : customer.rfmSegment}
                    </span>
                  </div>
                  {customer.favoriteItems && customer.favoriteItems.length > 0 && (
                    <div style={{ marginTop: 4 }}>
                      <div style={{ fontSize: '0.6rem', color: 'var(--text-secondary)', marginBottom: 4 }}>💡 Top Favorites (Suggest these):</div>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {customer.favoriteItems.slice(0, 3).map((fav, idx) => (
                          <span key={idx} style={{ fontSize: '0.65rem', padding: '2px 6px', borderRadius: 10, background: 'var(--bg-secondary)', border: '1px solid var(--glass-border-dark)' }}>{fav.name}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div className="input-group">
                <label style={{ fontSize: '0.65rem', marginBottom: 2 }}>Table Selection</label>
                <button 
                  className="input" 
                  style={{ height: 36, fontSize: '0.8rem', padding: '0 12px', textAlign: 'left', cursor: 'pointer', background: 'var(--bg-tertiary)', border: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', borderRadius: 8 }}
                  onClick={() => setShowTableModal(true)}
                >
                  <span>{selectedTable ? `Table ${tables.find(t => t._id === selectedTable)?.tableNumber}` : 'No Table (Takeaway)'}</span>
                  <span style={{ opacity: 0.5 }}>🪑</span>
                </button>
              </div>
              <div className="input-group">
                <label style={{ fontSize: '0.65rem', marginBottom: 2 }}>Type</label>
                <Dropdown 
                  value={orderType} 
                  onChange={setOrderType} 
                  options={[
                    { label: 'Takeaway', value: 'takeaway' },
                    { label: 'Dine-in', value: 'dine-in' },
                    { label: 'Delivery', value: 'delivery' }
                  ]}
                  style={{ height: 32 }}
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="flex-between" style={{ marginBottom: 8 }}><h4 style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Items ({items.length})</h4>{items.length > 0 && <button onClick={() => setItems([])} style={{ background: 'none', border: 'none', color: 'var(--danger)', fontSize: '0.7rem', cursor: 'pointer' }}>Clear</button>}</div>
            {items.map(i => (
              <div key={i.menuItemId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', margin: '6px 0', background: 'var(--bg-tertiary)', borderRadius: 10, border: '1px solid var(--glass-border-dark)' }}>
                <div style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <div className={`veg-indicator ${i.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 12, height: 12, borderWidth: 1, padding: 0 }} />
                    <div style={{ fontWeight: 700, fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--text-primary)' }}>{i.name}</div>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span>₹{i.price}</span>
                    <span style={{ opacity: 0.5 }}>×</span>
                    <span style={{ fontWeight: 700 }}>{i.quantity}</span>
                    <span style={{ opacity: 0.5 }}>=</span>
                    <span style={{ color: 'var(--accent)', fontWeight: 800 }}>₹{i.price * i.quantity}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-elevated)', borderRadius: 8, border: '1px solid var(--glass-border)', overflow: 'hidden' }}>
                    <button style={{ width: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', background: 'transparent', cursor: 'pointer', borderRight: '1px solid var(--glass-border)' }} onClick={() => updateQty(i.menuItemId, -1)}>−</button>
                    <span style={{ width: 26, textAlign: 'center', fontSize: '0.8rem', fontWeight: 700 }}>{i.quantity}</span>
                    <button style={{ width: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', background: 'transparent', cursor: 'pointer', borderLeft: '1px solid var(--glass-border)' }} onClick={() => updateQty(i.menuItemId, 1)}>+</button>
                  </div>
                  <button className="btn-icon btn-ghost sm text-danger" style={{ width: 28, height: 28, background: 'rgba(239, 68, 68, 0.1)', borderRadius: 8 }} onClick={() => removeItem(i.menuItemId)}>
                    <HiOutlineTrash style={{ fontSize: '1rem' }} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: 10, marginTop: 'auto' }}>
            <div className="flex-between" style={{ marginBottom: 2, fontSize: '0.8rem' }}><span>Subtotal</span><span>₹{subtotal.toFixed(0)}</span></div>
            {customer.loyaltyPoints > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '8px 0', padding: '8px 10px', background: 'var(--warning-bg, #fff3e0)', borderRadius: 8, border: '1px dashed var(--warning, #ffb300)' }}>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--warning, #f57c00)' }}>⭐ Points ({customer.loyaltyPoints})</span>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>Save ₹{Math.min(customer.loyaltyPoints, subtotal)}</span>
                </div>
                <input type="checkbox" style={{ width: 16, height: 16, accentColor: '#ffb300', cursor: 'pointer' }} checked={useLoyaltyPoints} onChange={e => setUseLoyaltyPoints(e.target.checked)} />
              </div>
            )}
            {useLoyaltyPoints && <div className="flex-between" style={{ marginBottom: 6, fontSize: '0.8rem' }}><span style={{ color: 'var(--warning, #f57c00)' }}>Points Redeemed</span><span style={{ color: 'var(--warning, #f57c00)' }}>-₹{discount.toFixed(0)}</span></div>}
            
            <div className="flex-between" style={{ marginBottom: 6, fontSize: '0.8rem' }}><span>CGST ({taxRate / 2}%)</span><span>₹{(taxAmount / 2).toFixed(2)}</span></div>
            <div className="flex-between" style={{ marginBottom: 6, fontSize: '0.8rem' }}><span>SGST ({taxRate / 2}%)</span><span>₹{(taxAmount / 2).toFixed(2)}</span></div>
            <div className="flex-between" style={{ marginBottom: 12, fontSize: '0.8rem' }}><span style={{ color: 'var(--text-secondary)' }}>Est. Prep Time</span><span style={{ color: 'var(--accent)', fontWeight: 600 }}>~{items.length > 0 ? Math.max(...items.map(i => i.preparationTime || 15)) : 0} mins</span></div>
            <div className="flex-between" style={{ fontWeight: 800, fontSize: '1rem', marginBottom: 12 }}><span>Total</span><span style={{ color: 'var(--accent)' }}>₹{total.toFixed(0)}</span></div>
            
            <div className="input-group" style={{ marginBottom: 12 }}>
              <Dropdown 
                value={paymentMethod} 
                onChange={setPaymentMethod} 
                options={[
                  { label: '💵 Cash', value: 'cash' },
                  { label: '📱 UPI', value: 'upi' },
                  { label: '💳 Card', value: 'card' },
                  { label: '🔀 Split Payment (Cash + Card/UPI)', value: 'split' }
                ]}
                style={{ height: 36 }}
              />
            </div>

            <button className="btn btn-primary" style={{ width: '100%', padding: '10px 0', fontSize: '0.85rem', borderRadius: 10 }} onClick={handleGenerate} disabled={loading || items.length === 0}>
              {loading ? 'Wait...' : <><HiOutlinePrinter style={{ fontSize: '0.9rem' }} /> Generate & Pay</>}
            </button>
          </div>
        </div>
      </div>
      {/* Table Selection Modal */}
      {showTableModal && (
        <div className="modal-overlay" onClick={() => setShowTableModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 500 }}>
            <div className="modal-header">
              <h3 className="modal-title">Select Table</h3>
              <button className="btn-icon btn-ghost sm" onClick={() => setShowTableModal(false)}>✕</button>
            </div>
            <div style={{ padding: '0 0 20px' }}>
              <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
                <button className={`btn btn-sm ${!selectedTable ? 'btn-primary' : 'btn-ghost'}`} style={{ flex: 1 }} onClick={() => { setSelectedTable(''); setShowTableModal(false); }}>Takeaway / No Table</button>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: 10 }}>
                {tables.map(t => {
                  const isAvailable = t.status === 'available';
                  return (
                    <button 
                      key={t._id} 
                      disabled={!isAvailable}
                      className="table-card-mini"
                      style={{ 
                        padding: '12px 8px', borderRadius: 10, border: '1px solid var(--glass-border)', background: selectedTable === t._id ? 'var(--accent-gradient)' : (isAvailable ? 'var(--bg-tertiary)' : 'rgba(0,0,0,0.05)'),
                        opacity: isAvailable || selectedTable === t._id ? 1 : 0.4, cursor: isAvailable ? 'pointer' : 'not-allowed', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, transition: 'all 0.2s'
                      }}
                      onClick={() => { setSelectedTable(t._id); setShowTableModal(false); }}
                    >
                      <span style={{ fontSize: '1.1rem', fontWeight: 800, color: selectedTable === t._id ? '#fff' : 'var(--text-main)' }}>{t.tableNumber}</span>
                      <span style={{ fontSize: '0.6rem', opacity: 0.7, color: selectedTable === t._id ? '#fff' : 'inherit' }}>{t.capacity} seats</span>
                      <div style={{ width: 6, height: 6, borderRadius: '50%', background: t.status === 'available' ? '#00e676' : (t.status === 'maintenance' ? '#ff1744' : '#ff6b35') }} />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
      {showSplitModal && (
        <SplitBillModal 
          order={{ total }}
          onClose={() => setShowSplitModal(false)}
          onSave={handleSplitSave}
        />
      )}
    </div>
  );
}

