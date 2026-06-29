import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api';
import toast, { Toaster } from 'react-hot-toast';
import { useSocket } from '../context/SocketContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Leaf, Flame, Star, Utensils, X, Check, User, Info, ArrowLeft, ArrowRight, Search, Plus, Minus, Heart, CircleDot, ChevronDown, Download } from 'lucide-react';
import { generateBillHTML } from '../utils/printUtils';

export default function CustomerMenu() {
  const { slug } = useParams();
  const [restaurant, setRestaurant] = useState(null);
  const [menu, setMenu] = useState([]);
  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState({ name: '', phone: '', tableNumber: '', dob: '', anniversary: '', marketingOptIn: true });
  const [tables, setTables] = useState([]);
  const [view, setView] = useState('welcome');
  const [activeCategory, setActiveCategory] = useState(null);
  const [vegOnly, setVegOnly] = useState(false);
  const [nonVegOnly, setNonVegOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [placedOrder, setPlacedOrder] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [combos, setCombos] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [mealOfDay, setMealOfDay] = useState([]);
  const [showRecommendations, setShowRecommendations] = useState(null);
  const [customizationItem, setCustomizationItem] = useState(null);
  const [selectedCustomizations, setSelectedCustomizations] = useState({});
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [useLoyaltyPoints, setUseLoyaltyPoints] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 0, comment: '', itemRatings: {} });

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
  const [publicBranches, setPublicBranches] = useState([]);

  const { socket } = useSocket();

  useEffect(() => {
    if (!restaurant?._id || !socket) return;
    
    // Explicitly join the restaurant room since CustomerMenu is public and AuthContext doesn't know the restaurant yet
    socket.emit('joinRestaurant', restaurant._id);

    const handleTableUpdate = (updatedTable) => {
      api.getAvailableTables(restaurant._id).then(res => { if (res.success) setTables(res.data); });
      // If the currently placed order belongs to this table, refresh to get new waiter assignment
      if (placedOrder && placedOrder.tableId && 
         (placedOrder.tableId._id === updatedTable?._id || placedOrder.tableId === updatedTable?._id)) {
        refreshOrder(placedOrder._id);
      }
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

  // Fallback Polling (in case sockets drop on mobile browsers)
  useEffect(() => {
    if (placedOrder && ['pending', 'confirmed', 'preparing', 'ready'].includes(placedOrder.status)) {
      const interval = setInterval(() => refreshOrder(placedOrder._id), 10000);
      return () => clearInterval(interval);
    }
  }, [placedOrder]);

  useEffect(() => {
    if (restaurant?._id && customer.phone && customer.phone.length === 10) {
      api.getCustomerByPhone(restaurant._id, customer.phone).then(res => {
        if (res.success && res.data) {
          setCustomer(prev => ({ 
            ...prev, 
            name: res.data.name, 
            loyaltyPoints: res.data.loyaltyPoints,
            loyaltyTier: res.data.loyaltyTier || 'Bronze',
            totalSpent: res.data.totalSpent || 0,
            dob: res.data.dob ? res.data.dob.split('T')[0] : '',
            anniversary: res.data.anniversary ? res.data.anniversary.split('T')[0] : ''
          }));
          toast.success(`Welcome back, ${res.data.name}! You are a ${res.data.loyaltyTier || 'Bronze'} Member.`, { icon: '⭐', duration: 5000 });
        }
      }).catch(() => {});
    }
  }, [customer.phone, restaurant]);

  const loadRestaurant = async () => {
    try {
      const res = await api.getRestaurantBySlug(slug);
      if (res.success) {
        setRestaurant(res.data);
        const [menuRes, tableRes, branchRes] = await Promise.all([
          api.getFullMenu(res.data._id), 
          api.getAvailableTables(res.data._id),
          api.getPublicBranches(res.data._id)
        ]);
        if (branchRes.success) setPublicBranches(branchRes.data);
        if (menuRes.success) {
          setMenu(menuRes.data);
          if (menuRes.data.length > 0) setActiveCategory(menuRes.data[0]._id);
          if (menuRes.combos) setCombos(menuRes.combos);
          if (menuRes.coupons) setCoupons(menuRes.coupons);
          if (menuRes.mealOfDay) setMealOfDay(menuRes.mealOfDay);
        }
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
      
      if (res.data?.settings?.themeColor) {
        document.documentElement.style.setProperty('--accent', res.data.settings.themeColor);
        document.documentElement.style.setProperty('--accent-glow', `${res.data.settings.themeColor}20`);
        document.documentElement.style.setProperty('--accent-gradient', `linear-gradient(135deg, ${res.data.settings.themeColor}, ${res.data.settings.themeColor}cc)`);
      }

      if (res.data?.settings?.fontFamily) {
        document.documentElement.style.setProperty('--font-body', res.data.settings.fontFamily);
        document.documentElement.style.setProperty('--font-heading', res.data.settings.fontFamily);
      }

      // Dynamic Title & Favicon (Whitelabeling)
      if (res.data?.name) {
        document.title = `${res.data.name} | Menu`;
      }
      if (res.data?.logo) {
        let link = document.querySelector("link[rel~='icon']");
        if (!link) {
          link = document.createElement('link');
          link.rel = 'icon';
          document.head.appendChild(link);
        }
        link.href = res.data.logo.startsWith('http') ? res.data.logo : `${import.meta.env.VITE_BACKEND_URL}${res.data.logo}`;
      }
    } catch (e) { toast.error('Restaurant not found'); }
    setLoading(false);
  };

  const refreshOrder = async (orderId) => {
    const res = await api.getOrder(orderId);
    if (res.success) setPlacedOrder(res.data);
  };

  const handleAddToCartClick = (e, item) => {
    if (item.customizations && item.customizations.length > 0) {
      setCustomizationItem(item);
      setSelectedCustomizations({});
      return;
    }
    addToCart(item, 0, [], e);
  };

  const addToCart = (item, customPrice = 0, customizations = [], e = null) => {
    if (window.navigator && window.navigator.vibrate) {
      window.navigator.vibrate(50); // Haptic feedback
    }

    const finalPrice = item.discountPrice > 0 ? item.discountPrice : item.price;
    const itemPriceWithCustoms = finalPrice + customPrice;
    
    // Check if exactly same item with same customizations exists
    const customString = JSON.stringify(customizations);
    const ex = cart.find(c => c.menuItemId === item._id && JSON.stringify(c.customizations || []) === customString);
    
    if (ex) setCart(cart.map(c => c.menuItemId === item._id && JSON.stringify(c.customizations || []) === customString ? { ...c, quantity: c.quantity + 1 } : c));
    else setCart([...cart, { menuItemId: item._id, name: item.name, price: itemPriceWithCustoms, basePrice: finalPrice, quantity: 1, isVeg: item.isVeg, customizations, preparationTime: item.preparationTime || 15 }]);
    
    toast.success(`${item.name} added!`, { duration: 1200, style: { background: '#1a1a2e', color: '#fff', border: '1px solid rgba(255,255,255,0.1)' } });

    // Fly-to-cart animation
    if (e && e.currentTarget) {
      const btn = e.currentTarget;
      const rect = btn.getBoundingClientRect();
      const flyingDot = document.createElement('div');
      flyingDot.style.position = 'fixed';
      flyingDot.style.left = `${rect.left + rect.width / 2 - 12}px`;
      flyingDot.style.top = `${rect.top + rect.height / 2 - 12}px`;
      flyingDot.style.width = '24px';
      flyingDot.style.height = '24px';
      flyingDot.style.background = 'var(--accent)';
      flyingDot.style.borderRadius = '50%';
      flyingDot.style.zIndex = '99999';
      flyingDot.style.boxShadow = '0 4px 12px rgba(255,107,53,0.5)';
      flyingDot.style.transition = 'all 0.6s cubic-bezier(0.25, 1, 0.5, 1)';
      document.body.appendChild(flyingDot);

      setTimeout(() => {
        const cartBtn = document.getElementById('floating-cart-btn');
        if (cartBtn) {
          const cartRect = cartBtn.getBoundingClientRect();
          flyingDot.style.left = `${cartRect.left + cartRect.width / 2 - 12}px`;
          flyingDot.style.top = `${cartRect.top + cartRect.height / 2 - 12}px`;
          flyingDot.style.transform = 'scale(0.1)';
          flyingDot.style.opacity = '0.5';
        } else {
          flyingDot.style.top = '100vh'; // Fallback
          flyingDot.style.opacity = '0';
        }
      }, 10);

      setTimeout(() => {
        if(document.body.contains(flyingDot)) document.body.removeChild(flyingDot);
      }, 600);
    }
    
    if (item.pairsWith && item.pairsWith.length > 0) {
      setShowRecommendations(item.pairsWith);
      setTimeout(() => setShowRecommendations(null), 5000);
    }
    setCustomizationItem(null);
  };

  const addComboToCart = (combo) => {
    combo.items?.forEach(ci => {
      const mi = ci.menuItemId;
      if (!mi) return;
      const price = combo.comboPrice / combo.items.length; // split combo price evenly
      const ex = cart.find(c => c.menuItemId === mi._id);
      if (ex) setCart(prev => prev.map(c => c.menuItemId === mi._id ? { ...c, quantity: c.quantity + (ci.quantity || 1) } : c));
      else setCart(prev => [...prev, { menuItemId: mi._id, name: mi.name, price: Math.round(price), quantity: ci.quantity || 1, isVeg: mi.isVeg, isCombo: combo.name, preparationTime: mi.preparationTime || 15 }]);
    });
    toast.success(`${combo.name} combo added!`, { duration: 1500, style: { background: '#1a1a2e', color: '#fff' } });
  };

  const updateQty = (itemIndexOrId, d) => {
    if (typeof itemIndexOrId === 'number') {
      setCart(cart.map((c, i) => i === itemIndexOrId ? (c.quantity + d > 0 ? { ...c, quantity: c.quantity + d } : null) : c).filter(Boolean));
    } else {
      setCart(cart.map(c => c.menuItemId === itemIndexOrId ? (c.quantity + d > 0 ? { ...c, quantity: c.quantity + d } : null) : c).filter(Boolean));
    }
  };

  const toggleCustomization = (groupName, option, maxSelect, isRadio) => {
    setSelectedCustomizations(prev => {
      const current = prev[groupName] || [];
      if (isRadio || maxSelect === 1) return { ...prev, [groupName]: [option] };
      const exists = current.find(o => o.label === option.label);
      if (exists) return { ...prev, [groupName]: current.filter(o => o.label !== option.label) };
      if (current.length >= maxSelect) return prev;
      return { ...prev, [groupName]: [...current, option] };
    });
  };

  const cartTotal = cart.reduce((s, c) => s + c.price * c.quantity, 0);
  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);
  const taxRate = restaurant?.settings?.taxRate || 5;

  const handleApplyPromo = async () => {
    if (!promoCodeInput) return;
    const res = await api.validateCoupon(restaurant._id, promoCodeInput, cartTotal);
    if (res.success) {
      setAppliedPromo(res.data);
      toast.success('Promo applied!', { id: 'promo-toast' });
    } else {
      toast.error(res.message, { id: 'promo-toast' });
      setAppliedPromo(null);
    }
  };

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
        customerInfo: { name: customer.name, phone: customer.phone, dob: customer.dob, anniversary: customer.anniversary, marketingOptIn: customer.marketingOptIn },
        couponCode: appliedPromo ? appliedPromo.code : null,
        redeemPoints: useLoyaltyPoints ? Math.min(customer.loyaltyPoints, cartTotal) : 0
      });
    }

    setPlacing(false);
    if (res.success) { 
      setPlacedOrder(res.data); 
      setCart([]); 
      setAppliedPromo(null);
      setUseLoyaltyPoints(false);
      setPromoCodeInput('');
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
      await api.occupyTable(occupyId, { name: customer.name, phone: customer.phone });
    }
    
    setView('menu');
  };

  const handleSubmitReview = async () => {
    if (reviewForm.rating === 0) { toast.error('Please select a rating'); return; }
    
    const formattedItemRatings = Object.entries(reviewForm.itemRatings).map(([menuItemId, rating]) => ({ menuItemId, rating }));
    
    const res = await api.submitReview(placedOrder._id, {
      rating: reviewForm.rating,
      comment: reviewForm.comment,
      itemRatings: formattedItemRatings
    });
    
    if (res.success) {
      toast.success('Thank you for your feedback! ❤️');
      refreshOrder(placedOrder._id);
    } else {
      toast.error(res.message || 'Failed to submit review');
    }
  };

  const S = styles;

  if (loading) return <div style={S.center}><div className="resto-loader"></div></div>;
  if (!restaurant) return <div style={S.center}><div style={{ fontSize: '3rem' }}>😔</div><h2>Restaurant not found</h2></div>;

  // TRACKING VIEW
  if (view === 'tracking' && placedOrder) return (
    <div style={S.page}><Toaster />
      <div style={S.card}>
        <div style={{ fontSize: '2.5rem', textAlign: 'center', marginBottom: 8 }}>
          {placedOrder.status === 'ready' || placedOrder.status === 'served' ? '✅' : placedOrder.status === 'preparing' ? <Flame size={36} color="var(--accent)" style={{ display: "inline-block", verticalAlign: "middle" }} /> : '🎉'}
        </div>
        <h2 style={{ ...S.h2, fontSize: '1.4rem', marginBottom: 4 }}>{placedOrder.status === 'ready' ? 'Your order is ready!' : placedOrder.status === 'served' ? 'Enjoy your meal!' : placedOrder.status === 'preparing' ? 'Being prepared...' : 'Order Confirmed!'}</h2>
        <p style={{ textAlign: 'center', color: '#888', marginBottom: 12, fontSize: '0.9rem' }}>
          {placedOrder.orderNumber?.startsWith('ORD-') ? placedOrder.orderNumber : `Order #${placedOrder.orderNumber}`}
          {placedOrder.estimatedPrepTime > 0 && !['ready', 'served', 'cancelled'].includes(placedOrder.status) && (
            <span style={{ display: 'block', marginTop: 4, fontWeight: 700, color: 'var(--text-primary)' }}>⏱️ Arriving in ~{placedOrder.estimatedPrepTime} mins</span>
          )}
        </p>
        
        {(() => {
          const waiterName = placedOrder.tableId?.assignedWaiter?.name || placedOrder.createdBy?.name;
          const tableNum = placedOrder.tableId?.tableNumber || customer?.tableNumber;
          
          if (!waiterName && !tableNum) return null;
          return (
            <div style={{ textAlign: 'center', marginBottom: 12, display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
              {tableNum && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 10px', borderRadius: 16, background: 'var(--bg-tertiary)', color: 'var(--text-secondary)', fontSize: '0.75rem', fontWeight: 700, border: '1px solid var(--glass-border-dark)' }}>
                  Table {tableNum}
                </span>
              )}
              {waiterName ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 10px', borderRadius: 16, background: 'rgba(255, 107, 53, 0.15)', color: 'var(--accent)', fontSize: '0.75rem', fontWeight: 700 }}>
                  💁‍♂️ Waiter: {waiterName.split(' ')[0]}
                </span>
              ) : tableNum ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 10px', borderRadius: 16, background: 'rgba(255, 255, 255, 0.05)', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 500, border: '1px dashed var(--glass-border-dark)' }}>
                  💁‍♂️ Unassigned
                </span>
              ) : null}
            </div>
          );
        })()}

        {/* Animated Status Tracker (Domino's Style) */}
        <div style={{ position: 'relative', marginBottom: 30, padding: '0 10px', marginTop: 16 }}>
          {/* Track Line Container */}
          <div style={{ position: 'absolute', top: 14, left: 35, right: 35, height: 4 }}>
            {/* Background Bar */}
            <div style={{ width: '100%', height: '100%', background: 'var(--glass-border)', borderRadius: 2 }}></div>
            
            {/* Active Animated Bar */}
            <div style={{ 
              position: 'absolute', top: 0, left: 0, height: '100%', 
              background: 'var(--accent)', borderRadius: 2, zIndex: 1,
              width: `${Math.max(0, ['pending', 'confirmed','preparing','ready','served'].indexOf(placedOrder.status) - 1) * 33.33}%`,
              transition: 'width 0.8s cubic-bezier(0.4, 0, 0.2, 1)',
              boxShadow: '0 0 10px var(--accent-glow)'
            }}></div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative', zIndex: 2 }}>
            {[
              { id: 'confirmed', icon: '📝', label: 'Placed' },
              { id: 'preparing', icon: '👨‍🍳', label: 'Cooking' },
              { id: 'ready', icon: '🛎️', label: 'Ready' },
              { id: 'served', icon: '🍽️', label: 'Served' }
            ].map((step, i) => {
              const statusIndex = ['pending', 'confirmed','preparing','ready','served'].indexOf(placedOrder.status);
              const stepIndex = i + 1; // mapping to confirmed (1), preparing (2), ready (3), served (4)
              const isPast = statusIndex > stepIndex;
              const isActive = statusIndex === stepIndex;
              
              return (
                <div key={step.id} style={{ textAlign: 'center', width: 50, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{ 
                    width: 32, height: 32, borderRadius: '50%', 
                    background: isPast ? 'var(--accent)' : 'var(--bg-primary)',
                    border: `2px solid ${isPast || isActive ? 'var(--accent)' : 'var(--glass-border-dark)'}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', 
                    fontSize: '0.9rem', marginBottom: 8,
                    boxShadow: isActive ? '0 0 0 4px rgba(255,107,53,0.15)' : 'none',
                    transition: 'all 0.4s ease',
                    opacity: (!isPast && !isActive) ? 0.6 : 1,
                    filter: (!isPast && !isActive) ? 'grayscale(100%)' : 'none'
                  }}>
                    {isPast ? <Check size={18} color="#fff" strokeWidth={3.5} /> : step.icon}
                  </div>
                  <div style={{ 
                    fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.5px',
                    fontWeight: isPast || isActive ? 800 : 600,
                    color: isPast || isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                    transition: 'color 0.4s ease'
                  }}>
                    {step.label}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Digital Receipt View */}
        <div style={{
          position: 'relative',
          background: 'var(--text-primary)', // White in light mode, off-white in dark mode
          color: 'var(--bg-primary)', // Dark text
          borderRadius: '4px',
          padding: '24px 20px',
          marginTop: '30px',
          marginBottom: '20px',
          boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
        }}>
          {/* Jagged Top Edge */}
          <div style={{
            position: 'absolute', top: -6, left: 0, right: 0, height: 6,
            background: 'linear-gradient(-45deg, transparent 4px, var(--text-primary) 4px), linear-gradient(45deg, transparent 4px, var(--text-primary) 4px)',
            backgroundSize: '8px 8px',
            backgroundRepeat: 'repeat-x'
          }} />
          
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px' }}>{restaurant?.name || 'Restaurant'}</h3>
            <p style={{ margin: '4px 0 0', fontSize: '0.75rem', opacity: 0.6 }}>Receipt • {placedOrder.orderNumber?.startsWith('ORD-') ? placedOrder.orderNumber : `Order #${placedOrder.orderNumber}`}</p>
            <div style={{ borderBottom: '1px dashed rgba(0,0,0,0.2)', margin: '16px 0' }} />
          </div>

          {/* Items */}
          <div style={{ marginBottom: 16 }}>
            {placedOrder.items?.map((it, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: '0.85rem', fontWeight: 600 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>{it.quantity} x {it.name}</span>
                <span>₹{(it.price * it.quantity).toFixed(0)}</span>
              </div>
            ))}
          </div>

          <div style={{ borderBottom: '1px dashed rgba(0,0,0,0.2)', margin: '16px 0' }} />

          {/* Bill */}
          <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ opacity: 0.7 }}>Subtotal</span><span>₹{placedOrder.subtotal?.toFixed(0)}</span></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ opacity: 0.7 }}>CGST ({taxRate / 2}%)</span><span>₹{(placedOrder.taxAmount / 2).toFixed(2)}</span></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ opacity: 0.7 }}>SGST ({taxRate / 2}%)</span><span>₹{(placedOrder.taxAmount / 2).toFixed(2)}</span></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.2rem', marginTop: 12, paddingTop: 12, borderTop: '2px solid rgba(0,0,0,0.8)' }}>
              <span>Total</span><span>₹{placedOrder.total?.toFixed(0)}</span>
            </div>
          </div>

          {/* Payment Status inside Receipt */}
          <div style={{ borderBottom: '1px dashed rgba(0,0,0,0.2)', margin: '16px 0' }} />
          <div style={{ textAlign: 'center', fontSize: '0.8rem', fontWeight: 700 }}>
             {placedOrder.paymentStatus === 'paid' ? (
               <div>
                 <span style={{ color: '#10b981' }}>PAID VIA {placedOrder.paymentMethod === 'split' ? 'SPLIT PAYMENT' : (placedOrder.paymentMethod?.toUpperCase() || 'CASH')}</span>
                 {placedOrder.paymentMethod === 'split' && placedOrder.splitPayments?.length > 0 && (
                   <div style={{ marginTop: 8, padding: '8px 0', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                     {placedOrder.splitPayments.map((split, i) => (
                       <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--bg-primary)', opacity: 0.8 }}>
                         <span>{split.method?.toUpperCase()}</span>
                         <span>₹{split.amount?.toFixed(2)}</span>
                       </div>
                     ))}
                   </div>
                 )}
               </div>
             ) : (
               <span style={{ color: '#ff6b35' }}>PAYMENT PENDING</span>
             )}
          </div>

          {/* Jagged Bottom Edge */}
          <div style={{
            position: 'absolute', bottom: -6, left: 0, right: 0, height: 6,
            background: 'linear-gradient(-45deg, var(--text-primary) 4px, transparent 4px), linear-gradient(45deg, var(--text-primary) 4px, transparent 4px)',
            backgroundSize: '8px 8px',
            backgroundRepeat: 'repeat-x'
          }} />
        </div>

        {/* Download / Print Invoice Button */}
        <button 
          onClick={() => {
            try {
              const html = generateBillHTML(placedOrder, restaurant);
              const billWindow = window.open('', '_blank', 'width=500,height=700');
              if (billWindow) {
                billWindow.document.write(html);
                billWindow.document.close();
              } else {
                toast.error('Popup blocked! Please allow popups to download invoice.');
              }
            } catch (err) {
              toast.error('Error generating invoice: ' + err.message);
            }
          }}
          style={{
            width: '100%', padding: '14px', borderRadius: '12px',
            background: 'var(--bg-secondary)', border: '1px solid var(--glass-border-dark)',
            color: 'var(--text-primary)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            marginBottom: 20, cursor: 'pointer', transition: 'all 0.2s'
          }}
        >
          <Download size={18} /> Download Invoice
        </button>

        {/* Payment Options (Only if Unpaid) */}
        {placedOrder.paymentStatus !== 'paid' && (
          <div style={{ background: 'var(--bg-tertiary)', borderRadius: 12, padding: '16px', marginBottom: 20, border: '1px solid var(--glass-border-dark)' }}>
            <h4 style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: 12, textAlign: 'center', color: 'var(--text-primary)' }}>Select Payment Method</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              {[
                { id: 'cash', label: 'Cash', icon: '💵' },
                { id: 'upi', label: 'UPI', icon: '📱' },
                { id: 'card', label: 'Card', icon: '💳' }
              ].map(m => (
                <button 
                  key={m.id}
                  onClick={() => handleSelectPayment(m.id)}
                  style={{ 
                    padding: '12px 8px', borderRadius: 8, border: `2px solid ${placedOrder.paymentMethod === m.id ? 'var(--accent)' : 'transparent'}`,
                    background: placedOrder.paymentMethod === m.id ? 'var(--accent-glow)' : 'var(--bg-secondary)', color: placedOrder.paymentMethod === m.id ? 'var(--accent)' : 'var(--text-secondary)',
                    fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                    boxShadow: placedOrder.paymentMethod === m.id ? '0 0 10px var(--accent-glow)' : 'var(--shadow-sm)'
                  }}
                >
                  <span style={{ fontSize: '1.4rem' }}>{m.icon}</span>
                  {m.label}
                </button>
              ))}
            </div>
            {placedOrder.paymentMethod && (
              <div style={{ marginTop: 16, textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Please pay via <strong style={{ color: 'var(--accent)' }}>{placedOrder.paymentMethod.toUpperCase()}</strong> at the counter.
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8 }}>
          <button style={{ ...S.btn, flex: 1 }} onClick={() => refreshOrder(placedOrder._id)}> Refresh Status</button>
          <button style={{ ...S.btn, flex: 1, background: '#fff', color: '#ff6b35', border: '2px solid #ff6b35' }} onClick={() => { setPlacedOrder(null); setView('menu'); }}><Utensils size={16} /> Order More</button>
        </div>

        {/* Review Section (Shows when completed) */}
        {placedOrder.status === 'completed' && (
          <div style={{ marginTop: 24, padding: 20, background: 'var(--bg-secondary)', borderRadius: 16, border: '1px solid var(--glass-border-dark)' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 8, color: 'var(--text-primary)', textAlign: 'center' }}>How was your experience?</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center', marginBottom: 16 }}>Your feedback helps us improve!</p>
            
            {!placedOrder.feedback?.rating ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
                  {[1, 2, 3, 4, 5].map(star => (
                    <button key={star} onClick={() => setReviewForm({ ...reviewForm, rating: star })} style={{ background: 'none', border: 'none', fontSize: '2rem', cursor: 'pointer', filter: reviewForm.rating >= star ? 'none' : 'grayscale(100%) opacity(30%)', transition: 'all 0.2s' }}>
                      <Star size={14} fill="#f59e0b" color="#f59e0b" style={{ display: "inline-block", verticalAlign: "middle", marginBottom: "2px" }} />
                    </button>
                  ))}
                </div>
                <textarea 
                  placeholder="Tell us what you loved..." 
                  style={{ width: '100%', padding: '12px 14px', borderRadius: 12, border: '1px solid var(--glass-border-dark)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', minHeight: 80, fontSize: '0.9rem', outline: 'none' }}
                  value={reviewForm.comment}
                  onChange={e => setReviewForm({ ...reviewForm, comment: e.target.value })}
                />
                <button style={{ ...S.btn, background: 'var(--success)', marginTop: 8 }} onClick={handleSubmitReview}>Submit Review</button>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '20px 0' }}>
                <div style={{ fontSize: '2.5rem', marginBottom: 8 }}><Heart size={48} fill="#ff6b35" color="#ff6b35" /></div>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Thank you!</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: 4 }}>We received your {placedOrder.feedback.rating}-star review.</div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  // WELCOME VIEW
  if (view === 'welcome') return (
    <div style={S.page}><Toaster />
      <div style={{ ...S.card, textAlign: 'center' }}>
        {restaurant.logo ? (
          <img src={restaurant.logo.startsWith('http') ? restaurant.logo : `${import.meta.env.VITE_BACKEND_URL}${restaurant.logo}`} alt="Logo" style={{ width: 80, height: 80, borderRadius: 16, objectFit: 'contain', background: '#fff', padding: 4, margin: '0 auto 16px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
        ) : (
          <div style={{ width: 64, height: 64, borderRadius: 16, background: 'var(--accent-gradient, linear-gradient(135deg, #ff6b35, #ff8c5a))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem', fontWeight: 800, color: '#fff', margin: '0 auto 16px' }}>{restaurant.name?.charAt(0)}</div>
        )}
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#1a1a2e', marginBottom: 4 }}>{restaurant.name}</h1>
        <p style={{ color: '#888', fontSize: '0.85rem', marginBottom: 24 }}>{restaurant.description || 'Welcome!'}</p>
        <div style={S.fg}><label style={S.label}>Your Name</label><input style={S.input} placeholder="Enter your name" value={customer.name} onChange={e => setCustomer({ ...customer, name: e.target.value })} /></div>
        <div style={S.fg}><label style={S.label}>Phone Number</label><input style={S.input} type="tel" placeholder="10-digit mobile" value={customer.phone} onChange={e => setCustomer({ ...customer, phone: e.target.value })} /></div>
        
        
        {/* Milestone Gamification Box */}
        {customer.phone.length === 10 && !customer.loyaltyPoints && (
          <div style={{ background: 'var(--bg-tertiary)', border: '1px dashed var(--accent)', borderRadius: 12, padding: '16px', marginBottom: 20, textAlign: 'left' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--accent)', marginBottom: 8 }}>🎁 Unlock Welcome Bonus!</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: 12 }}>Add your special dates to get exclusive surprises on your big days.</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ ...S.label, fontSize: '0.65rem' }}>Birthday</label>
                <input type="date" style={{ ...S.input, padding: '8px', fontSize: '0.8rem', cursor: 'pointer' }} value={customer.dob} onChange={e => setCustomer({ ...customer, dob: e.target.value })} onClick={e => { try { e.target.showPicker(); } catch(err){} }} />
              </div>
              <div>
                <label style={{ ...S.label, fontSize: '0.65rem' }}>Anniversary</label>
                <input type="date" style={{ ...S.input, padding: '8px', fontSize: '0.8rem', cursor: 'pointer' }} value={customer.anniversary} onChange={e => setCustomer({ ...customer, anniversary: e.target.value })} onClick={e => { try { e.target.showPicker(); } catch(err){} }} />
              </div>
            </div>
          </div>
        )}
        
        {/* Loyalty Progress Box for Returning Customers */}
        {customer.phone.length === 10 && customer.loyaltyPoints > 0 && (
          <div style={{ background: '#fff9f0', border: '1px solid #ffcb9a', borderRadius: 12, padding: '16px', marginBottom: 20, textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#1a1a2e' }}>{customer.loyaltyTier || 'Bronze'} Member 👑</div>
              <div style={{ fontSize: '1rem', fontWeight: 800, color: '#ff6b35' }}>✨ {customer.loyaltyPoints} PTS</div>
            </div>
            <div style={{ fontSize: '0.75rem', color: '#666', marginBottom: 12, lineHeight: 1.4 }}>
              Earn points on every order! 
              {(!customer.loyaltyTier || customer.loyaltyTier === 'Bronze') && ' Upgrade to Silver at ₹3,000 total spend.'}
              {customer.loyaltyTier === 'Silver' && ' Upgrade to Gold at ₹8,000 total spend.'}
              {customer.loyaltyTier === 'Gold' && ' Upgrade to Platinum at ₹15,000 total spend.'}
              {customer.loyaltyTier === 'Platinum' && ' You are at the highest VIP tier! Enjoy exclusive perks.'}
            </div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
               <span style={{ fontSize: '0.65rem', padding: '3px 6px', background: (!customer.loyaltyTier || customer.loyaltyTier === 'Bronze') ? '#cd7f32' : 'rgba(205, 127, 50, 0.1)', color: (!customer.loyaltyTier || customer.loyaltyTier === 'Bronze') ? '#fff' : '#cd7f32', borderRadius: 4, fontWeight: 700 }}>Bronze (Base)</span>
               <span style={{ fontSize: '0.65rem', padding: '3px 6px', background: customer.loyaltyTier === 'Silver' ? '#7b8794' : 'rgba(192, 192, 192, 0.1)', color: customer.loyaltyTier === 'Silver' ? '#fff' : '#7b8794', borderRadius: 4, fontWeight: 700 }}>Silver (₹3k+)</span>
               <span style={{ fontSize: '0.65rem', padding: '3px 6px', background: customer.loyaltyTier === 'Gold' ? '#d4af37' : 'rgba(255, 215, 0, 0.1)', color: customer.loyaltyTier === 'Gold' ? '#fff' : '#d4af37', borderRadius: 4, fontWeight: 700 }}>Gold (₹8k+)</span>
               <span style={{ fontSize: '0.65rem', padding: '3px 6px', background: customer.loyaltyTier === 'Platinum' ? '#64748b' : 'rgba(229, 228, 226, 0.1)', color: customer.loyaltyTier === 'Platinum' ? '#fff' : '#64748b', borderRadius: 4, fontWeight: 700 }}>Platinum (₹15k+)</span>
            </div>
          </div>
        )}
        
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
        
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 20, textAlign: 'left', padding: '0 4px' }}>
          <input 
            type="checkbox" 
            id="marketingOptIn"
            checked={customer.marketingOptIn}
            onChange={e => setCustomer({ ...customer, marketingOptIn: e.target.checked })}
            style={{ width: 18, height: 18, accentColor: 'var(--accent)', cursor: 'pointer', marginTop: 2 }}
          />
          <label htmlFor="marketingOptIn" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', cursor: 'pointer', lineHeight: 1.4 }}>
            I agree to receive exclusive offers, discounts, and order updates via SMS.
          </label>
        </div>

        <button style={S.btn} onClick={handleStart}><Utensils size={18} /> View Menu & Order</button>
      </div>
    </div>
  );

  // MENU VIEW
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  
  const timeFilteredMenu = menu.filter(c => {
    if (!c.availableFrom && !c.availableTo) return true;
    let fromMin = 0; let toMin = 24 * 60;
    if (c.availableFrom) {
      const [h, m] = c.availableFrom.split(':').map(Number);
      fromMin = h * 60 + m;
    }
    if (c.availableTo) {
      const [h, m] = c.availableTo.split(':').map(Number);
      toMin = h * 60 + m;
    }
    return currentMinutes >= fromMin && currentMinutes <= toMin;
  });

  const filtered = timeFilteredMenu.map(c => ({ ...c, items: (c.items || []).filter(it => (!vegOnly || it.isVeg) && (!nonVegOnly || !it.isVeg) && (!searchQuery || it.name.toLowerCase().includes(searchQuery.toLowerCase()))) }));

  const currentTable = scannedTable || tables.find(t => String(t.tableNumber) === String(customer.tableNumber)) || tables.find(t => t._id === tableIdFromQR);
  const assignedWaiterName = currentTable?.assignedWaiter?.name || currentTable?.assignedWaiter;

  return (
    <div style={S.page}><Toaster />
      {/* Header */}
      <div style={{ padding: '12px 16px', background: 'var(--glass-bg)', backdropFilter: 'blur(20px)', borderBottom: '1px solid var(--glass-border-dark)', position: 'sticky', top: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {restaurant.logo ? (
            <img src={restaurant.logo.startsWith('http') ? restaurant.logo : `${import.meta.env.VITE_BACKEND_URL}${restaurant.logo}`} alt="Logo" style={{ width: 36, height: 36, borderRadius: 10, objectFit: 'contain', background: '#fff', padding: 2, flexShrink: 0 }} />
          ) : (
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--accent-gradient, linear-gradient(135deg, #ff6b35, #ff8c5a))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem', fontWeight: 800, color: '#fff', flexShrink: 0 }}>{restaurant.name?.charAt(0)}</div>
          )}
          <div>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              {restaurant.name}
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
              👋 Hi, {customer.name} • Table {customer.tableNumber} {assignedWaiterName ? `• 💁‍♂️ Waiter: ${assignedWaiterName.split(' ')[0]}` : ''}
            </div>
            {customer.loyaltyTier && (
              <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 6, width: '100%' }}>
                <span style={{ fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase', color: customer.loyaltyTier === 'Platinum' ? '#e5e4e2' : customer.loyaltyTier === 'Gold' ? '#ffb300' : customer.loyaltyTier === 'Silver' ? '#c0c0c0' : '#cd7f32' }}>
                  {customer.loyaltyTier}
                </span>
                <div style={{ flex: 1, minWidth: 60, height: 4, background: 'var(--glass-border-dark)', borderRadius: 2, overflow: 'hidden' }}>
                   <div style={{ height: '100%', background: 'var(--accent)', width: `${Math.min(100, ((customer.totalSpent || 0) / (customer.loyaltyTier === 'Bronze' ? 3000 : customer.loyaltyTier === 'Silver' ? 8000 : 15000)) * 100)}%` }} />
                </div>
                <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>{customer.loyaltyPoints || 0} pts</span>
              </div>
            )}
          </div>
        </div>
        
        {publicBranches && publicBranches.length > 1 && (
          <div style={{ position: 'relative' }}>
            <select 
              style={{ 
                appearance: 'none', background: 'var(--bg-tertiary)', border: '1px solid var(--glass-border-dark)', 
                color: 'var(--text-primary)', padding: '6px 28px 6px 12px', borderRadius: '20px', 
                fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', maxWidth: '120px', textOverflow: 'ellipsis' 
              }}
              value={restaurant.slug}
              onChange={(e) => window.location.href = `/menu/${e.target.value}`}
            >
              {publicBranches.map(b => (
                <option key={b._id} value={b.slug}>
                  {b.isHQ ? '🏢 ' : '📍 '}{b.name}
                </option>
              ))}
            </select>
            <div style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: 'var(--text-muted)' }}>
              <ChevronDown size={12} />
            </div>
          </div>
        )}
        
        {customer.loyaltyPoints > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--warning-bg, #fff3e0)', border: '1px solid var(--warning, #ffb300)', padding: '4px 10px', borderRadius: 20, color: 'var(--warning, #f57c00)' }}>
            <Star size={12} fill="var(--warning, #f57c00)" color="var(--warning, #f57c00)" />
            <span style={{ fontSize: '0.75rem', fontWeight: 800 }}>{customer.loyaltyPoints} pts</span>
          </div>
        )}
      </div>

      {/* Search */}
      <div style={{ padding: '12px 16px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--glass-border-dark)' }}>
        <div style={{ position: 'relative' }}>
          <Search size={18} color="var(--text-muted)" style={{ position: 'absolute', left: 14, top: 12 }} />
          <input style={{ width: '100%', padding: '12px 14px 12px 42px', border: '1px solid var(--glass-border-dark)', borderRadius: 16, fontSize: '0.9rem', outline: 'none', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }} placeholder="Search for dishes..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
        </div>
        <div style={{ marginTop: 16, display: 'flex', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 24, border: `1px solid ${vegOnly ? '#2e7d32' : 'var(--glass-border-dark)'}`, background: vegOnly ? '#e8f5e9' : 'var(--bg-tertiary)', cursor: 'pointer', transition: 'all 0.2s', boxShadow: vegOnly ? '0 2px 8px rgba(46,125,50,0.15)' : '0 2px 4px rgba(0,0,0,0.02)' }} onClick={() => { setVegOnly(!vegOnly); if (!vegOnly) setNonVegOnly(false); }}>
            <div style={{ width: 14, height: 14, border: `1.5px solid ${vegOnly ? '#2e7d32' : 'var(--text-muted)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 3 }}><div style={{ width: 6, height: 6, borderRadius: '50%', background: vegOnly ? '#2e7d32' : 'var(--text-muted)' }} /></div>
            <span style={{ fontSize: '0.85rem', fontWeight: vegOnly ? 700 : 600, color: vegOnly ? '#2e7d32' : 'var(--text-secondary)' }}>Veg</span>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 24, border: `1px solid ${nonVegOnly ? '#c62828' : 'var(--glass-border-dark)'}`, background: nonVegOnly ? '#ffebee' : 'var(--bg-tertiary)', cursor: 'pointer', transition: 'all 0.2s', boxShadow: nonVegOnly ? '0 2px 8px rgba(198,40,40,0.15)' : '0 2px 4px rgba(0,0,0,0.02)' }} onClick={() => { setNonVegOnly(!nonVegOnly); if (!nonVegOnly) setVegOnly(false); }}>
            <div style={{ width: 14, height: 14, border: `1.5px solid ${nonVegOnly ? '#c62828' : 'var(--text-muted)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 3 }}><div style={{ width: 6, height: 6, borderRadius: '50%', background: nonVegOnly ? '#c62828' : 'var(--text-muted)' }} /></div>
            <span style={{ fontSize: '0.85rem', fontWeight: nonVegOnly ? 700 : 600, color: nonVegOnly ? '#c62828' : 'var(--text-secondary)' }}>Non-Veg</span>
          </div>
        </div>
      </div>

      {/* Categories (Sticky) */}
      <div style={{ position: 'sticky', top: 58, zIndex: 40, background: 'rgba(255, 255, 255, 0.9)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', borderBottom: '1px solid rgba(0,0,0,0.05)', padding: '12px 16px', overflowX: 'auto', display: 'flex', gap: 10, scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch', boxShadow: '0 4px 16px rgba(0,0,0,0.04)' }}>
        {filtered.map(category => (
          <button 
            key={category._id} 
            onClick={() => {
              setActiveCategory(category._id);
              const el = document.getElementById(`cat_${category._id}`);
              if (el) {
                const y = el.getBoundingClientRect().top + window.scrollY - 120;
                window.scrollTo({ top: y, behavior: 'smooth' });
              }
            }}
            style={{
              padding: '6px 16px',
              borderRadius: '20px',
              border: 'none',
              background: activeCategory === category._id ? 'var(--accent)' : 'var(--bg-secondary)',
              color: activeCategory === category._id ? '#fff' : 'var(--text-secondary)',
              fontWeight: activeCategory === category._id ? 700 : 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              boxShadow: activeCategory === category._id ? '0 4px 10px rgba(255,107,53,0.3)' : 'none',
              transition: 'all 0.2s'
            }}
          >
            {category.name}
          </button>
        ))}
      </div>

      {/* Promo Sections (Highlights) */}
      {(!searchQuery && (mealOfDay.length > 0 || combos.length > 0 || coupons.length > 0)) && (
        <div style={{ padding: '16px 0 12px', background: 'var(--bg-primary)' }}>
          <div style={{ padding: '0 16px', marginBottom: 16 }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--text-primary)', letterSpacing: '-0.3px', display: 'flex', alignItems: 'center', gap: 6 }}>
              Top Picks For You ✨
            </h2>
          </div>
          <div style={{ display: 'flex', gap: 14, overflowX: 'auto', padding: '0 16px 16px 16px', scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}>
            
            {/* 1. Coupons (Offers) */}
            {coupons.map(coupon => (
              <div key={`cp_${coupon._id}`} style={{ minWidth: 230, maxWidth: 230, background: 'linear-gradient(135deg, #e3f2fd 0%, #e1f5fe 100%)', border: '1px solid #bbdefb', borderRadius: 20, padding: 14, flexShrink: 0, boxShadow: '0 4px 12px rgba(33,150,243,0.12)', display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', right: -15, top: -20, fontSize: '6rem', opacity: 0.08, color: '#1565c0', fontWeight: 900 }}>%</div>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#1565c0', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>OFFER</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 900, color: '#1565c0', marginBottom: 4, letterSpacing: '0.5px' }}>{coupon.discountType === 'percentage' ? `${coupon.discountValue}% OFF` : `₹${coupon.discountValue} OFF`}</div>
                <div style={{ fontSize: '0.75rem', color: '#1976d2', marginBottom: 16, fontWeight: 700 }}>
                  {coupon.minOrderValue > 0 ? `Above ₹${coupon.minOrderValue}` : 'No Min Order'}
                </div>
                <div style={{ marginTop: 'auto', background: '#fff', padding: '8px 12px', borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1.5px dashed #90caf9' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 900, color: '#1565c0', letterSpacing: '1px' }}>{coupon.code}</span>
                  <button style={{ background: 'transparent', color: '#1976d2', border: 'none', fontWeight: 800, fontSize: '0.8rem', cursor: 'pointer' }} onClick={() => { navigator.clipboard.writeText(coupon.code); toast.success(`Code ${coupon.code} copied!`); }}>COPY</button>
                </div>
              </div>
            ))}

            {/* 2. Today's Special */}
            {mealOfDay.map(item => {
              const ci = cart.find(c => c.menuItemId === item._id);
              return (
                <div key={`sp_${item._id}`} style={{ minWidth: 260, maxWidth: 260, background: 'var(--bg-secondary)', borderRadius: 20, overflow: 'hidden', flexShrink: 0, boxShadow: '0 4px 12px rgba(0,0,0,0.06)', border: '1px solid var(--glass-border-dark)', display: 'flex', flexDirection: 'column' }}>
                  {item.image && (
                    <div style={{ width: '100%', height: 130, position: 'relative' }}>
                      <img src={item.image.startsWith('http') ? item.image : `${import.meta.env.VITE_BACKEND_URL}${item.image}`} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '50%', background: 'linear-gradient(to top, rgba(0,0,0,0.8), transparent)' }}></div>
                      <div style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: '0.65rem', fontWeight: 800, padding: '2px 8px', borderRadius: 10, backdropFilter: 'blur(4px)' }}>SPECIAL</div>
                      <div style={{ position: 'absolute', bottom: 10, left: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ width: 14, height: 14, border: `1.5px solid ${item.isVeg ? '#2e7d32' : '#c62828'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 3, background: '#fff' }}><div style={{ width: 6, height: 6, borderRadius: '50%', background: item.isVeg ? '#2e7d32' : '#c62828' }} /></div>
                        <span style={{ color: '#fff', fontWeight: 800, fontSize: '0.95rem', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>{item.name}</span>
                      </div>
                    </div>
                  )}
                  <div style={{ padding: 12, flex: 1, display: 'flex', flexDirection: 'column' }}>
                    {!item.image && (
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ width: 14, height: 14, border: `1.5px solid ${item.isVeg ? '#2e7d32' : '#c62828'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 3 }}><div style={{ width: 6, height: 6, borderRadius: '50%', background: item.isVeg ? '#2e7d32' : '#c62828' }} /></div>
                        {item.name}
                        <span style={{ marginLeft: 'auto', fontSize: '0.65rem', fontWeight: 800, background: 'var(--accent-glow)', color: 'var(--accent)', padding: '2px 6px', borderRadius: 8 }}>SPECIAL</span>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                        <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)' }}>₹{item.discountPrice > 0 ? item.discountPrice : item.price}</div>
                        {item.discountPrice > 0 && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>₹{item.price}</div>}
                      </div>
                      {!ci ? (
                        <button style={{ padding: '6px 20px', background: 'rgba(255,107,53,0.1)', color: '#ff6b35', border: '1px solid rgba(255,107,53,0.3)', borderRadius: 10, fontWeight: 800, fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.2s' }} onClick={(e) => handleAddToCartClick(e, item)}>ADD</button>
                      ) : (
                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 4 }}><Check size={14} /> Added</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* 3. Combos */}
            {combos.map(combo => {
              const comboAdded = cart.some(c => c.isCombo === combo.name);
              return (
                <div key={`co_${combo._id}`} style={{ minWidth: 260, maxWidth: 260, background: 'linear-gradient(to bottom right, var(--bg-secondary), var(--bg-tertiary))', border: '1px solid var(--glass-border-dark)', borderRadius: 20, padding: 14, flexShrink: 0, boxShadow: '0 4px 12px rgba(0,0,0,0.04)', display: 'flex', flexDirection: 'column' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                    <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 14, height: 14, border: `1.5px solid ${combo.isVeg ? '#2e7d32' : '#c62828'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 3 }}><div style={{ width: 6, height: 6, borderRadius: '50%', background: combo.isVeg ? '#2e7d32' : '#c62828' }} /></div>
                      {combo.name}
                    </div>
                    <div style={{ background: '#ffebee', color: '#c62828', padding: '4px 8px', borderRadius: 8, fontSize: '0.65rem', fontWeight: 800 }}>COMBO</div>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: 16, lineHeight: 1.4 }}>{combo.items?.map(ci => ci.menuItemId?.name).filter(Boolean).join(' • ')}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 'auto' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                      <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>₹{combo.comboPrice}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>₹{combo.originalPrice}</div>
                    </div>
                    {!comboAdded ? (
                      <button style={{ padding: '6px 20px', background: '#fff', color: '#ff6b35', border: '1px solid #ff6b35', borderRadius: 10, fontWeight: 800, fontSize: '0.8rem', cursor: 'pointer', boxShadow: '0 2px 6px rgba(255,107,53,0.15)' }} onClick={() => addComboToCart(combo)}>ADD</button>
                    ) : (
                      <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 4 }}><Check size={14} /> Added</span>
                    )}
                  </div>
                </div>
              );
            })}
            
          </div>
        </div>
      )}



      {/* Items */}
      <div style={{ padding: '0 0 120px' }}>

        {/* Recommendations Popup */}
        {showRecommendations && (
          <div style={{ position: 'fixed', bottom: cartCount > 0 ? 64 : 10, left: 10, right: 10, background: 'var(--bg-secondary)', borderRadius: 14, padding: 14, boxShadow: '0 -4px 20px rgba(0,0,0,0.15)', border: '1px solid var(--glass-border-dark)', zIndex: 90, animation: 'slideUp 0.3s ease' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}><Info size={14} style={{ display: "inline-block", verticalAlign: "middle" }} /> Goes well with</div>
            <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
              {showRecommendations.map(rec => (
                <button key={rec._id} onClick={(e) => handleAddToCartClick(e, rec)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', border: '1px solid var(--glass-border-dark)', borderRadius: 8, background: 'var(--bg-tertiary)', cursor: 'pointer', whiteSpace: 'nowrap', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {rec.isVeg ? <CircleDot size={12} color="#10b981" /> : <CircleDot size={12} color="#ef4444" />} {rec.name} <span style={{ color: 'var(--accent)' }}>+₹{rec.price}</span>
                </button>
              ))}
            </div>
            <button onClick={() => setShowRecommendations(null)} style={{ position: 'absolute', top: 8, right: 10, background: 'none', border: 'none', fontSize: '1rem', cursor: 'pointer', color: 'var(--text-muted)' }}><X size={18} /></button>
          </div>
        )}

        {/* Regular Menu Items */}
        {filtered.filter(c => !activeCategory || c._id === activeCategory).map(cat => (
          <div key={cat._id}>
            {cat.items.map(item => {
              const ci = cart.find(c => c.menuItemId === item._id);
              return (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} key={item._id} style={{ display: "flex", gap: 14, padding: '14px 16px', borderBottom: '1px solid var(--glass-border-dark)', background: 'var(--bg-secondary)' }}>
                  {item.image && (
                    <div style={{ width: 80, height: 80, borderRadius: 12, overflow: 'hidden', flexShrink: 0, background: 'var(--bg-tertiary)', position: 'relative' }}>
                      <img src={item.image.startsWith('http') ? item.image : `${import.meta.env.VITE_BACKEND_URL}${item.image}`} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      {item.isBestseller && <span style={{ position: 'absolute', top: 4, left: 4, fontSize: '0.55rem', fontWeight: 700, background: '#ff6b35', color: '#fff', padding: '1px 5px', borderRadius: 4 }}><Star size={14} fill="#f59e0b" color="#f59e0b" style={{ display: "inline-block", verticalAlign: "middle", marginBottom: "2px" }} /> BEST</span>}
                    </div>
                  )}
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3, flexWrap: 'wrap' }}>
                      <span style={{ width: 15, height: 15, border: `2px solid ${item.isVeg ? '#00c853' : '#ff1744'}`, borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ width: 7, height: 7, borderRadius: '50%', background: item.isVeg ? '#00c853' : '#ff1744' }} />
                      </span>
                      <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>{item.name}</span>
                      {item.isNew && <span style={{ fontSize: '0.55rem', fontWeight: 700, background: 'var(--info-bg)', color: 'var(--info)', padding: '1px 5px', borderRadius: 4 }}>NEW</span>}
                      {item.spiceLevel > 0 && <span style={{ fontSize: '0.6rem' }}>{'🌶️'.repeat(item.spiceLevel)}</span>}
                    </div>
                    {item.description && <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', margin: '0 0 4px', lineHeight: 1.3 }}>{item.description}</p>}
                    <span style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>₹{item.discountPrice > 0 ? item.discountPrice : item.price}</span>
                    {item.discountPrice > 0 && <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textDecoration: 'line-through', marginLeft: 6 }}>₹{item.price}</span>}
                    {item.calories > 0 && <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginLeft: 6 }}>{item.calories} kcal</span>}
                    <div style={{ display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap' }}>
                      {item.tags?.map(t => <span key={t} style={{ padding: '1px 7px', borderRadius: 5, background: 'var(--accent-glow)', color: 'var(--accent)', fontSize: '0.62rem', fontWeight: 700, textTransform: 'uppercase' }}>{t}</span>)}
                      {item.customizations?.length > 0 && <span style={{ padding: '1px 7px', borderRadius: 5, background: 'var(--info-bg)', color: 'var(--info)', fontSize: '0.62rem', fontWeight: 700 }}>CUSTOMIZABLE</span>}
                      {item.allergens?.length > 0 && <span style={{ padding: '1px 7px', borderRadius: 5, background: 'var(--warning-bg)', color: 'var(--warning)', fontSize: '0.62rem', fontWeight: 700 }}>⚠️ {item.allergens.join(', ')}</span>}
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: 'center' }}>
                    {ci && (!item.customizations || item.customizations.length === 0) ? (
                      <div style={{ display: 'flex', alignItems: 'center', border: '1.5px solid var(--accent)', borderRadius: 8, overflow: 'hidden' }}>
                        <button style={{ width: 30, height: 30, border: 'none', background: 'var(--accent-glow)', cursor: 'pointer', fontWeight: 700, color: 'var(--accent)', fontSize: '1rem' }} onClick={() => updateQty(cart.findIndex(c => c.menuItemId === item._id), -1)}>−</button>
                        <span style={{ width: 24, textAlign: 'center', fontWeight: 700, color: 'var(--accent)', fontSize: '0.88rem' }}>{ci.quantity}</span>
                        <button style={{ width: 30, height: 30, border: 'none', background: 'var(--accent-glow)', cursor: 'pointer', fontWeight: 700, color: 'var(--accent)', fontSize: '1rem' }} onClick={() => updateQty(cart.findIndex(c => c.menuItemId === item._id), 1)}>+</button>
                      </div>
                    ) : (
                      <button style={{ padding: '7px 22px', border: '1px solid var(--accent)', borderRadius: 8, background: 'var(--bg-secondary)', color: 'var(--accent)', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', transition: 'all 0.2s', boxShadow: 'var(--shadow-sm)' }} onClick={(e) => handleAddToCartClick(e, item)}>
                        {item.customizations && item.customizations.length > 0 && ci ? 'ADD +' : 'ADD'}
                      </button>
                    )}
                  </div>
                </motion.div>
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
      <AnimatePresence>
      {showCart && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: "fixed", inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'flex-end' }} onClick={() => setShowCart(false)}>
          <div style={{ width: '100%', maxWidth: 480, margin: '0 auto', maxHeight: '85vh', overflowY: 'auto', background: '#fff', borderRadius: '22px 22px 0 0', padding: '24px 20px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#1a1a2e' }}>Your Order</h2>
              <button style={{ background: 'none', border: 'none', fontSize: '1.4rem', color: '#888', cursor: 'pointer' }} onClick={() => setShowCart(false)}>×</button>
            </div>
            {cart.map(it => (
              <div key={it.menuItemId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f0f0f0' }}>
                <div style={{ flex: 1 }}><span style={{ fontWeight: 600, fontSize: '0.88rem', color: '#1a1a2e', display: 'flex', alignItems: 'center', gap: '6px' }}>{it.isVeg ? <CircleDot size={12} color="#10b981" /> : <CircleDot size={12} color="#ef4444" />} {it.name}</span><div style={{ fontSize: '0.78rem', color: '#888' }}>₹{it.price} each</div></div>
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
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#666' }}>Estimated Prep Time</span><span style={{ fontWeight: 600, color: 'var(--accent)' }}>~{Math.max(...cart.map(c => c.preparationTime || 15), 15)} mins</span></div>
              
              {!appliedPromo ? (
                <>
                  <div style={{ display: 'flex', gap: 8, marginTop: 12, marginBottom: 8 }}>
                    <input type="text" placeholder="Promo Code" value={promoCodeInput} onChange={e => setPromoCodeInput(e.target.value.toUpperCase())} style={{ flex: 1, padding: '8px 12px', borderRadius: 8, border: '1px solid #ddd', fontSize: '0.85rem', textTransform: 'uppercase' }} />
                    <button onClick={handleApplyPromo} style={{ padding: '0 16px', background: '#1a1a2e', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, cursor: 'pointer', fontSize: '0.85rem' }}>Apply</button>
                  </div>
                  {coupons.length > 0 && (
                    <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 12, scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}>
                      {coupons.map(c => {
                        const isSelected = promoCodeInput === c.code;
                        const isActive = !isSelected;
                        
                        return (
                          <div 
                            key={`rec_${c._id}`} 
                            onClick={() => { if (isActive) setPromoCodeInput(c.code); }} 
                            style={{ 
                              border: `1px dashed ${isActive ? '#1976d2' : '#999'}`, 
                              background: isActive ? '#e3f2fd' : '#f5f5f5', 
                              color: isActive ? '#1565c0' : '#888', 
                              padding: '4px 8px', borderRadius: 6, fontSize: '0.75rem', fontWeight: 800, 
                              cursor: isActive ? 'pointer' : 'default', 
                              whiteSpace: 'nowrap',
                              opacity: isActive ? 1 : 0.6,
                              transition: 'all 0.2s'
                            }}
                          >
                            {c.code}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 12, padding: '8px 12px', background: '#e8f5e9', border: '1px dashed #4caf50', borderRadius: 8 }}>
                  <div>
                    <div style={{ color: '#2e7d32', fontWeight: 800, fontSize: '0.85rem' }}>{appliedPromo.code} APPLIED</div>
                    <div style={{ color: '#666', fontSize: '0.75rem' }}>Saving ₹{appliedPromo.discount}</div>
                  </div>
                  <button onClick={() => setAppliedPromo(null)} style={{ background: 'transparent', border: 'none', color: '#d32f2f', fontWeight: 700, fontSize: '0.75rem', cursor: 'pointer' }}>Remove</button>
                </div>
              )}
              
              
              {appliedPromo && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#2e7d32' }}>Discount</span><span style={{ color: '#2e7d32' }}>-₹{appliedPromo.discount.toFixed(0)}</span></div>}
              
              {customer?.loyaltyPoints > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 12, padding: '8px 12px', background: 'var(--warning-bg, #fff3e0)', border: '1px dashed var(--warning, #ffb300)', borderRadius: 8 }}>
                  <div>
                    <div style={{ color: 'var(--warning, #f57c00)', fontWeight: 800, fontSize: '0.85rem' }}>⭐ Loyalty Points ({customer.loyaltyPoints})</div>
                    <div style={{ color: '#666', fontSize: '0.75rem' }}>Save ₹{Math.min(customer.loyaltyPoints, cartTotal)} on this order</div>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                    <input type="checkbox" checked={useLoyaltyPoints} onChange={e => setUseLoyaltyPoints(e.target.checked)} style={{ width: 18, height: 18, accentColor: '#ffb300' }} />
                  </label>
                </div>
              )}
              {useLoyaltyPoints && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#f57c00' }}>Points Redeemed</span><span style={{ color: '#f57c00' }}>-₹{Math.min(customer.loyaltyPoints, cartTotal)}</span></div>}

              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#666' }}>CGST ({taxRate / 2}%)</span><span>₹{(cartTotal * taxRate / 200).toFixed(2)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#666' }}>SGST ({taxRate / 2}%)</span><span>₹{(cartTotal * taxRate / 200).toFixed(2)}</span></div>
              
              {(() => {
                const subT = cartTotal * (1 + taxRate / 100);
                const discount = appliedPromo ? appliedPromo.discount : 0;
                const ptsDiscount = useLoyaltyPoints ? Math.min(customer.loyaltyPoints, cartTotal) : 0;
                const finalTotal = Math.max(0, subT - discount - ptsDiscount);
                return (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.1rem', borderTop: '1px solid #ddd', paddingTop: 8, marginTop: 4 }}>
                    <span>Total</span><span style={{ color: '#ff6b35' }}>₹{finalTotal.toFixed(0)}</span>
                  </div>
                );
              })()}
            </div>
            <button style={{ ...S.btn, marginTop: 16, opacity: placing ? 0.7 : 1 }} onClick={handlePlaceOrder} disabled={placing}>
              {placing ? '⏳ Placing...' : `🚀 Place Order • ₹${Math.max(0, (cartTotal * (1 + taxRate / 100)) - (appliedPromo ? appliedPromo.discount : 0) - (useLoyaltyPoints ? Math.min(customer.loyaltyPoints, cartTotal) : 0)).toFixed(0)}`}
            </button>
          </div>
        </motion.div>
      )}
      </AnimatePresence>
      {/* Customization Bottom Sheet */}
      {customizationItem && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', zIndex: 1000, display: 'flex', alignItems: 'flex-end' }} onClick={() => setCustomizationItem(null)}>
          <div style={{ background: 'var(--bg-primary)', width: '100%', maxHeight: '85vh', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: '24px 20px', display: 'flex', flexDirection: 'column', animation: 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
              <div>
                <h2 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 4 }}>{customizationItem.name}</h2>
                <div style={{ fontSize: '0.9rem', color: 'var(--accent)', fontWeight: 700 }}>₹{customizationItem.discountPrice > 0 ? customizationItem.discountPrice : customizationItem.price}</div>
              </div>
              <button style={{ background: 'var(--bg-tertiary)', border: 'none', width: 32, height: 32, borderRadius: '50%', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }} onClick={() => setCustomizationItem(null)}><X size={18} /></button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', paddingRight: 10 }}>
              {customizationItem.customizations.map(group => (
                <div key={group.name} style={{ marginBottom: 24 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 }}>
                    <div>
                      <div style={{ fontSize: '1rem', fontWeight: 700 }}>{group.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        {group.required ? 'Required' : 'Optional'} • Choose up to {group.maxSelect}
                      </div>
                    </div>
                    {group.required && <span style={{ fontSize: '0.65rem', background: 'var(--warning-bg)', color: 'var(--warning)', padding: '2px 6px', borderRadius: 4, fontWeight: 700 }}>REQUIRED</span>}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {group.options.map(opt => {
                      const isSelected = selectedCustomizations[group.name]?.some(o => o.label === opt.label);
                      return (
                        <div key={opt.label} onClick={() => toggleCustomization(group.name, opt, group.maxSelect, group.maxSelect === 1)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', border: `1.5px solid ${isSelected ? 'var(--accent)' : 'var(--glass-border-dark)'}`, borderRadius: 12, background: isSelected ? 'var(--accent-glow)' : 'var(--bg-secondary)', cursor: 'pointer', transition: 'all 0.2s' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div style={{ width: 18, height: 18, borderRadius: group.maxSelect === 1 ? '50%' : 4, border: `2px solid ${isSelected ? 'var(--accent)' : 'var(--text-muted)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', background: isSelected ? 'var(--accent)' : 'transparent' }}>
                              {isSelected && <div style={{ width: 8, height: 8, background: '#fff', borderRadius: group.maxSelect === 1 ? '50%' : 2 }} />}
                            </div>
                            <span style={{ fontSize: '0.9rem', fontWeight: isSelected ? 700 : 500 }}>{opt.label}</span>
                          </div>
                          {opt.price > 0 && <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>+₹{opt.price}</span>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--glass-border-dark)' }}>
              <button 
                style={{ width: '100%', padding: 16, background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 14, fontSize: '1rem', fontWeight: 700, cursor: 'pointer' }}
                onClick={() => {
                  // Validate required
                  for (const group of customizationItem.customizations) {
                    if (group.required && (!selectedCustomizations[group.name] || selectedCustomizations[group.name].length === 0)) {
                      toast.error(`Please select ${group.name}`);
                      return;
                    }
                  }
                  
                  // Calculate extra price & format customizations array
                  let extraPrice = 0;
                  const finalCustomizations = [];
                  Object.keys(selectedCustomizations).forEach(groupName => {
                    selectedCustomizations[groupName].forEach(opt => {
                      extraPrice += opt.price;
                      finalCustomizations.push({ name: groupName, selected: opt.label, price: opt.price });
                    });
                  });
                  
                  addToCart(customizationItem, extraPrice, finalCustomizations);
                }}
              >
                Add Item — ₹{(customizationItem.discountPrice > 0 ? customizationItem.discountPrice : customizationItem.price) + Object.values(selectedCustomizations).flat().reduce((sum, opt) => sum + (opt.price || 0), 0)}
              </button>
            </div>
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

