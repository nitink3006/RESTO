import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api';
import toast, { Toaster } from 'react-hot-toast';
import { useSocket } from '../context/SocketContext';

export default function CustomerMenu() {
  const { slug } = useParams();
  const [restaurant, setRestaurant] = useState(null);
  const [menu, setMenu] = useState([]);
  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState({ name: '', phone: '', tableNumber: '' });
  const [tables, setTables] = useState([]);
  const [view, setView] = useState('welcome');
  const [activeCategory, setActiveCategory] = useState(null);
  const [vegOnly, setVegOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [placedOrder, setPlacedOrder] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [showCart, setShowCart] = useState(false);

  useEffect(() => { 
    loadRestaurant(); 
    // Handle table selection from URL (QR scan)
    const params = new URLSearchParams(window.location.search);
    const tableNum = params.get('tableNumber');
    const tid = params.get('tableId');
    if (tableNum) setCustomer(prev => ({ ...prev, tableNumber: tableNum }));
    if (tid) setTableIdFromQR(tid);
  }, [slug]);

  const [tableIdFromQR, setTableIdFromQR] = useState(null);
  const [scannedTable, setScannedTable] = useState(null);

  const { socket } = useSocket();

  useEffect(() => {
    if (!restaurant?._id || !socket) return;
    
    // Explicitly join the restaurant room since CustomerMenu is public and AuthContext doesn't know the restaurant yet
    socket.emit('joinRestaurant', restaurant._id);

    const handleTableUpdate = () => {
      api.getAvailableTables(restaurant._id).then(res => { if (res.success) setTables(res.data); });
    };
    
    const handleMenuUpdate = () => {
      api.getFullMenu(restaurant._id).then(res => { if (res.success) setMenu(res.data); });
    };

    const handleRestaurantUpdate = () => {
      api.getRestaurantBySlug(slug).then(res => { if (res.success) setRestaurant(res.data); });
    };

    const handleOrderUpdate = (data) => {
      if (placedOrder && data?.orderId === placedOrder._id) refreshOrder(placedOrder._id);
    };
    
    socket.on('tableUpdate', handleTableUpdate);
    socket.on('menuUpdate', handleMenuUpdate);
    socket.on('restaurantUpdate', handleRestaurantUpdate);
    socket.on('orderUpdate', handleOrderUpdate);
    
    return () => {
      socket.off('tableUpdate', handleTableUpdate);
      socket.off('menuUpdate', handleMenuUpdate);
      socket.off('restaurantUpdate', handleRestaurantUpdate);
      socket.off('orderUpdate', handleOrderUpdate);
    };
  }, [restaurant, placedOrder, socket]);

  const loadRestaurant = async () => {
    try {
      const res = await api.getRestaurantBySlug(slug);
      if (res.success) {
        setRestaurant(res.data);
        const [menuRes, tableRes] = await Promise.all([api.getFullMenu(res.data._id), api.getAvailableTables(res.data._id)]);
        if (menuRes.success) { setMenu(menuRes.data); if (menuRes.data.length > 0) setActiveCategory(menuRes.data[0]._id); }
        if (tableRes.success) {
          setTables(tableRes.data);
          // If tableId was in URL (from QR scan), find details and tableNumber
          const params = new URLSearchParams(window.location.search);
          const tid = params.get('tableId');
          if (tid) {
            const tPublicRes = await api.getPublicTable(tid);
            if (tPublicRes.success) {
              setScannedTable(tPublicRes.data);
              setCustomer(prev => ({ ...prev, tableNumber: tPublicRes.data.tableNumber }));
              setTableIdFromQR(tid);
            }
          }
        }
      }
    } catch (e) { toast.error('Restaurant not found'); }
    setLoading(false);
  };

  const refreshOrder = async (orderId) => {
    const res = await api.getOrder(orderId);
    if (res.success) setPlacedOrder(res.data);
  };

  const addToCart = (item) => {
    const ex = cart.find(c => c.menuItemId === item._id);
    if (ex) setCart(cart.map(c => c.menuItemId === item._id ? { ...c, quantity: c.quantity + 1 } : c));
    else setCart([...cart, { menuItemId: item._id, name: item.name, price: item.discountPrice > 0 ? item.discountPrice : item.price, quantity: 1, isVeg: item.isVeg }]);
    toast.success(`${item.name} added!`, { duration: 1200, style: { background: '#1a1a2e', color: '#fff', border: '1px solid rgba(255,255,255,0.1)' } });
  };

  const updateQty = (id, d) => setCart(cart.map(c => c.menuItemId === id ? (c.quantity + d > 0 ? { ...c, quantity: c.quantity + d } : null) : c).filter(Boolean));
  const cartTotal = cart.reduce((s, c) => s + c.price * c.quantity, 0);
  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);
  const taxRate = restaurant?.settings?.taxRate || 5;

  const handlePlaceOrder = async () => {
    if (!customer.name || !customer.phone) { toast.error('Enter name and phone'); return; }
    setPlacing(true);
    
    let res;
    if (placedOrder && ['completed', 'cancelled'].indexOf(placedOrder.status) === -1) {
      // Check if order is still active
      res = await api.addItemsToOrder(placedOrder._id, { items: cart });
    } else {
      const tbl = tables.find(t => String(t.tableNumber) === String(customer.tableNumber));
      const resolvedTableId = tbl?._id || tableIdFromQR || null;
      res = await api.createOrder({ 
        restaurantId: restaurant._id, 
        tableId: resolvedTableId, 
        items: cart, 
        orderType: 'dine-in', 
        source: 'qr-menu', 
        customerInfo: { name: customer.name, phone: customer.phone } 
      });
    }

    setPlacing(false);
    if (res.success) { 
      setPlacedOrder(res.data); 
      setCart([]); 
      setShowCart(false); 
      setView('tracking'); 
      toast.success(placedOrder ? 'Added to your bill!' : 'Order Placed!');
    }
    else toast.error(res.message || 'Failed');
  };

  const handleSelectPayment = async (method) => {
    if (!placedOrder) return;
    const res = await api.updatePayment(placedOrder._id, { paymentMethod: method });
    if (res.success) {
      setPlacedOrder(res.data);
      toast.success(`Requested payment via ${method.toUpperCase()}`);
    }
  };

  const handleStart = async () => {
    if (!customer.name || !customer.phone) { toast.error('Enter name and phone'); return; }
    if (customer.phone.length < 10) { toast.error('Enter valid phone'); return; }
    if (!customer.tableNumber) { toast.error('Please select a table'); return; }
    
    // Optimistically update table status to occupied
    const tbl = tables.find(t => String(t.tableNumber) === String(customer.tableNumber));
    const occupyId = tbl?._id || tableIdFromQR;
    if (occupyId) {
      await api.occupyTable(occupyId);
    }
    
    setView('menu');
  };

  const S = styles;

  if (loading) return <div style={S.center}><div className="animate-spin" style={{ width: 36, height: 36, border: '3px solid #ddd', borderTop: '3px solid #ff6b35', borderRadius: '50%' }} /></div>;
  if (!restaurant) return <div style={S.center}><div style={{ fontSize: '3rem' }}>😔</div><h2>Restaurant not found</h2></div>;

  // TRACKING VIEW
  if (view === 'tracking' && placedOrder) return (
    <div style={S.page}><Toaster />
      <div style={S.card}>
        <div style={{ fontSize: '3.5rem', textAlign: 'center', marginBottom: 12 }}>
          {placedOrder.status === 'ready' || placedOrder.status === 'served' ? '✅' : placedOrder.status === 'preparing' ? '🔥' : '🎉'}
        </div>
        <h2 style={S.h2}>{placedOrder.status === 'ready' ? 'Your order is ready!' : placedOrder.status === 'served' ? 'Enjoy your meal!' : placedOrder.status === 'preparing' ? 'Being prepared...' : 'Order Confirmed!'}</h2>
        <p style={{ textAlign: 'center', color: '#888', marginBottom: 20 }}>Order #{placedOrder.orderNumber}</p>
        
        {placedOrder.createdBy && (
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 14px', borderRadius: 20, background: 'rgba(255, 107, 53, 0.15)', color: '#ff6b35', fontSize: '0.8rem', fontWeight: 700 }}>
              💁‍♂️ Waiter: {placedOrder.createdBy.name || placedOrder.createdBy}
            </span>
          </div>
        )}

        {/* Status Steps */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24, padding: '0 10px' }}>
          {['confirmed','preparing','ready','served'].map((s, i) => {
            const done = ['confirmed','preparing','ready','served'].indexOf(placedOrder.status) >= i;
            return (<div key={s} style={{ textAlign: 'center', flex: 1 }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: done ? '#ff6b35' : '#eee', color: done ? '#fff' : '#aaa', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 4px', fontWeight: 700, fontSize: '0.8rem' }}>
                {done ? '✓' : i + 1}
              </div>
              <div style={{ fontSize: '0.65rem', color: done ? '#ff6b35' : '#aaa', textTransform: 'capitalize', fontWeight: 600 }}>{s}</div>
            </div>);
          })}
        </div>

        {/* Items */}
        <div style={{ background: '#f8f8fa', borderRadius: 12, padding: 14, marginBottom: 16 }}>
          {placedOrder.items?.map((it, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: i < placedOrder.items.length - 1 ? '1px solid #eee' : 'none' }}>
              <span>{it.isVeg ? '🟢' : '🔴'} {it.name} ×{it.quantity}</span>
              <span style={{ fontWeight: 600 }}>₹{(it.price * it.quantity).toFixed(0)}</span>
            </div>
          ))}
        </div>

        {/* Bill */}
        <div style={{ background: '#f8f8fa', borderRadius: 12, padding: 14, marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#888' }}>Subtotal</span><span>₹{placedOrder.subtotal?.toFixed(0)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#888' }}>GST ({taxRate}%)</span><span>₹{placedOrder.taxAmount?.toFixed(0)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.15rem', borderTop: '1px solid #ddd', paddingTop: 8, marginTop: 4 }}>
            <span>Total</span><span style={{ color: '#ff6b35' }}>₹{placedOrder.total?.toFixed(0)}</span>
          </div>
        </div>
        {/* Payment Options */}
        {placedOrder.paymentStatus !== 'paid' && (
          <div style={{ background: '#f8f8fa', borderRadius: 12, padding: 14, marginBottom: 16 }}>
            <h4 style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>💳 Payment Method</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              {[
                { id: 'cash', label: 'Cash', icon: '💵' },
                { id: 'upi', label: 'UPI', icon: '📱' },
                { id: 'card', label: 'Card', icon: '💳' }
              ].map(m => (
                <button 
                  key={m.id}
                  onClick={() => handleSelectPayment(m.id)}
                  style={{ 
                    padding: '10px 4px', borderRadius: 10, border: `1.5px solid ${placedOrder.paymentMethod === m.id ? '#ff6b35' : '#eee'}`,
                    background: placedOrder.paymentMethod === m.id ? '#fff3e0' : '#fff', color: placedOrder.paymentMethod === m.id ? '#ff6b35' : '#444',
                    fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4
                  }}
                >
                  <span style={{ fontSize: '1.1rem' }}>{m.icon}</span>
                  {m.label}
                </button>
              ))}
            </div>
            <div style={{ marginTop: 12, padding: '10px', background: '#fff', borderRadius: 8, border: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: '#666' }}>Status</span>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#ff6b35' }}>
                {placedOrder.paymentMethod ? `Pay at counter (${placedOrder.paymentMethod.toUpperCase()})` : '⏳ Pay at counter'}
              </span>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8 }}>
          <button style={{ ...S.btn, flex: 1 }} onClick={() => refreshOrder(placedOrder._id)}>🔄 Refresh Status</button>
          <button style={{ ...S.btn, flex: 1, background: '#fff', color: '#ff6b35', border: '2px solid #ff6b35' }} onClick={() => { setPlacedOrder(null); setView('menu'); }}>🍕 Order More</button>
        </div>
      </div>
    </div>
  );

  // WELCOME VIEW
  if (view === 'welcome') return (
    <div style={S.page}><Toaster />
      <div style={{ ...S.card, textAlign: 'center' }}>
        <div style={{ width: 64, height: 64, borderRadius: 16, background: 'linear-gradient(135deg, #ff6b35, #ff8c5a)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem', fontWeight: 800, color: '#fff', margin: '0 auto 16px' }}>{restaurant.name?.charAt(0)}</div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#1a1a2e', marginBottom: 4 }}>{restaurant.name}</h1>
        <p style={{ color: '#888', fontSize: '0.85rem', marginBottom: 24 }}>{restaurant.description || 'Welcome!'}</p>
        <div style={S.fg}><label style={S.label}>Your Name</label><input style={S.input} placeholder="Enter your name" value={customer.name} onChange={e => setCustomer({ ...customer, name: e.target.value })} /></div>
        <div style={S.fg}><label style={S.label}>Phone Number</label><input style={S.input} type="tel" placeholder="10-digit mobile" value={customer.phone} onChange={e => setCustomer({ ...customer, phone: e.target.value })} /></div>
        
        {!new URLSearchParams(window.location.search).get('tableId') && !new URLSearchParams(window.location.search).get('tableNumber') ? (
          <div style={S.fg}>
            <label style={S.label}>Select Your Table</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: 10, marginTop: 10 }}>
              {tables.filter(t => !t.status || t.status === 'available').map(t => (
                <button 
                  key={t._id} 
                  style={{ 
                    padding: '12px 8px', borderRadius: 12, border: `2px solid ${String(customer.tableNumber) === String(t.tableNumber) ? '#ff6b35' : '#e8e8ee'}`,
                    background: String(customer.tableNumber) === String(t.tableNumber) ? '#fff3e0' : '#fff',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, cursor: 'pointer', transition: 'all 0.2s'
                  }}
                  onClick={() => setCustomer({ ...customer, tableNumber: t.tableNumber })}
                >
                  <span style={{ fontSize: '1.2rem', fontWeight: 800, color: String(customer.tableNumber) === String(t.tableNumber) ? '#ff6b35' : '#1a1a2e' }}>{t.tableNumber}</span>
                  <span style={{ fontSize: '0.65rem', color: '#888' }}>{t.capacity} seats</span>
                  {t.assignedWaiter && (
                    <span style={{ fontSize: '0.58rem', color: '#ff6b35', whiteSpace: 'nowrap', marginTop: 2 }}>
                      💁‍♂️ {t.assignedWaiter.name?.split(' ')[0] || t.assignedWaiter}
                    </span>
                  )}
                </button>
              ))}
            </div>
            {tables.filter(t => !t.status || t.status === 'available').length === 0 && (
              <div style={{ textAlign: 'center', padding: 20, color: '#888', fontSize: '0.85rem' }}>No tables available right now</div>
            )}
          </div>
        ) : (
          <div style={{ ...S.fg, background: '#f8f9fa', padding: '12px', borderRadius: '10px', marginBottom: '20px', border: '1px solid #eee' }}>
            <div style={{ fontSize: '0.75rem', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>Assigned Table</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#ff6b35' }}>Table {customer.tableNumber}</div>
          </div>
        )}
        
        <button style={S.btn} onClick={handleStart}>🍽️ View Menu & Order</button>
      </div>
    </div>
  );

  // MENU VIEW
  const filtered = menu.map(c => ({ ...c, items: (c.items || []).filter(it => (!vegOnly || it.isVeg) && (!searchQuery || it.name.toLowerCase().includes(searchQuery.toLowerCase()))) }));

  const currentTable = scannedTable || tables.find(t => String(t.tableNumber) === String(customer.tableNumber)) || tables.find(t => t._id === tableIdFromQR);
  const assignedWaiterName = currentTable?.assignedWaiter?.name || currentTable?.assignedWaiter;

  return (
    <div style={S.page}><Toaster />
      {/* Header */}
      <div style={{ padding: '12px 16px', background: '#fff', borderBottom: '1px solid #eee', position: 'sticky', top: 0, zIndex: 50, display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#ff6b35,#ff8c5a)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem', fontWeight: 800, color: '#fff' }}>{restaurant.name?.charAt(0)}</div>
        <div>
          <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1a1a2e' }}>{restaurant.name}</div>
          <div style={{ fontSize: '0.68rem', color: '#888' }}>
            👋 Hi, {customer.name} • Table {customer.tableNumber} {assignedWaiterName ? `• 💁‍♂️ Waiter: ${assignedWaiterName.split(' ')[0]}` : ''}
          </div>
        </div>
      </div>

      {/* Search */}
      <div style={{ padding: '10px 16px', background: '#fff', borderBottom: '1px solid #eee' }}>
        <input style={{ width: '100%', padding: '10px 14px', border: '1.5px solid #e8e8ee', borderRadius: 10, fontSize: '0.88rem', outline: 'none', background: '#fafafa', color: '#1a1a2e' }} placeholder="🔍 Search dishes..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
        <div style={{ marginTop: 8 }}>
          <button style={{ padding: '5px 14px', borderRadius: 20, border: `1.5px solid ${vegOnly ? '#00c853' : '#e8e8ee'}`, background: vegOnly ? '#e8f5e9' : '#fff', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', color: vegOnly ? '#00c853' : '#666' }} onClick={() => setVegOnly(!vegOnly)}>🟢 Veg Only</button>
        </div>
      </div>

      {/* Category tabs */}
      <div style={{ display: 'flex', gap: 8, padding: '10px 16px', overflowX: 'auto', background: '#fff', borderBottom: '1px solid #eee', position: 'sticky', top: 60, zIndex: 40 }}>
        {menu.map(c => <button key={c._id} style={{ padding: '7px 16px', borderRadius: 20, border: `1.5px solid ${activeCategory === c._id ? '#ff6b35' : '#e8e8ee'}`, background: activeCategory === c._id ? '#ff6b35' : '#fff', color: activeCategory === c._id ? '#fff' : '#666', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => setActiveCategory(c._id)}>{c.name}</button>)}
      </div>

      {/* Items */}
      <div style={{ padding: '0 0 120px' }}>
        {filtered.filter(c => !activeCategory || c._id === activeCategory).map(cat => (
          <div key={cat._id}>
            {cat.items.map(item => {
              const ci = cart.find(c => c.menuItemId === item._id);
              return (
                <div key={item._id} style={{ display: 'flex', gap: 14, padding: '14px 16px', borderBottom: '1px solid #f0f0f4', background: '#fff' }}>
                  {item.image && (
                    <div style={{ width: 80, height: 80, borderRadius: 12, overflow: 'hidden', flexShrink: 0, background: '#f5f5f5' }}>
                      <img src={item.image.startsWith('http') ? item.image : `${import.meta.env.VITE_BACKEND_URL}${item.image}`} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                  )}
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                      <span style={{ width: 15, height: 15, border: `2px solid ${item.isVeg ? '#00c853' : '#ff1744'}`, borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ width: 7, height: 7, borderRadius: '50%', background: item.isVeg ? '#00c853' : '#ff1744' }} />
                      </span>
                      <span style={{ fontSize: '0.92rem', fontWeight: 600, color: '#1a1a2e' }}>{item.name}</span>
                    </div>
                    {item.description && <p style={{ fontSize: '0.76rem', color: '#888', margin: '0 0 4px', lineHeight: 1.3 }}>{item.description}</p>}
                    <span style={{ fontSize: '1rem', fontWeight: 700, color: '#1a1a2e' }}>₹{item.discountPrice > 0 ? item.discountPrice : item.price}</span>
                    {item.discountPrice > 0 && <span style={{ fontSize: '0.78rem', color: '#aaa', textDecoration: 'line-through', marginLeft: 6 }}>₹{item.price}</span>}
                    <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>{item.tags?.map(t => <span key={t} style={{ padding: '1px 7px', borderRadius: 5, background: '#fff3e0', color: '#e65100', fontSize: '0.62rem', fontWeight: 700, textTransform: 'uppercase' }}>{t}</span>)}</div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    {ci ? (
                      <div style={{ display: 'flex', alignItems: 'center', border: '1.5px solid #ff6b35', borderRadius: 8, overflow: 'hidden' }}>
                        <button style={{ width: 30, height: 30, border: 'none', background: '#fff3e0', cursor: 'pointer', fontWeight: 700, color: '#ff6b35', fontSize: '1rem' }} onClick={() => updateQty(item._id, -1)}>−</button>
                        <span style={{ width: 24, textAlign: 'center', fontWeight: 700, color: '#ff6b35', fontSize: '0.88rem' }}>{ci.quantity}</span>
                        <button style={{ width: 30, height: 30, border: 'none', background: '#fff3e0', cursor: 'pointer', fontWeight: 700, color: '#ff6b35', fontSize: '1rem' }} onClick={() => updateQty(item._id, 1)}>+</button>
                      </div>
                    ) : (
                      <button style={{ padding: '7px 22px', border: '1.5px solid #ff6b35', borderRadius: 8, background: '#fff', color: '#ff6b35', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }} onClick={() => addToCart(item)}>ADD</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Cart bar */}
      {cartCount > 0 && (
        <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, padding: '14px 20px', background: 'linear-gradient(135deg,#1a1a2e,#2d2d44)', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', zIndex: 100, borderRadius: '18px 18px 0 0', boxShadow: '0 -4px 20px rgba(0,0,0,0.15)' }} onClick={() => setShowCart(true)}>
          <span style={{ fontWeight: 700 }}>{cartCount} item{cartCount > 1 ? 's' : ''} <span style={{ opacity: 0.7, marginLeft: 6 }}>₹{cartTotal.toFixed(0)}</span></span>
          <span style={{ fontWeight: 700 }}>View Cart →</span>
        </div>
      )}

      {/* Cart drawer */}
      {showCart && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'flex-end' }} onClick={() => setShowCart(false)}>
          <div style={{ width: '100%', maxWidth: 480, margin: '0 auto', maxHeight: '85vh', overflowY: 'auto', background: '#fff', borderRadius: '22px 22px 0 0', padding: '24px 20px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#1a1a2e' }}>Your Order</h2>
              <button style={{ background: 'none', border: 'none', fontSize: '1.4rem', color: '#888', cursor: 'pointer' }} onClick={() => setShowCart(false)}>×</button>
            </div>
            {cart.map(it => (
              <div key={it.menuItemId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f0f0f0' }}>
                <div style={{ flex: 1 }}><span style={{ fontWeight: 600, fontSize: '0.88rem', color: '#1a1a2e' }}>{it.isVeg ? '🟢' : '🔴'} {it.name}</span><div style={{ fontSize: '0.78rem', color: '#888' }}>₹{it.price} each</div></div>
                <div style={{ display: 'flex', alignItems: 'center', border: '1.5px solid #ff6b35', borderRadius: 8, overflow: 'hidden' }}>
                  <button style={{ width: 28, height: 28, border: 'none', background: '#fff3e0', cursor: 'pointer', fontWeight: 700, color: '#ff6b35' }} onClick={() => updateQty(it.menuItemId, -1)}>−</button>
                  <span style={{ width: 22, textAlign: 'center', fontWeight: 700, color: '#ff6b35' }}>{it.quantity}</span>
                  <button style={{ width: 28, height: 28, border: 'none', background: '#fff3e0', cursor: 'pointer', fontWeight: 700, color: '#ff6b35' }} onClick={() => updateQty(it.menuItemId, 1)}>+</button>
                </div>
                <span style={{ fontWeight: 700, minWidth: 55, textAlign: 'right', color: '#1a1a2e' }}>₹{(it.price * it.quantity).toFixed(0)}</span>
              </div>
            ))}
            <div style={{ marginTop: 16, padding: 14, background: '#f8f8fa', borderRadius: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#666' }}>Subtotal</span><span>₹{cartTotal.toFixed(0)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#666' }}>GST ({taxRate}%)</span><span>₹{(cartTotal * taxRate / 100).toFixed(0)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.1rem', borderTop: '1px solid #ddd', paddingTop: 8, marginTop: 4 }}><span>Total</span><span style={{ color: '#ff6b35' }}>₹{(cartTotal * (1 + taxRate / 100)).toFixed(0)}</span></div>
            </div>
            <button style={{ ...S.btn, marginTop: 16, opacity: placing ? 0.7 : 1 }} onClick={handlePlaceOrder} disabled={placing}>
              {placing ? '⏳ Placing...' : `🚀 Place Order • ₹${(cartTotal * (1 + taxRate / 100)).toFixed(0)}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  page: { minHeight: '100vh', background: '#f5f5f8', fontFamily: "'Inter',-apple-system,sans-serif" },
  center: { minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#f5f5f8' },
  card: { maxWidth: 420, margin: '30px auto', padding: '32px 24px', background: '#fff', borderRadius: 20, boxShadow: '0 4px 25px rgba(0,0,0,0.06)' },
  h2: { fontSize: '1.4rem', fontWeight: 800, textAlign: 'center', color: '#1a1a2e', marginBottom: 4 },
  fg: { marginBottom: 14, textAlign: 'left' },
  label: { display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 },
  input: { width: '100%', padding: '12px 14px', border: '1.5px solid #e8e8ee', borderRadius: 10, fontSize: '0.92rem', outline: 'none', background: '#fafafa', color: '#1a1a2e' },
  btn: { width: '100%', padding: '14px', background: 'linear-gradient(135deg,#ff6b35,#ff8c5a)', color: '#fff', border: 'none', borderRadius: 12, fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 15px rgba(255,107,53,0.3)' },
};

