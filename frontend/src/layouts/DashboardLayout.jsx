import { useNavigate, useLocation, NavLink, Outlet } from 'react-router-dom';
import { useAuth, BACKEND_URL } from '../context/AuthContext';
import { useState, useEffect, useRef } from 'react';
import {
  HiOutlineViewGrid, HiOutlineBookOpen, HiOutlineViewBoards, HiOutlineClipboardList,
  HiOutlineUsers, HiOutlineFire, HiOutlineCog, HiOutlineLogout, HiOutlineMenuAlt2,
  HiOutlineX, HiOutlineBell, HiOutlineChartBar, HiOutlineArchive, HiOutlineDocumentText,
  HiOutlineUserGroup, HiOutlineMoon, HiOutlineSun, HiOutlineChevronDown, HiOutlinePlus,
  HiOutlineSpeakerphone, HiOutlineLocationMarker, HiOutlineOfficeBuilding, HiOutlineCheckCircle,
  HiOutlineCheck
} from 'react-icons/hi';
import { useSocket } from '../context/SocketContext';
import toast from 'react-hot-toast';
import { api } from '../services/api';
import { useBranch } from '../context/BranchContext';
import CommandPalette from '../components/CommandPalette';
import LanguageSwitcher from '../components/LanguageSwitcher';
import ProductTour from '../components/ProductTour';
import { readTourPref } from '../utils/tourUtils';
import { Search, ExternalLink, QrCode, HelpCircle } from 'lucide-react';

