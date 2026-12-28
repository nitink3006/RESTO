import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { BACKEND_URL } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { useSocket } from '../context/SocketContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Flame, Star, Utensils, X, Check, Info, Download, RefreshCw,
  Tag, Gift, Copy, Armchair, Heart
} from 'lucide-react';
import { generateBillHTML } from '../utils/printUtils';
import MenuSearch from '../components/CustomerMenu/MenuSearch';
import MenuCategorySidebar from '../components/CustomerMenu/MenuCategorySidebar';
import FloatingCart from '../components/CustomerMenu/FloatingCart';
import CheckoutModal from '../components/CustomerMenu/CheckoutModal';
import PaymentActions from '../components/PaymentActions';
import PageLoader from '../components/PageLoader';

export default function CustomerMenu() {
  const { slug } = useParams();
  const navigate = useNavigate();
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
  const [tableIdFromQR, setTableIdFromQR] = useState(null);
  const [scannedTable, setScannedTable] = useState(null);
  const [publicBranches, setPublicBranches] = useState([]);

  useEffect(() => {
    loadRestaurant();
    const params = new URLSearchParams(window.location.search);
    const tableNum = params.get('tableNumber');
    const tid = params.get('tableId');
    if (tableNum) setCustomer(prev => ({ ...prev, tableNumber: tableNum }));
    if (tid) setTableIdFromQR(tid);
  }, [slug]);

  const { socket } = useSocket();

  useEffect(() => {
    if (!restaurant?._id || !socket) return;
    const handleJoin = () => socket.emit('joinRestaurant', restaurant._id);
    handleJoin();
    socket.on('connect', handleJoin);

    const handleTableUpdate = (updatedTable) => {
      api.getAvailableTables(restaurant._id).then(res => { if (res.success) setTables(res.data); });
      if (placedOrder && placedOrder.tableId &&
        (placedOrder.tableId._id === updatedTable?._id || placedOrder.tableId === updatedTable?._id)) {
        refreshOrder(placedOrder._id);
      }
    };
    const handleOrderUpdate = (data) => {
      if (placedOrder && data?.orderId === placedOrder._id) refreshOrder(placedOrder._id);
    };

    socket.off('tableUpdate', handleTableUpdate);
    socket.off('orderUpdate', handleOrderUpdate);
    socket.on('tableUpdate', handleTableUpdate);
    socket.on('orderUpdate', handleOrderUpdate);

    return () => {
      socket.off('connect', handleJoin);
      socket.off('tableUpdate', handleTableUpdate);
      socket.off('orderUpdate', handleOrderUpdate);
      socket.emit('leaveRestaurant', restaurant._id);
    };
  }, [restaurant?._id, placedOrder?._id, socket]);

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
          toast.success(`Welcome back, ${res.data.name}! ${res.data.loyaltyTier || 'Bronze'} Member.`, { duration: 4000 });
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
          const tid = new URLSearchParams(window.location.search).get('tableId');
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
      const legacyDefaultColors = ['#ff6b35', '#ea580c', '#c2410c'];
      const customColor = res.data?.settings?.themeColor;
      if (customColor && !legacyDefaultColors.includes(customColor.toLowerCase())) {
        document.documentElement.style.setProperty('--accent', customColor);
        document.documentElement.style.setProperty('--accent-glow', `${customColor}1a`);
        document.documentElement.style.setProperty('--accent-gradient', `linear-gradient(135deg, ${customColor}, ${customColor}cc)`);
      } else {
        document.documentElement.style.removeProperty('--accent');
        document.documentElement.style.removeProperty('--accent-glow');
        document.documentElement.style.removeProperty('--accent-gradient');
      }
      if (res.data?.settings?.fontFamily) {
        document.documentElement.style.setProperty('--font-body', res.data.settings.fontFamily);
        document.documentElement.style.setProperty('--font-heading', res.data.settings.fontFamily);
      }
      if (res.data?.name) document.title = `${res.data.name} | Menu`;
      if (res.data?.logo) {
        let link = document.querySelector("link[rel~='icon']");
        if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
        link.href = res.data.logo.startsWith('http') ? res.data.logo : `${BACKEND_URL}${res.data.logo}`;
      }
    } catch { toast.error('Restaurant not found'); }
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
    if (window.navigator?.vibrate) window.navigator.vibrate(40);
    const finalPrice = item.discountPrice > 0 ? item.discountPrice : item.price;
    const itemPriceWithCustoms = finalPrice + customPrice;
    const customString = JSON.stringify(customizations);
    const ex = cart.find(c => c.menuItemId === item._id && JSON.stringify(c.customizations || []) === customString);

    if (ex) setCart(cart.map(c => c.menuItemId === item._id && JSON.stringify(c.customizations || []) === customString ? { ...c, quantity: c.quantity + 1 } : c));
    else setCart([...cart, { menuItemId: item._id, name: item.name, price: itemPriceWithCustoms, basePrice: finalPrice, quantity: 1, isVeg: item.isVeg, customizations, preparationTime: item.preparationTime || 15 }]);

    toast.success(`${item.name} added`, { duration: 1100 });

    if (e?.currentTarget) {
      const rect = e.currentTarget.getBoundingClientRect();
      const dot = document.createElement('div');
      Object.assign(dot.style, {
        position: 'fixed', left: `${rect.left + rect.width / 2 - 8}px`, top: `${rect.top + rect.height / 2 - 8}px`,
        width: '16px', height: '16px', background: 'var(--accent)', borderRadius: '50%',
        zIndex: '99999', transition: 'all 0.55s cubic-bezier(0.25, 1, 0.5, 1)', pointerEvents: 'none'
      });
      document.body.appendChild(dot);
      setTimeout(() => {
        const cartBtn = document.getElementById('floating-cart-btn');
        if (cartBtn) {
          const cr = cartBtn.getBoundingClientRect();
          dot.style.left = `${cr.left + cr.width / 2 - 8}px`;
          dot.style.top = `${cr.top + cr.height / 2 - 8}px`;
          dot.style.transform = 'scale(0.2)';
          dot.style.opacity = '0.4';
        } else { dot.style.top = '100vh'; dot.style.opacity = '0'; }
      }, 15);
      setTimeout(() => { if (document.body.contains(dot)) document.body.removeChild(dot); }, 580);
    }

    if (item.pairsWith?.length > 0) {
      setShowRecommendations(item.pairsWith);
      setTimeout(() => setShowRecommendations(null), 5000);
    }
    setCustomizationItem(null);
  };

  const addComboToCart = (combo) => {
    combo.items?.forEach(ci => {
      const mi = ci.menuItemId;
      if (!mi) return;
      const price = combo.comboPrice / combo.items.length;
      setCart(prev => {
        const ex = prev.find(c => c.menuItemId === mi._id);
        if (ex) return prev.map(c => c.menuItemId === mi._id ? { ...c, quantity: c.quantity + (ci.quantity || 1) } : c);
        return [...prev, { menuItemId: mi._id, name: mi.name, price: Math.round(price), quantity: ci.quantity || 1, isVeg: mi.isVeg, isCombo: combo.name, preparationTime: mi.preparationTime || 15 }];
      });
    });
    toast.success(`${combo.name} combo added!`, { duration: 1400 });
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
      if (current.find(o => o.label === option.label)) return { ...prev, [groupName]: current.filter(o => o.label !== option.label) };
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
    if (res.success) { setAppliedPromo(res.data); toast.success('Promo applied!', { id: 'promo-toast' }); }
    else { toast.error(res.message, { id: 'promo-toast' }); setAppliedPromo(null); }
  };

  const handlePlaceOrder = async () => {
    if (!customer.name || !customer.phone) { toast.error('Enter name and phone'); return; }
    setPlacing(true);
    let res;
    if (placedOrder && !['completed', 'cancelled'].includes(placedOrder.status)) {
      res = await api.addItemsToOrder(placedOrder._id, { items: cart });
    } else {
      const tbl = tables.find(t => String(t.tableNumber) === String(customer.tableNumber));
      res = await api.createOrder({
        restaurantId: restaurant._id,
        tableId: tbl?._id || tableIdFromQR || null,
        items: cart, orderType: 'dine-in', source: 'qr-menu',
        customerInfo: { name: customer.name, phone: customer.phone, dob: customer.dob, anniversary: customer.anniversary, marketingOptIn: customer.marketingOptIn },
        couponCode: appliedPromo ? appliedPromo.code : null,
        redeemPoints: useLoyaltyPoints ? Math.min(customer.loyaltyPoints, cartTotal) : 0
      });
    }
    setPlacing(false);
    if (res.success) {
      if (res.sessionToken) {
        sessionStorage.setItem('resto_customer_session_token', res.sessionToken);
      }
      setPlacedOrder(res.data); setCart([]); setAppliedPromo(null); setUseLoyaltyPoints(false);
      setPromoCodeInput(''); setShowCart(false); setView('tracking');
      toast.success(placedOrder ? 'Added to your bill!' : 'Order placed!');
    } else toast.error(res.message || 'Failed');
  };

  const handleStart = async () => {
    if (!customer.name || !customer.phone) { toast.error('Enter name and phone'); return; }
    if (customer.phone.length < 10) { toast.error('Enter valid phone number'); return; }
    if (!customer.tableNumber) { toast.error('Please select a table'); return; }
    const tbl = tables.find(t => String(t.tableNumber) === String(customer.tableNumber));
    const occupyId = tbl?._id || tableIdFromQR;
    if (occupyId) {
      const res = await api.occupyTablePublic(occupyId, { name: customer.name, phone: customer.phone });
      if (res && res.success === false) { toast.error(res.message || 'Table could not be occupied'); return; }
      if (res?.sessionToken) sessionStorage.setItem('resto_customer_session_token', res.sessionToken);
    }
    setView('menu');
  };

  const handleSubmitReview = async () => {
    if (reviewForm.rating === 0) { toast.error('Please select a rating'); return; }
    const formattedItemRatings = Object.entries(reviewForm.itemRatings).map(([menuItemId, rating]) => ({ menuItemId, rating }));
    const res = await api.submitReview(placedOrder._id, { rating: reviewForm.rating, comment: reviewForm.comment, itemRatings: formattedItemRatings });
    if (res.success) { toast.success('Thank you for your feedback!'); refreshOrder(placedOrder._id); }
    else toast.error(res.message || 'Failed to submit review');
  };

  if (loading) return <PageLoader fullscreen label="Loading Menu" sublabel="Fetching fresh dishes..." />;
  if (!restaurant) return <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)', gap: 8 }}><h2>Restaurant not found</h2><p style={{ color: 'var(--text-muted)' }}>Please check your QR code link.</p></div>;

  const pageShellStyle = { minHeight: '100vh', background: 'var(--bg-primary)' };
  const containerStyle = { width: '100%', maxWidth: 680, margin: '0 auto', minHeight: '100vh', background: 'var(--bg-secondary)', borderLeft: '1px solid var(--border-subtle)', borderRight: '1px solid var(--border-subtle)' };

  // ==================== TRACKING VIEW ====================
  if (view === 'tracking' && placedOrder) {
    const statusIndex = ['pending', 'confirmed', 'preparing', 'ready', 'served'].indexOf(placedOrder.status);
    const waiterName = placedOrder.tableId?.assignedWaiter?.name || placedOrder.createdBy?.name;
    const tableNum = placedOrder.tableId?.tableNumber || customer?.tableNumber;

    return (
      <div style={{ ...pageShellStyle, padding: '24px 16px' }}>
        <div className="surface-card animate-slideUp" style={{ maxWidth: 480, margin: '0 auto', padding: '26px 22px' }}>
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <div style={{
              width: 52, height: 52, borderRadius: 14, margin: '0 auto 12px',
              background: placedOrder.status === 'ready' || placedOrder.status === 'served' ? 'var(--success-bg)' : 'var(--accent-glow)',
              color: placedOrder.status === 'ready' || placedOrder.status === 'served' ? 'var(--success)' : 'var(--accent)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              {placedOrder.status === 'ready' || placedOrder.status === 'served' ? <Check size={26} /> : <Flame size={26} />}
            </div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 4 }}>
              {placedOrder.status === 'ready' ? 'Your order is ready!' : placedOrder.status === 'served' ? 'Enjoy your meal!' : placedOrder.status === 'preparing' ? 'Preparing your order' : 'Order Confirmed'}
            </h2>
            <p className="mono" style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              {placedOrder.orderNumber?.startsWith('ORD-') ? placedOrder.orderNumber : `Order #${placedOrder.orderNumber}`}
            </p>
            {placedOrder.estimatedPrepTime > 0 && !['ready', 'served', 'cancelled'].includes(placedOrder.status) && (
              <div className="tabular" style={{ marginTop: 6, fontSize: '0.84rem', fontWeight: 600, color: 'var(--accent)' }}>
                Estimated time: ~{placedOrder.estimatedPrepTime} mins
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
              {tableNum && <span className="badge badge-neutral"><Armchair size={11} /> Table {tableNum}</span>}
              {waiterName && <span className="badge badge-accent">Host: {waiterName.split(' ')[0]}</span>}
            </div>
          </div>

          {/* Step Tracker */}
          <div style={{ position: 'relative', margin: '22px 6px 26px' }}>
            <div style={{ position: 'absolute', top: 14, left: 26, right: 26, height: 3, background: 'var(--border-subtle)', borderRadius: 2 }}>
              <div style={{
                height: '100%', background: 'var(--accent)', borderRadius: 2,
                width: `${Math.min(100, Math.max(0, statusIndex - 1) * 33.33)}%`,
                transition: 'width 0.6s ease'
              }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative', zIndex: 1 }}>
              {['Placed', 'Cooking', 'Ready', 'Served'].map((label, i) => {
                const stepIdx = i + 1;
                const done = statusIndex > stepIdx;
                const active = statusIndex === stepIdx;
                return (
                  <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 58 }}>
                    <div style={{
                      width: 30, height: 30, borderRadius: '50%',
                      background: done || active ? 'var(--accent)' : 'var(--bg-secondary)',
                      border: `2px solid ${done || active ? 'var(--accent)' : 'var(--border-default)'}`,
                      color: done || active ? '#fff' : 'var(--text-muted)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '0.78rem', fontWeight: 700, marginBottom: 6
                    }}>
                      {done ? <Check size={14} strokeWidth={3} /> : i + 1}
                    </div>
                    <span style={{ fontSize: '0.68rem', fontWeight: active || done ? 700 : 500, color: active || done ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Receipt Summary */}
          <div style={{ background: 'var(--bg-tertiary)', borderRadius: 12, padding: 16, border: '1px solid var(--border-subtle)', marginBottom: 16 }}>
            <div style={{ textAlign: 'center', paddingBottom: 12, marginBottom: 12, borderBottom: '1px dashed var(--border-default)' }}>
              <div style={{ fontWeight: 800, fontSize: '0.96rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{restaurant?.name}</div>
              <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>Digital Receipt</div>
            </div>
            {placedOrder.items?.map((it, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: '0.84rem' }}>
                <span>{it.quantity}× {it.name}</span>
                <span className="tabular" style={{ fontWeight: 600 }}>₹{(it.price * it.quantity).toFixed(0)}</span>
              </div>
            ))}
            <div style={{ borderTop: '1px dashed var(--border-default)', marginTop: 12, paddingTop: 10, fontSize: '0.82rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, color: 'var(--text-secondary)' }}><span>Subtotal</span><span className="tabular">₹{placedOrder.subtotal?.toFixed(0)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, color: 'var(--text-secondary)' }}><span>CGST ({taxRate / 2}%)</span><span className="tabular">₹{(placedOrder.taxAmount / 2).toFixed(2)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, color: 'var(--text-secondary)' }}><span>SGST ({taxRate / 2}%)</span><span className="tabular">₹{(placedOrder.taxAmount / 2).toFixed(2)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.1rem', paddingTop: 8, borderTop: '1px solid var(--border-default)' }}>
                <span>Total</span><span className="tabular text-accent">₹{placedOrder.total?.toFixed(0)}</span>
              </div>
            </div>
            <div style={{ textAlign: 'center', marginTop: 12, paddingTop: 10, borderTop: '1px dashed var(--border-default)' }}>
              <span className={`badge ${placedOrder.paymentStatus === 'paid' ? 'badge-success' : 'badge-warning'}`}>
                {placedOrder.paymentStatus === 'paid' ? `PAID · ${(placedOrder.paymentMethod || 'CASH').toUpperCase()}` : 'PAYMENT PENDING'}
              </span>
            </div>
          </div>

          <button
            className="btn btn-secondary"
            style={{ width: '100%', marginBottom: 14 }}
            onClick={() => {
              try {
                const html = generateBillHTML(placedOrder, restaurant);
                const w = window.open('', '_blank', 'width=500,height=700');
                if (w) { w.document.write(html); w.document.close(); }
                else toast.error('Popup blocked! Allow popups to download invoice.');
              } catch (err) { toast.error('Error: ' + err.message); }
            }}
          >
            <Download size={16} /> Download Invoice
          </button>

          {placedOrder.paymentStatus !== 'paid' && (
            <div style={{ padding: 14, background: 'var(--bg-tertiary)', borderRadius: 12, border: '1px solid var(--border-subtle)', marginBottom: 14 }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 10, textAlign: 'center' }}>
                Complete Your Payment
              </div>
              <PaymentActions
                order={placedOrder}
                restaurant={restaurant}
                mode="guest"
                prefill={{ name: customer.name, contact: customer.phone }}
                onComplete={(updated) => setPlacedOrder(updated)}
              />
            </div>
          )}

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => refreshOrder(placedOrder._id)}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => { setPlacedOrder(null); setView('menu'); }}>
              <Utensils size={15} /> Order More
            </button>
          </div>

          {placedOrder.status === 'completed' && (
            <div style={{ marginTop: 20, padding: 18, background: 'var(--bg-tertiary)', borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, textAlign: 'center', marginBottom: 4 }}>Rate your experience</h3>
              {!placedOrder.feedback?.rating ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
                    {[1, 2, 3, 4, 5].map(star => (
                      <button key={star} onClick={() => setReviewForm({ ...reviewForm, rating: star })} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}>
                        <Star size={26} fill={reviewForm.rating >= star ? '#f59e0b' : 'none'} color={reviewForm.rating >= star ? '#f59e0b' : 'var(--text-muted)'} />
                      </button>
                    ))}
                  </div>
                  <textarea className="input textarea" placeholder="Share what you loved..." value={reviewForm.comment} onChange={e => setReviewForm({ ...reviewForm, comment: e.target.value })} />
                  <button className="btn btn-success" onClick={handleSubmitReview}>Submit Review</button>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '12px 0' }}>
                  <Heart size={32} fill="var(--accent)" color="var(--accent)" style={{ marginBottom: 6 }} />
                  <div style={{ fontWeight: 700 }}>Thank you!</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Received your {placedOrder.feedback.rating}-star rating.</div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== WELCOME VIEW ====================
  if (view === 'welcome') {
    const hasTableFromUrl = new URLSearchParams(window.location.search).get('tableId') || new URLSearchParams(window.location.search).get('tableNumber');
    return (
      <div style={{ ...pageShellStyle, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
        <div className="surface-card animate-slideUp" style={{ width: '100%', maxWidth: 440, padding: '32px 24px', textAlign: 'center' }}>
          {restaurant.logo ? (
            <img
              src={restaurant.logo.startsWith('http') ? restaurant.logo : `${BACKEND_URL}${restaurant.logo}`}
              alt={restaurant.name}
              style={{ width: 72, height: 72, borderRadius: 16, objectFit: 'contain', background: '#fff', padding: 6, margin: '0 auto 14px', border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-sm)' }}
            />
          ) : (
            <div style={{ width: 60, height: 60, borderRadius: 15, background: 'var(--accent-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem', fontWeight: 800, color: '#fff', margin: '0 auto 14px', boxShadow: 'var(--shadow-accent)' }}>
              {restaurant.name?.charAt(0)}
            </div>
          )}
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.025em', marginBottom: 4 }}>{restaurant.name}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginBottom: 24 }}>{restaurant.description || 'Welcome! Enter your details to view the menu.'}</p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, textAlign: 'left' }}>
            <div className="input-group">
              <label>Your Name</label>
              <input className="input" placeholder="Enter your full name" value={customer.name} onChange={e => setCustomer({ ...customer, name: e.target.value })} />
            </div>
            <div className="input-group">
              <label>Phone Number</label>
              <input className="input tabular" type="tel" placeholder="10-digit mobile number" value={customer.phone} onChange={e => setCustomer({ ...customer, phone: e.target.value })} />
            </div>

            {customer.phone.length === 10 && !customer.loyaltyPoints && (
              <div style={{ background: 'var(--accent-glow)', border: '1px solid var(--accent-border)', borderRadius: 12, padding: 14 }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <Gift size={15} /> Unlock Welcome Perks
                </div>
                <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginBottom: 10 }}>Add special dates for birthday & anniversary rewards.</p>
                <div className="grid-2" style={{ gap: 8 }}>
                  <div className="input-group"><label style={{ fontSize: '0.68rem' }}>Birthday</label><input type="date" className="input" style={{ minHeight: 34, fontSize: '0.78rem' }} value={customer.dob} onChange={e => setCustomer({ ...customer, dob: e.target.value })} /></div>
                  <div className="input-group"><label style={{ fontSize: '0.68rem' }}>Anniversary</label><input type="date" className="input" style={{ minHeight: 34, fontSize: '0.78rem' }} value={customer.anniversary} onChange={e => setCustomer({ ...customer, anniversary: e.target.value })} /></div>
                </div>
              </div>
            )}

            {customer.phone.length === 10 && customer.loyaltyPoints > 0 && (
              <div style={{ background: 'var(--warning-bg)', border: '1px solid var(--warning-border)', borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-primary)' }}>{customer.loyaltyTier || 'Bronze'} Member</span>
                  <span className="tabular" style={{ fontWeight: 800, color: 'var(--warning)' }}>{customer.loyaltyPoints} pts</span>
                </div>
                <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Redeem points directly during checkout.</p>
              </div>
            )}

            {!hasTableFromUrl ? (
              <div className="input-group">
                <label>Select Your Table</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))', gap: 8, marginTop: 4 }}>
                  {tables.filter(t => !t.status || t.status === 'available').map(t => {
                    const selected = String(customer.tableNumber) === String(t.tableNumber);
                    return (
                      <button
                        key={t._id}
                        type="button"
                        onClick={() => setCustomer({ ...customer, tableNumber: t.tableNumber })}
                        style={{
                          padding: '10px 6px', borderRadius: 10, cursor: 'pointer',
                          border: `1.5px solid ${selected ? 'var(--accent)' : 'var(--border-default)'}`,
                          background: selected ? 'var(--accent-glow)' : 'var(--bg-tertiary)',
                          color: selected ? 'var(--accent)' : 'var(--text-primary)',
                          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2
                        }}
                      >
                        <span className="tabular" style={{ fontSize: '1.05rem', fontWeight: 800 }}>T-{t.tableNumber}</span>
                        <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>{t.capacity} seats</span>
                      </button>
                    );
                  })}
                </div>
                {tables.filter(t => !t.status || t.status === 'available').length === 0 && (
                  <div style={{ textAlign: 'center', padding: 14, color: 'var(--text-muted)', fontSize: '0.82rem' }}>No tables currently available</div>
                )}
              </div>
            ) : (
              <div style={{ padding: '12px 14px', background: 'var(--bg-tertiary)', borderRadius: 10, border: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Assigned Table</span>
                <span className="tabular" style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--accent)' }}>Table {customer.tableNumber}</span>
              </div>
            )}

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, cursor: 'pointer', fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              <input type="checkbox" checked={customer.marketingOptIn} onChange={e => setCustomer({ ...customer, marketingOptIn: e.target.checked })} style={{ width: 16, height: 16, accentColor: 'var(--accent)', marginTop: 2 }} />
              I agree to receive exclusive offers and order updates via SMS.
            </label>

            <button className="btn btn-primary btn-lg" style={{ width: '100%', marginTop: 4 }} onClick={handleStart}>
              <Utensils size={17} /> View Menu & Order
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== MENU VIEW ====================
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const timeFilteredMenu = menu.filter(c => {
    if (!c.availableFrom && !c.availableTo) return true;
    let fromMin = 0, toMin = 24 * 60;
    if (c.availableFrom) { const [h, m] = c.availableFrom.split(':').map(Number); fromMin = h * 60 + m; }
    if (c.availableTo) { const [h, m] = c.availableTo.split(':').map(Number); toMin = h * 60 + m; }
    return currentMinutes >= fromMin && currentMinutes <= toMin;
  });

  const filtered = timeFilteredMenu.map(c => ({
    ...c,
    items: (c.items || []).filter(it => (!vegOnly || it.isVeg) && (!nonVegOnly || !it.isVeg) && (!searchQuery || it.name.toLowerCase().includes(searchQuery.toLowerCase())))
  }));

  const currentTable = scannedTable || tables.find(t => String(t.tableNumber) === String(customer.tableNumber)) || tables.find(t => t._id === tableIdFromQR);
  const assignedWaiterName = currentTable?.assignedWaiter?.name || currentTable?.assignedWaiter;

  return (
    <div style={pageShellStyle}>
      <div style={containerStyle}>
        {/* Sticky Header */}
        <header style={{
          padding: '11px 16px', height: 62,
          background: 'var(--bg-topbar)', backdropFilter: 'blur(12px)',
          borderBottom: '1px solid var(--border-subtle)',
          position: 'sticky', top: 0, zIndex: 50,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            {restaurant.logo ? (
              <img src={restaurant.logo.startsWith('http') ? restaurant.logo : `${BACKEND_URL}${restaurant.logo}`} alt="Logo" style={{ width: 36, height: 36, borderRadius: 9, objectFit: 'contain', background: '#fff', padding: 2, border: '1px solid var(--border-subtle)', flexShrink: 0 }} />
            ) : (
              <div style={{ width: 36, height: 36, borderRadius: 9, background: 'var(--accent-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#fff', flexShrink: 0 }}>
                {restaurant.name?.charAt(0)}
              </div>
            )}
            <div style={{ minWidth: 0 }}>
              <div className="truncate" style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>{restaurant.name}</div>
              <div className="truncate" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                {customer.name} · Table {customer.tableNumber}{assignedWaiterName ? ` · Host: ${assignedWaiterName.split(' ')[0]}` : ''}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            {publicBranches && publicBranches.length > 1 && (
              <div style={{ position: 'relative' }}>
                <select
                  value={restaurant.slug}
                  onChange={e => navigate(`/menu/${e.target.value}`)}
                  className="select"
                  style={{ height: 32, minHeight: 32, padding: '0 26px 0 10px', fontSize: '0.76rem', width: 'auto' }}
                >
                  {publicBranches.map(b => <option key={b._id} value={b.slug}>{b.name}</option>)}
                </select>
              </div>
            )}
            {customer.loyaltyPoints > 0 && (
              <span className="badge badge-warning tabular">
                <Star size={11} fill="currentColor" /> {customer.loyaltyPoints} pts
              </span>
            )}
          </div>
        </header>

        <MenuSearch
          searchQuery={searchQuery} setSearchQuery={setSearchQuery}
          vegOnly={vegOnly} setVegOnly={setVegOnly}
          nonVegOnly={nonVegOnly} setNonVegOnly={setNonVegOnly}
        />

        <MenuCategorySidebar filtered={filtered} activeCategory={activeCategory} setActiveCategory={setActiveCategory} />

        {/* Highlights Carousel */}
        {!searchQuery && (mealOfDay.length > 0 || combos.length > 0 || coupons.length > 0) && (
          <div style={{ padding: '16px 0 8px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-primary)' }}>
            <div style={{ padding: '0 16px', marginBottom: 12 }}>
              <h2 style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--text-primary)' }}>Featured Offers & Specials</h2>
            </div>
            <div style={{ display: 'flex', gap: 12, overflowX: 'auto', padding: '0 16px 14px', scrollbarWidth: 'none' }}>
              {coupons.map(coupon => (
                <div key={`cp_${coupon._id}`} className="surface-card" style={{ minWidth: 215, padding: 14, flexShrink: 0, borderLeft: '3px solid var(--info)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span className="badge badge-info" style={{ width: 'fit-content' }}><Tag size={10} /> Offer</span>
                  <div className="tabular" style={{ fontSize: '1.2rem', fontWeight: 800 }}>{coupon.discountType === 'percentage' ? `${coupon.discountValue}% OFF` : `₹${coupon.discountValue} OFF`}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{coupon.minOrderValue > 0 ? `Min order ₹${coupon.minOrderValue}` : 'No minimum order'}</div>
                  <div style={{ marginTop: 'auto', paddingTop: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed var(--border-default)' }}>
                    <span className="mono" style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--info)' }}>{coupon.code}</span>
                    <button onClick={() => { navigator.clipboard.writeText(coupon.code); toast.success(`Copied ${coupon.code}`); }} style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 700, fontSize: '0.74rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <Copy size={12} /> Copy
                    </button>
                  </div>
                </div>
              ))}

              {mealOfDay.map(item => {
                const ci = cart.find(c => c.menuItemId === item._id);
                return (
                  <div key={`sp_${item._id}`} className="surface-card" style={{ minWidth: 240, overflow: 'hidden', flexShrink: 0, display: 'flex', flexDirection: 'column' }}>
                    {item.image && (
                      <div style={{ height: 112, position: 'relative', background: 'var(--bg-tertiary)' }}>
                        <img src={item.image.startsWith('http') ? item.image : `${BACKEND_URL}${item.image}`} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <span className="badge" style={{ position: 'absolute', top: 8, left: 8, background: 'rgba(12,35,26,0.88)', color: '#ecc976', border: '1px solid rgba(200,155,60,0.3)' }}>Special</span>
                      </div>
                    )}
                    <div style={{ padding: 12, flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.9rem' }}>
                        <span className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 12, height: 12 }} />
                        <span className="truncate">{item.name}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                        <span className="tabular" style={{ fontWeight: 800 }}>₹{item.discountPrice > 0 ? item.discountPrice : item.price}</span>
                        {!ci ? (
                          <button className="btn btn-primary btn-sm" style={{ height: 28, padding: '0 14px' }} onClick={e => handleAddToCartClick(e, item)}>ADD</button>
                        ) : <span className="badge badge-success"><Check size={12} /> Added</span>}
                      </div>
                    </div>
                  </div>
                );
              })}

              {combos.map(combo => {
                const comboAdded = cart.some(c => c.isCombo === combo.name);
                return (
                  <div key={`co_${combo._id}`} className="surface-card" style={{ minWidth: 240, padding: 14, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>{combo.name}</span>
                      <span className="badge badge-accent">Combo</span>
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{combo.items?.map(ci => ci.menuItemId?.name).filter(Boolean).join(' · ')}</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 6 }}>
                      <div>
                        <span className="tabular" style={{ fontWeight: 800, fontSize: '0.98rem' }}>₹{combo.comboPrice}</span>
                        <span className="tabular" style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textDecoration: 'line-through', marginLeft: 6 }}>₹{combo.originalPrice}</span>
                      </div>
                      {!comboAdded ? (
                        <button className="btn btn-secondary btn-sm" style={{ height: 28, borderColor: 'var(--accent)', color: 'var(--accent)' }} onClick={() => addComboToCart(combo)}>ADD</button>
                      ) : <span className="badge badge-success"><Check size={12} /> Added</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Menu Items */}
        <div style={{ paddingBottom: 110 }}>
          {filtered.filter(c => !activeCategory || c._id === activeCategory).map(cat => (
            <div key={cat._id} id={`cat_${cat._id}`}>
              {cat.items.map(item => {
                const ciIndex = cart.findIndex(c => c.menuItemId === item._id);
                const ci = ciIndex >= 0 ? cart[ciIndex] : null;
                return (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                    key={item._id}
                    style={{ display: 'flex', gap: 14, padding: '16px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-secondary)', alignItems: 'center' }}
                  >
                    {item.image && (
                      <div style={{ width: 84, height: 84, borderRadius: 12, overflow: 'hidden', flexShrink: 0, background: 'var(--bg-tertiary)', position: 'relative' }}>
                        <img src={item.image.startsWith('http') ? item.image : `${BACKEND_URL}${item.image}`} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        {item.isBestseller && <span className="badge" style={{ position: 'absolute', top: 4, left: 4, background: 'rgba(15,23,42,0.8)', color: '#fbbf24', border: 'none', fontSize: '0.58rem', padding: '2px 5px' }}>Best</span>}
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3, flexWrap: 'wrap' }}>
                        <span className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 13, height: 13 }} />
                        <span style={{ fontSize: '0.94rem', fontWeight: 700, color: 'var(--text-primary)' }}>{item.name}</span>
                        {item.isNew && <span className="badge badge-info" style={{ fontSize: '0.6rem', padding: '1px 5px' }}>New</span>}
                      </div>
                      {item.description && <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 5, lineHeight: 1.35 }}>{item.description}</p>}
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                        <span className="tabular" style={{ fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-primary)' }}>₹{item.discountPrice > 0 ? item.discountPrice : item.price}</span>
                        {item.discountPrice > 0 && <span className="tabular" style={{ fontSize: '0.76rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>₹{item.price}</span>}
                        {item.calories > 0 && <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{item.calories} kcal</span>}
                      </div>
                      {(item.tags?.length > 0 || item.customizations?.length > 0) && (
                        <div style={{ display: 'flex', gap: 4, marginTop: 5, flexWrap: 'wrap' }}>
                          {item.tags?.map(t => <span key={t} className="badge badge-accent" style={{ fontSize: '0.62rem', padding: '1px 6px' }}>{t}</span>)}
                          {item.customizations?.length > 0 && <span className="badge badge-info" style={{ fontSize: '0.62rem', padding: '1px 6px' }}>Customizable</span>}
                        </div>
                      )}
                    </div>
                    <div style={{ flexShrink: 0 }}>
                      {ci && (!item.customizations || item.customizations.length === 0) ? (
                        <div style={{ display: 'flex', alignItems: 'center', border: '1.5px solid var(--accent)', borderRadius: 8, overflow: 'hidden', background: 'var(--bg-secondary)' }}>
                          <button style={{ width: 28, height: 30, border: 'none', background: 'var(--accent-glow)', cursor: 'pointer', fontWeight: 700, color: 'var(--accent)' }} onClick={() => updateQty(ciIndex, -1)}>−</button>
                          <span className="tabular" style={{ width: 24, textAlign: 'center', fontWeight: 700, color: 'var(--accent)', fontSize: '0.86rem' }}>{ci.quantity}</span>
                          <button style={{ width: 28, height: 30, border: 'none', background: 'var(--accent-glow)', cursor: 'pointer', fontWeight: 700, color: 'var(--accent)' }} onClick={() => updateQty(ciIndex, 1)}>+</button>
                        </div>
                      ) : (
                        <button className="btn btn-secondary btn-sm" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', minWidth: 72 }} onClick={e => handleAddToCartClick(e, item)}>
                          {item.customizations?.length > 0 && ci ? 'ADD +' : 'ADD'}
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Recommendations Toast */}
        {showRecommendations && (
          <div style={{ position: 'fixed', bottom: cartCount > 0 ? 84 : 14, left: 14, right: 14, maxWidth: 648, margin: '0 auto', background: 'var(--bg-secondary)', borderRadius: 12, padding: 12, boxShadow: 'var(--shadow-lg)', border: '1px solid var(--border-subtle)', zIndex: 95 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 5 }}><Info size={13} /> Goes well with</span>
              <button className="btn-icon sm" style={{ width: 22, height: 22 }} onClick={() => setShowRecommendations(null)}><X size={14} /></button>
            </div>
            <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
              {showRecommendations.map(rec => (
                <button key={rec._id} className="btn btn-secondary btn-sm" onClick={e => handleAddToCartClick(e, rec)}>
                  <span className={`veg-indicator ${rec.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 11, height: 11 }} />
                  {rec.name} <span className="tabular text-accent">+₹{rec.price}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <FloatingCart cartCount={cartCount} cartTotal={cartTotal} setShowCart={setShowCart} />

      <AnimatePresence>
        {showCart && (
          <CheckoutModal
            showCart={showCart} setShowCart={setShowCart} cart={cart} cartTotal={cartTotal}
            taxRate={taxRate} updateQty={updateQty} appliedPromo={appliedPromo}
            setAppliedPromo={setAppliedPromo} promoCodeInput={promoCodeInput}
            setPromoCodeInput={setPromoCodeInput} handleApplyPromo={handleApplyPromo}
            coupons={coupons} customer={customer} useLoyaltyPoints={useLoyaltyPoints}
            setUseLoyaltyPoints={setUseLoyaltyPoints} handlePlaceOrder={handlePlaceOrder} placing={placing}
          />
        )}
      </AnimatePresence>

      {/* Customization Bottom Sheet */}
      {customizationItem && (
        <div className="modal-overlay" style={{ alignItems: 'flex-end', padding: 0 }} onClick={() => setCustomizationItem(null)}>
          <div style={{ background: 'var(--bg-secondary)', width: '100%', maxWidth: 520, maxHeight: '85vh', borderRadius: '20px 20px 0 0', padding: '22px 20px 26px', display: 'flex', flexDirection: 'column', border: '1px solid var(--border-subtle)' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header" style={{ marginBottom: 14 }}>
              <div>
                <h3 className="modal-title">{customizationItem.name}</h3>
                <div className="tabular text-accent" style={{ fontSize: '0.9rem', fontWeight: 700, marginTop: 2 }}>
                  ₹{customizationItem.discountPrice > 0 ? customizationItem.discountPrice : customizationItem.price}
                </div>
              </div>
              <button className="btn-icon sm" onClick={() => setCustomizationItem(null)}><X size={18} /></button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', paddingRight: 4 }}>
              {customizationItem.customizations.map(group => (
                <div key={group.name} style={{ marginBottom: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{group.name}</div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {group.required ? 'Required' : 'Optional'} · Up to {group.maxSelect}
                      </div>
                    </div>
                    {group.required && <span className="badge badge-warning">Required</span>}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {group.options.map(opt => {
                      const isSelected = selectedCustomizations[group.name]?.some(o => o.label === opt.label);
                      return (
                        <div
                          key={opt.label}
                          onClick={() => toggleCustomization(group.name, opt, group.maxSelect, group.maxSelect === 1)}
                          style={{
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            padding: '11px 14px', borderRadius: 10, cursor: 'pointer',
                            border: `1.5px solid ${isSelected ? 'var(--accent)' : 'var(--border-subtle)'}`,
                            background: isSelected ? 'var(--accent-glow)' : 'var(--bg-tertiary)'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{ width: 17, height: 17, borderRadius: group.maxSelect === 1 ? '50%' : 4, border: `2px solid ${isSelected ? 'var(--accent)' : 'var(--border-strong)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', background: isSelected ? 'var(--accent)' : 'transparent' }}>
                              {isSelected && <div style={{ width: 7, height: 7, background: '#fff', borderRadius: group.maxSelect === 1 ? '50%' : 1 }} />}
                            </div>
                            <span style={{ fontSize: '0.88rem', fontWeight: isSelected ? 600 : 500 }}>{opt.label}</span>
                          </div>
                          {opt.price > 0 && <span className="tabular" style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>+₹{opt.price}</span>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <button
              className="btn btn-primary btn-lg"
              style={{ width: '100%', marginTop: 14 }}
              onClick={() => {
                for (const group of customizationItem.customizations) {
                  if (group.required && !selectedCustomizations[group.name]?.length) { toast.error(`Please select ${group.name}`); return; }
                }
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
              Add Item · ₹{(customizationItem.discountPrice > 0 ? customizationItem.discountPrice : customizationItem.price) + Object.values(selectedCustomizations).flat().reduce((sum, opt) => sum + (opt.price || 0), 0)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