export default function DashboardLayout() {
  const { user, restaurant, logout } = useAuth();
  const { activeBranch, branches, switchBranch } = useBranch();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showBranchDropdown, setShowBranchDropdown] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const tourCheckedRef = useRef(false);
  const [activeOrderCount, setActiveOrderCount] = useState(0);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
  );

  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('theme') === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  const { socket, isConnected } = useSocket();
  const lastChimeRef = useRef(0);
  const seenToastIdsRef = useRef(new Set());

  const playChimeOnce = () => {
    const now = Date.now();
    if (now - lastChimeRef.current < 1000) return;
    lastChimeRef.current = now;
    try {
      const audio = new Audio('https://actions.google.com/sounds/v1/alarms/dinner_bell_triangle.ogg');
      audio.volume = 0.6;
      audio.play().catch(() => {});
    } catch {}
  };

  const showOnceToast = (id, message, type = 'default', options = {}) => {
    if (!id || seenToastIdsRef.current.has(id)) return;
    seenToastIdsRef.current.add(id);
    if (seenToastIdsRef.current.size > 150) {
      const oldest = seenToastIdsRef.current.values().next().value;
      seenToastIdsRef.current.delete(oldest);
    }
    const toastOpts = { id, duration: 4000, ...options };
    if (type === 'success') toast.success(message, toastOpts);
    else if (type === 'error') toast.error(message, toastOpts);
    else toast(message, toastOpts);
  };

  const loadNotifications = async () => {
    if (user?.role === 'superadmin') return;
    if (!activeBranch?._id) return;
    const res = await api.getNotifications(activeBranch._id);
    if (res.success) {
      setNotifications(res.data);
      setUnreadCount(res.unreadCount);
    }
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setClockText(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }));
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleGlobalShortcut = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette(prev => !prev);
      } else if (e.key === 'Escape') {
        setSidebarOpen(false);
        setShowNotifications(false);
        setShowBranchDropdown(false);
      }
    };
    const handleResize = () => {
      if (window.innerWidth > 1024) setSidebarOpen(false);
    };
    window.addEventListener('keydown', handleGlobalShortcut);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('keydown', handleGlobalShortcut);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  useEffect(() => {
    if (!user || tourCheckedRef.current) return;
    const pref = readTourPref(user);
    if (pref === 'done') {
      tourCheckedRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      tourCheckedRef.current = true;
      setShowTour(true);
    }, 650);
    return () => clearTimeout(timer);
  }, [user]);

  useEffect(() => {
    if (sidebarOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = prev; };
    }
  }, [sidebarOpen]);

  const loadActiveOrderCount = async () => {
    if (!activeBranch?._id || user?.role === 'superadmin') return;
    try {
      const res = user?.role === 'kitchen'
        ? await api.getMyKitchenOrders(activeBranch._id)
        : await api.getOrders(activeBranch._id);
      if (res?.success && Array.isArray(res.data)) {
        let list = res.data;
        if (user?.role === 'waiter') {
          list = list.filter(o =>
            o.createdBy?._id === user._id ||
            o.tableId?.assignedWaiter?._id === user._id ||
            o.tableId?.assignedWaiter === user._id
          );
        }
        const active = list.filter(o => !['completed', 'cancelled'].includes(o.status)).length;
        setActiveOrderCount(active);
      }
    } catch {}
  };

  useEffect(() => { loadActiveOrderCount(); }, [activeBranch, user?.role]);

  useEffect(() => { loadNotifications(); }, [activeBranch]);

  useEffect(() => {
    if (activeBranch) {
      const legacyDefaultColors = ['#ff6b35', '#ea580c', '#c2410c'];
      const customColor = activeBranch.settings?.themeColor;
      if (customColor && !legacyDefaultColors.includes(customColor.toLowerCase())) {
        document.documentElement.style.setProperty('--accent', customColor);
        document.documentElement.style.setProperty('--accent-glow', `${customColor}1a`);
        document.documentElement.style.setProperty('--accent-border', `${customColor}40`);
        document.documentElement.style.setProperty('--accent-gradient', `linear-gradient(135deg, ${customColor}, ${customColor}cc)`);
      } else {
        document.documentElement.style.removeProperty('--accent');
        document.documentElement.style.removeProperty('--accent-glow');
        document.documentElement.style.removeProperty('--accent-border');
        document.documentElement.style.removeProperty('--accent-gradient');
      }

      if (activeBranch.settings?.fontFamily) {
        document.documentElement.style.setProperty('--font-body', activeBranch.settings.fontFamily);
        document.documentElement.style.setProperty('--font-heading', activeBranch.settings.fontFamily);
      }

      document.title = `${activeBranch.name || 'Dashboard'} | Admin`;
      if (activeBranch.logo) {
        let link = document.querySelector("link[rel~='icon']");
        if (!link) {
          link = document.createElement('link');
          link.rel = 'icon';
          document.head.appendChild(link);
        }
        link.href = activeBranch.logo.startsWith('http') ? activeBranch.logo : `${BACKEND_URL}${activeBranch.logo}`;
      }
    }
  }, [activeBranch]);

  useEffect(() => {
    if (!socket) return;

    const handleNotification = (data) => {
      if (!data) return;
      if (data.targetRoles && !data.targetRoles.includes(user?.role) && user?.role !== 'owner') return;
      if (['waiter', 'kitchen'].includes(user?.role) && data.type === 'order') return;

      setNotifications(prev => {
        if (data._id && prev.some(n => String(n._id) === String(data._id))) return prev;
        return [data, ...prev];
      });
      setUnreadCount(prev => prev + 1);

      // Order creation & ready alerts are already toasted once by handleNewOrder / handleOrderUpdate
      // Only show toast here for non-order notifications (payments, low-stock alerts, system)
      if (data.type !== 'order') {
        const icon = data.type === 'payment' ? '💳' : data.type === 'alert' ? '⚠️' : '🔔';
        showOnceToast(`notif-${data._id || data.message}`, data.message, 'default', { icon });
      }
    };

    const handleNewOrder = (data) => {
      if (!data?._id) return;
      let isMyOrder = false;
      const orderNum = data.orderNumber ? (String(data.orderNumber).startsWith('ORD-') ? data.orderNumber : `#${data.orderNumber}`) : '';
      const custName = data?.customerInfo?.name || data?.customerId?.name || 'Walk-in';

      if (['owner', 'manager'].includes(user?.role)) {
        isMyOrder = true;
        showOnceToast(`order-${data._id}`, `New Order ${orderNum} · ${custName}`, 'success');
      } else if (user?.role === 'kitchen') {
        const assignedId = data?.assignedTo?._id || data?.assignedTo;
        if (assignedId && String(assignedId) === String(user?._id)) {
          isMyOrder = true;
          showOnceToast(`order-${data._id}`, `New Kitchen Ticket ${orderNum}`, 'success');
        }
      } else if (user?.role === 'waiter' || user?.role === 'staff') {
        const waiterId = data?.tableId?.assignedWaiter?._id || data?.tableId?.assignedWaiter || data?.createdBy?._id || data?.createdBy;
        if (waiterId && String(waiterId) === String(user?._id)) {
          isMyOrder = true;
          showOnceToast(`order-${data._id}`, `New Order for Table ${data?.tableId?.tableNumber || '?'}`, 'success');
        }
      }

      if (isMyOrder) playChimeOnce();
      loadActiveOrderCount();
    };

    const handleOrderUpdate = (data) => {
      if (data?.status === 'ready' && !['kitchen', 'superadmin'].includes(user?.role)) {
        const orderNum = data.orderNumber ? (String(data.orderNumber).startsWith('ORD-') ? data.orderNumber : `#${data.orderNumber}`) : '';
        const custName = data?.customerInfo?.name || data?.customerId?.name || 'Walk-in';
        showOnceToast(`ready-${data.orderId}`, `Order ${orderNum} (${custName}) is Ready!`, 'success');
        playChimeOnce();
      }
      loadActiveOrderCount();
    };

    socket.on('notification', handleNotification);
    socket.on('newOrder', handleNewOrder);
    socket.on('orderUpdate', handleOrderUpdate);

    return () => {
      socket.off('notification', handleNotification);
      socket.off('newOrder', handleNewOrder);
      socket.off('orderUpdate', handleOrderUpdate);
    };
  }, [socket, user, activeBranch?._id]);

  const handleMarkRead = async (id, link) => {
    await api.markNotificationRead(id);
    setNotifications(prev => prev.map(n => n._id === id ? { ...n, readBy: [...n.readBy, user._id] } : n));
    setUnreadCount(prev => Math.max(0, prev - 1));
    if (link) {
      setShowNotifications(false);
      navigate(link);
    }
  };

  const handleMarkAllRead = async () => {
    if (!activeBranch?._id) return;
    await api.markAllNotificationsRead(activeBranch._id);
    setNotifications(prev => prev.map(n => ({ ...n, readBy: [...n.readBy, user._id] })));
    setUnreadCount(0);
  };

  const handleLogout = () => { logout(); navigate('/login'); };

  let navItems = [];
  if (user?.role === 'superadmin') {
    navItems = [{
      section: 'Platform',
      items: [
        { path: '/admin', icon: <HiOutlineViewGrid />, label: 'All Restaurants' },
        { path: '/admin/plans', icon: <HiOutlineCog />, label: 'Subscription Plans' }
      ]
    }];
  } else if (user?.role === 'staff' || user?.role === 'kitchen') {
    navItems = [{
      section: 'Kitchen',
      items: [
        { path: '/kitchen', icon: <HiOutlineFire />, label: 'My Orders (KDS)' }
      ]
    }];
  } else if (user?.role === 'waiter') {
    navItems = [{
      section: 'Service',
      items: [
        { path: '/tables', icon: <HiOutlineViewBoards />, label: 'Tables' },
        { path: '/orders', icon: <HiOutlineClipboardList />, label: 'My Orders' },
        { path: '/menu', icon: <HiOutlineBookOpen />, label: 'Menu' }
      ]
    }];
  } else {
    navItems = [
      {
        section: 'Operations',
        items: [
          { path: '/dashboard', icon: <HiOutlineViewGrid />, label: 'Dashboard' },
          { path: '/orders', icon: <HiOutlineClipboardList />, label: 'Live Orders' },
          { path: '/kitchen', icon: <HiOutlineFire />, label: 'Kitchen Display' },
          { path: '/kitchen-board', icon: <HiOutlineUserGroup />, label: 'Kitchen Board' },
        ]
      },
      {
        section: 'Management',
        items: [
          { path: '/menu', icon: <HiOutlineBookOpen />, label: 'Menu' },
          { path: '/tables', icon: <HiOutlineViewBoards />, label: 'Tables' },
          { path: '/staff', icon: <HiOutlineUsers />, label: 'Staff' },
          { path: '/inventory', icon: <HiOutlineArchive />, label: 'Inventory' },
          { path: '/invoices', icon: <HiOutlineDocumentText />, label: 'Direct Billing' },
        ]
      },
      {
        section: 'Insights & Growth',
        items: [
          { path: '/history', icon: <HiOutlineArchive />, label: 'Order History' },
          { path: '/analytics', icon: <HiOutlineChartBar />, label: 'Analytics' },
          { path: '/expenses', icon: <HiOutlineDocumentText />, label: 'Expenses' },
          { path: '/crm', icon: <HiOutlineUsers />, label: 'Customer CRM' },
          { path: '/marketing', icon: <HiOutlineSpeakerphone />, label: 'Marketing Hub' },
        ]
      },
      {
        section: 'System',
        items: [
          { path: '/settings', icon: <HiOutlineCog />, label: 'Settings' },
        ]
      },
    ];

    const currentPlan = activeBranch?.subscription?.plan || 'basic';
    navItems = navItems.map(section => {
      let filteredItems = section.items;
      if (currentPlan === 'basic') {
        filteredItems = filteredItems.filter(item =>
          !['/kitchen', '/kitchen-board', '/analytics'].includes(item.path)
        );
      }
      return { ...section, items: filteredItems };
    }).filter(section => section.items.length > 0);
  }

  const brandLogo = activeBranch?.logo || restaurant?.logo;
  const brandName = activeBranch?.name || restaurant?.name || 'RestoOS';

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div
          className="modal-overlay"
          style={{ zIndex: 99, background: 'rgba(15, 23, 42, 0.45)' }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          {brandLogo ? (
            <img
              src={brandLogo.startsWith('http') ? brandLogo : `${BACKEND_URL}${brandLogo}`}
              alt="Logo"
              className="sidebar-logo-img"
            />
          ) : (
            <div className="sidebar-logo notranslate" translate="no">{brandName.charAt(0).toUpperCase()}</div>
          )}
          <div className="sidebar-brand-wrap">
            <div className="sidebar-brand">{brandName}</div>
            <div className="sidebar-sub">{user?.role || 'Admin'}</div>
          </div>
          <button
            className="btn-icon sm"
            onClick={() => setSidebarOpen(false)}
            style={{ display: sidebarOpen ? 'inline-flex' : 'none' }}
            aria-label="Close navigation"
          >
            <HiOutlineX size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map(section => (
            <div
              className="nav-section"
              key={section.section}
              data-tour={`nav-section-${section.section.toLowerCase()}`}
            >
              <div className="nav-section-title">{section.section}</div>
              {section.items.map(item => {
                const showLiveBadge =
                  activeOrderCount > 0 &&
                  ['/orders', '/kitchen'].includes(item.path);
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/admin'}
                    data-tour={`nav-item-${item.path}`}
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <span className="nav-icon">{item.icon}</span>
                    <span className="nav-item-label">{item.label}</span>
                    {showLiveBadge && (
                      <span className="nav-badge" title={`${activeOrderCount} active orders`}>
                        {activeOrderCount > 99 ? '99+' : activeOrderCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          {activeBranch?.slug && ['owner', 'manager'].includes(user?.role) && (
            <a
              href={`/menu/${activeBranch.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="sidebar-qr-link"
              data-tour="qr-menu-link"
              title="Preview live guest QR menu"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <QrCode size={14} /> View Live QR Menu
              </span>
              <ExternalLink size={12} style={{ opacity: 0.75 }} />
            </a>
          )}
          <div className="sidebar-user" data-tour="user-profile">
            <div className="sidebar-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="truncate" style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--sidebar-text)' }}>
                {user?.name}
              </div>
              <div className="truncate" style={{ fontSize: '0.72rem', color: 'var(--sidebar-text-muted)' }}>
                {user?.email}
              </div>
            </div>
            <button
              className="btn-icon sm"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
            >
              <HiOutlineLogout size={17} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="top-bar">
          <div className="topbar-left">
            <button
              className="btn-icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              style={{ display: 'none' }}
              id="mobile-menu-btn"
              aria-label="Toggle navigation"
            >
              {sidebarOpen ? <HiOutlineX size={20} /> : <HiOutlineMenuAlt2 size={20} />}
            </button>

            {user?.role === 'owner' ? (
              <div style={{ position: 'relative', minWidth: 0, maxWidth: '100%' }} data-tour="branch-switcher">
                <button
                  onClick={() => setShowBranchDropdown(!showBranchDropdown)}
                  className="topbar-branch-btn"
                  style={{
                    border: `1px solid ${showBranchDropdown ? 'var(--accent)' : 'var(--border-default)'}`,
                    boxShadow: showBranchDropdown ? '0 0 0 3px var(--accent-glow)' : 'var(--shadow-xs)',
                  }}
                >
                  <span style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                    {activeBranch?.isHQ ? <HiOutlineOfficeBuilding size={16} /> : <HiOutlineLocationMarker size={16} />}
                  </span>
                  <span className="truncate">
                    {activeBranch ? (activeBranch.isHQ ? `HQ · ${activeBranch.name}` : activeBranch.name) : 'Select Branch'}
                  </span>
                  <HiOutlineChevronDown
                    size={15}
                    style={{
                      marginLeft: 2, color: 'var(--text-muted)', flexShrink: 0,
                      transform: showBranchDropdown ? 'rotate(180deg)' : 'rotate(0)',
                      transition: 'transform var(--transition-fast)'
                    }}
                  />
                </button>

                {showBranchDropdown && (
                  <>
                    <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={() => setShowBranchDropdown(false)} />
                    <div
                      className="animate-slideDown branch-dropdown-panel"
                      style={{
                        background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)',
                        zIndex: 100, overflow: 'hidden', display: 'flex', flexDirection: 'column',
                        maxHeight: '60dvh'
                      }}
                    >
                      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-tertiary)' }}>
                        <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                          Switch Outlet
                        </span>
                      </div>
                      <div style={{ overflowY: 'auto', padding: 6 }}>
                        {branches?.map(b => {
                          const isActive = activeBranch?._id === b._id;
                          return (
                            <button
                              key={b._id}
                              onClick={() => { switchBranch(b._id); setShowBranchDropdown(false); }}
                              style={{
                                display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                                padding: '9px 10px', borderRadius: 'var(--radius-xs)',
                                background: isActive ? 'var(--accent-glow)' : 'transparent',
                                border: 'none', cursor: 'pointer', textAlign: 'left',
                                color: isActive ? 'var(--accent)' : 'var(--text-primary)',
                                transition: 'background var(--transition-fast)'
                              }}
                              onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'var(--bg-hover)'; }}
                              onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}
                            >
                              {b.isHQ ? <HiOutlineOfficeBuilding size={16} /> : <HiOutlineLocationMarker size={16} />}
                              <span className="truncate" style={{ fontWeight: isActive ? 600 : 500, fontSize: '0.86rem', flex: 1 }}>
                                {b.isHQ ? 'HQ · ' : ''}{b.name}
                              </span>
                              {isActive && <HiOutlineCheck size={15} />}
                            </button>
                          );
                        })}
                      </div>
                      <div style={{ padding: 6, borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-tertiary)' }}>
                        <button
                          onClick={() => {
                            setShowBranchDropdown(false);
                            navigate('/settings');
                            setTimeout(() => window.dispatchEvent(new CustomEvent('open-branches')), 100);
                          }}
                          className="btn btn-secondary btn-sm"
                          style={{ width: '100%' }}
                        >
                          <HiOutlinePlus size={14} /> Add New Branch
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              user?.role !== 'superadmin' && (
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  background: 'var(--bg-tertiary)', padding: '6px 12px',
                  borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)',
                  fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)',
                  minWidth: 0, maxWidth: '100%'
                }}>
                  {activeBranch?.isHQ
                    ? <HiOutlineOfficeBuilding size={16} className="text-accent" style={{ flexShrink: 0 }} />
                    : <HiOutlineLocationMarker size={16} className="text-accent" style={{ flexShrink: 0 }} />}
                  <span className="truncate">{activeBranch?.name || restaurant?.name}</span>
                </div>
              )
            )}
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="topbar-cmd-trigger"
              data-tour="cmd-trigger"
              onClick={() => setShowCommandPalette(true)}
              title="Quick jump (Ctrl+K)"
              aria-label="Open command palette"
            >
              <Search size={14} />
              <span className="topbar-cmd-text">Quick jump...</span>
              <kbd className="cmd-kbd sm notranslate" translate="no">Ctrl K</kbd>
            </button>
            <span className="topbar-clock notranslate" translate="no" title="Local service time">{clockText}</span>
            {user?.role !== 'superadmin' && (
              <span
                className="topbar-live-pill"
                data-tour="live-status"
                title={isConnected ? 'Real-time updates active' : 'Reconnecting to server...'}
                style={{ color: isConnected ? 'var(--text-muted)' : 'var(--warning)' }}
              >
                <span style={{
                  width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
                  background: isConnected ? '#16a34a' : 'var(--warning)',
                  animation: isConnected ? 'none' : 'pulse 1.5s infinite'
                }} />
                <span className="topbar-live-text">{isConnected ? 'Live' : 'Syncing'}</span>
              </span>
            )}
            {activeBranch?.subscription?.plan && user?.role !== 'superadmin' && (
              <span className="badge badge-neutral topbar-plan-badge" style={{ textTransform: 'capitalize' }}>
                {activeBranch.subscription.plan} Plan
              </span>
            )}
            <div data-tour="lang-switcher" style={{ display: 'inline-flex', flexShrink: 0 }}>
              <LanguageSwitcher />
            </div>
            <button
              type="button"
              className="btn-icon topbar-tour-btn"
              data-tour="tour-replay"
              onClick={() => setShowTour(true)}
              title="Take product tour"
              aria-label="Take product tour"
            >
              <HelpCircle size={18} />
            </button>
            <button
              className="btn-icon"
              data-tour="theme-toggle"
              onClick={() => setIsDarkMode(!isDarkMode)}
              title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle color theme"
            >
              {isDarkMode ? <HiOutlineSun size={19} /> : <HiOutlineMoon size={19} />}
            </button>
            <button
              className="btn-icon"
              data-tour="notifications"
              style={{ position: 'relative' }}
              onClick={() => setShowNotifications(!showNotifications)}
              title="Notifications"
              aria-label="Notifications"
            >
              <HiOutlineBell size={19} />
              {unreadCount > 0 && (
                <span style={{
                  position: 'absolute', top: 4, right: 4, minWidth: 16, height: 16,
                  padding: '0 4px', background: 'var(--danger)', borderRadius: 999,
                  color: '#fff', fontSize: '0.62rem', display: 'flex', alignItems: 'center',
                  justifyContent: 'center', fontWeight: 700, border: '2px solid var(--bg-secondary)'
                }}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <>
                <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={() => setShowNotifications(false)} />
                <div
                  className="animate-slideDown dropdown-panel-right"
                  style={{
                    background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)',
                    zIndex: 100, overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: '75dvh'
                  }}
                >
                  <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-tertiary)' }}>
                    <h3 style={{ fontSize: '0.9rem', fontWeight: 700, margin: 0 }}>Notifications</h3>
                    {unreadCount > 0 && (
                      <button
                        style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                        onClick={handleMarkAllRead}
                      >
                        <HiOutlineCheckCircle size={14} /> Mark all read
                      </button>
                    )}
                  </div>
                  <div style={{ overflowY: 'auto', flex: 1 }}>
                    {notifications.length === 0 ? (
                      <div style={{ padding: '36px 20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                        You're all caught up
                      </div>
                    ) : (
                      notifications.map(notif => {
                        const isRead = notif.readBy?.includes(user?._id) || notif.readBy?.some(id => id.toString() === user?._id?.toString());
                        return (
                          <div
                            key={notif._id}
                            style={{
                              padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)',
                              background: isRead ? 'transparent' : 'var(--accent-glow)',
                              cursor: 'pointer', display: 'flex', gap: 10, transition: 'background var(--transition-fast)'
                            }}
                            onClick={() => handleMarkRead(notif._id, notif.link)}
                            onMouseEnter={e => { if (isRead) e.currentTarget.style.background = 'var(--bg-hover)'; }}
                            onMouseLeave={e => { if (isRead) e.currentTarget.style.background = 'transparent'; }}
                          >
                            <div style={{
                              width: 7, height: 7, borderRadius: '50%',
                              background: isRead ? 'transparent' : 'var(--accent)',
                              marginTop: 6, flexShrink: 0
                            }} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: '0.85rem', color: isRead ? 'var(--text-secondary)' : 'var(--text-primary)', fontWeight: isRead ? 400 : 600, marginBottom: 3, lineHeight: 1.35 }}>
                                {notif.message}
                              </div>
                              <div className="tabular" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </header>

        <div className="page-content">
          <div key={location.pathname} className="page-transition">
            <Outlet context={{ activeBranch }} />
          </div>
        </div>
      </main>

      <CommandPalette
        open={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        navItems={navItems}
        branches={branches}
        activeBranch={activeBranch}
        onNavigate={(path) => navigate(path)}
        onSwitchBranch={(branchId) => switchBranch(branchId)}
        isDarkMode={isDarkMode}
        onToggleTheme={() => setIsDarkMode(prev => !prev)}
        onLogout={handleLogout}
        onStartTour={() => setShowTour(true)}
        userRole={user?.role}
      />

      <ProductTour
        open={showTour}
        user={user}
        userRole={user?.role}
        onClose={() => setShowTour(false)}
        onSetSidebarOpen={(open) => setSidebarOpen(open)}
        onComplete={(pref) => {
          if (pref === 'done') {
            toast.success('Tour hidden. Replay anytime from ? or Ctrl+K.');
          } else {
            toast.success('Tour will keep showing every time you open RestoOS.');
          }
        }}
      />
    </div>
  );
}
