import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState, useEffect } from 'react';
import { HiOutlineViewGrid, HiOutlineBookOpen, HiOutlineViewBoards, HiOutlineClipboardList, HiOutlineUsers, HiOutlineFire, HiOutlineCog, HiOutlineLogout, HiOutlineMenuAlt2, HiOutlineX, HiOutlineBell, HiOutlineChartBar, HiOutlineArchive, HiOutlineDocumentText, HiOutlineUserGroup, HiOutlineMoon, HiOutlineSun, HiOutlineChevronDown, HiOutlinePlus, HiOutlineSpeakerphone } from 'react-icons/hi';
import { useSocket } from '../context/SocketContext';
import toast from 'react-hot-toast';

import { api } from '../services/api';
import { useBranch } from '../context/BranchContext';
import { HiOutlineLocationMarker, HiOutlineOfficeBuilding, HiOutlineCheckCircle } from 'react-icons/hi';

export default function DashboardLayout() {
  const { user, restaurant, logout } = useAuth();
  const { activeBranch, branches, switchBranch } = useBranch();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showBranchDropdown, setShowBranchDropdown] = useState(false);
  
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

  const { socket } = useSocket();

  const loadNotifications = async () => {
    if (user?.role === 'superadmin') return;
    if (!activeBranch?._id) return;
    const res = await api.getNotifications(activeBranch._id);
    if (res.success) {
      setNotifications(res.data);
      setUnreadCount(res.unreadCount);
    }
  };

  useEffect(() => { loadNotifications(); }, [activeBranch]);

  useEffect(() => {
    if (activeBranch) {
      if (activeBranch.settings?.themeColor) {
        document.documentElement.style.setProperty('--accent', activeBranch.settings.themeColor);
        document.documentElement.style.setProperty('--accent-glow', `${activeBranch.settings.themeColor}20`);
        document.documentElement.style.setProperty('--accent-gradient', `linear-gradient(135deg, ${activeBranch.settings.themeColor}, ${activeBranch.settings.themeColor}cc)`);
      }
      
      if (activeBranch.settings?.fontFamily) {
        document.documentElement.style.setProperty('--font-body', activeBranch.settings.fontFamily);
        document.documentElement.style.setProperty('--font-heading', activeBranch.settings.fontFamily);
      }
      
      // Dynamic Title & Favicon (Whitelabeling)
      document.title = `${activeBranch.name || 'Dashboard'} | Admin`;
      if (activeBranch.logo) {
        let link = document.querySelector("link[rel~='icon']");
        if (!link) {
          link = document.createElement('link');
          link.rel = 'icon';
          document.head.appendChild(link);
        }
        link.href = activeBranch.logo.startsWith('http') ? activeBranch.logo : `${import.meta.env.VITE_BACKEND_URL}${activeBranch.logo}`;
      }
    }
  }, [activeBranch]);

  useEffect(() => {
    if (socket) {
      const handleNotification = (data) => {
        if (!data.targetRoles.includes(user?.role) && user?.role !== 'owner') return;
        
        // Waiters and Kitchen shouldn't get generic restaurant-wide order notifications
        if (['waiter', 'kitchen'].includes(user?.role) && data.type === 'order') return;

        setNotifications(prev => [data, ...prev]);
        setUnreadCount(prev => prev + 1);
        toast(data.message, { icon: data.type === 'order' ? '🍽️' : data.type === 'payment' ? '💳' : '🔔' });
      };

      const handleNewOrder = (data) => {
        let isMyOrder = false;
        if (['owner', 'manager'].includes(user?.role)) {
          isMyOrder = true; // Owners hear/see everything
          const custName = data?.customerInfo?.name || data?.customerId?.name || 'Walk-in';
          const custPhone = data?.customerInfo?.phone || data?.customerId?.phone ? ` (${data.customerInfo?.phone || data.customerId?.phone})` : '';
          toast.success(`New Order #${data?.orderNumber || ''} by ${custName}${custPhone}`, { icon: '🔔' });
        } else if (user?.role === 'kitchen') {
          // Kitchen only hears if assigned to the order
          const assignedId = data?.assignedTo?._id || data?.assignedTo;
          if (assignedId && String(assignedId) === String(user?._id)) {
            isMyOrder = true;
            toast.success(`New order assigned to you! #${data?.orderNumber || ''}`, { icon: '👨‍🍳' });
          }
        } else if (user?.role === 'waiter' || user?.role === 'staff') {
          // Waiter only hears if assigned to table or created the order
          const waiterId = data?.tableId?.assignedWaiter?._id || data?.tableId?.assignedWaiter || data?.createdBy?._id || data?.createdBy;
          if (waiterId && String(waiterId) === String(user?._id)) {
            isMyOrder = true;
            toast.success(`New Order for Table ${data?.tableId?.tableNumber || '?'}!`, { icon: '🔔' });
          }
        }
        
        // Play Audio Notification (Ding)
        if (isMyOrder) {
          const audio = new Audio('https://actions.google.com/sounds/v1/alarms/dinner_bell_triangle.ogg');
          audio.volume = 0.6;
          audio.play().catch(err => console.log('Autoplay blocked:', err));
        }
      };

      const handleOrderUpdate = (data) => {
        if (data?.status === 'ready' && !['kitchen', 'superadmin'].includes(user?.role)) {
          const custName = data?.customerInfo?.name || data?.customerId?.name || 'Walk-in';
          const custPhone = data?.customerInfo?.phone || data?.customerId?.phone ? ` (${data.customerInfo?.phone || data.customerId?.phone})` : '';
          toast.success(`Order #${data?.orderNumber || ''} by ${custName}${custPhone} is Ready!`, { icon: '✅' });
        }
      };

      socket.on('notification', handleNotification);
      socket.on('newOrder', handleNewOrder);
      socket.on('orderUpdate', handleOrderUpdate);

      return () => {
        socket.off('notification', handleNotification);
        socket.off('newOrder', handleNewOrder);
        socket.off('orderUpdate', handleOrderUpdate);
      };
    }
  }, [socket, user]);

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
    navItems = [{ section: 'Super Admin', items: [
      { path: '/admin', icon: <HiOutlineViewGrid />, label: 'All Restaurants' },
      { path: '/admin/plans', icon: <HiOutlineCog />, label: 'Subscription Plans' }
    ]}];
  } else if (user?.role === 'staff' || user?.role === 'kitchen') {
    navItems = [
      { section: 'Kitchen', items: [
        { path: '/kitchen', icon: <HiOutlineFire />, label: 'My Orders (KDS)' }
      ]}
    ];
  } else if (user?.role === 'waiter') {
    navItems = [
      { section: 'Service', items: [
        { path: '/tables', icon: <HiOutlineViewBoards />, label: 'Tables' },
        { path: '/orders', icon: <HiOutlineClipboardList />, label: 'My Orders' },
        { path: '/menu', icon: <HiOutlineBookOpen />, label: 'Menu' }
      ]}
    ];
  } else {
    navItems = [
      { section: 'Main', items: [
        { path: '/dashboard', icon: <HiOutlineViewGrid />, label: 'Dashboard' },
        { path: '/orders', icon: <HiOutlineClipboardList />, label: 'Orders' },
        { path: '/kitchen', icon: <HiOutlineFire />, label: 'Kitchen (KDS)' },
        { path: '/kitchen-board', icon: <HiOutlineUserGroup />, label: 'Kitchen Board' },
      ]},
      { section: 'Management', items: [
        { path: '/menu', icon: <HiOutlineBookOpen />, label: 'Menu' },
        { path: '/tables', icon: <HiOutlineViewBoards />, label: 'Tables' },
        { path: '/staff', icon: <HiOutlineUsers />, label: 'Staff' },
        { path: '/inventory', icon: <HiOutlineArchive />, label: 'Inventory & Stock' },
        { path: '/invoices', icon: <HiOutlineDocumentText />, label: 'Direct Invoices' },
      ]},
      { section: 'Insights & Growth', items: [
        { path: '/history', icon: <HiOutlineArchive />, label: 'Order History' },
        { path: '/analytics', icon: <HiOutlineChartBar />, label: 'Analytics' },
        { path: '/expenses', icon: <HiOutlineDocumentText />, label: 'Expenses (P&L)' },
        { path: '/crm', icon: <HiOutlineUsers />, label: 'Customer CRM' },
        { path: '/marketing', icon: <HiOutlineSpeakerphone />, label: 'Marketing Hub' },
      ]},
      { section: 'System', items: [
        { path: '/settings', icon: <HiOutlineCog />, label: 'Settings' },
      ]},
    ];

    // Filter nav items based on subscription plan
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

  return (
    <div style={{ display: 'flex', width: '100%', minHeight: '100vh', flex: 1 }}>
      {sidebarOpen && <div className="modal-overlay" style={{ zIndex: 99, background: 'rgba(0,0,0,0.5)' }} onClick={() => setSidebarOpen(false)} />}
      
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          {activeBranch?.logo || restaurant?.logo ? (
            <img 
              src={(activeBranch?.logo || restaurant?.logo).startsWith('http') ? (activeBranch?.logo || restaurant?.logo) : `${import.meta.env.VITE_BACKEND_URL}${activeBranch?.logo || restaurant?.logo}`} 
              alt="Logo" 
              className="sidebar-logo-img" 
              style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'contain', background: '#fff', padding: 2 }} 
            />
          ) : (
            <div className="sidebar-logo">{activeBranch?.name?.charAt(0) || restaurant?.name?.charAt(0) || 'R'}</div>
          )}
          <div>
            <div className="sidebar-brand">{activeBranch?.name || restaurant?.name || 'RestoOS'}</div>
            <div className="sidebar-sub">{user?.role?.toUpperCase()}</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map(section => (
            <div className="nav-section" key={section.section}>
              <div className="nav-section-title">{section.section}</div>
              {section.items.map(item => (
                <NavLink key={item.path} to={item.path}
                  end={item.path === '/admin'}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => setSidebarOpen(false)}>
                  <span className="nav-icon">{item.icon}</span>
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0' }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--accent-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.85rem' }}>
              {user?.name?.charAt(0)?.toUpperCase()}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{user?.name}</div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{user?.email}</div>
            </div>
            <button className="btn-icon btn-ghost sm" onClick={handleLogout} title="Logout">
              <HiOutlineLogout />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <div className="top-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <button className="btn-icon btn-ghost" onClick={() => setSidebarOpen(!sidebarOpen)} style={{ display: 'none' }} id="mobile-menu-btn">
              {sidebarOpen ? <HiOutlineX /> : <HiOutlineMenuAlt2 />}
            </button>
            
            {/* Custom Branch Switcher UI */}
            {user?.role === 'owner' ? (
              <div style={{ position: 'relative' }}>
                <button 
                  onClick={() => setShowBranchDropdown(!showBranchDropdown)}
                  style={{ 
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '8px 16px', paddingRight: 12,
                    background: 'var(--bg-elevated)', border: '1px solid var(--glass-border-dark)', 
                    color: 'var(--text-primary)', fontWeight: 600, height: 40, borderRadius: 12, 
                    cursor: 'pointer', maxWidth: 280, transition: 'all 0.2s',
                    boxShadow: 'var(--shadow-sm)'
                  }}
                >
                  <div style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}>
                    {activeBranch?.isHQ ? <HiOutlineOfficeBuilding size={18} /> : <HiOutlineLocationMarker size={18} />}
                  </div>
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {activeBranch ? (activeBranch.isHQ ? `HQ: ${activeBranch.name}` : activeBranch.name) : 'Select Branch'}
                  </span>
                  <HiOutlineChevronDown size={16} style={{ marginLeft: 'auto', color: 'var(--text-muted)' }} />
                </button>

                {showBranchDropdown && (
                  <>
                    <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={() => setShowBranchDropdown(false)} />
                    <div style={{ 
                      position: 'absolute', top: 48, left: 0, width: 280, 
                      background: 'var(--bg-elevated)', border: '1px solid var(--glass-border-dark)', 
                      borderRadius: 12, boxShadow: '0 10px 40px rgba(0,0,0,0.5)', 
                      zIndex: 100, overflow: 'hidden', display: 'flex', flexDirection: 'column', 
                      maxHeight: '60vh' 
                    }}>
                      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--glass-border)', background: 'var(--bg-secondary)' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Your Branches</span>
                      </div>
                      <div style={{ overflowY: 'auto', padding: '8px 0' }}>
                        {branches?.map(b => (
                          <button 
                            key={b._id} 
                            onClick={() => { switchBranch(b._id); setShowBranchDropdown(false); }}
                            style={{ 
                              display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                              padding: '12px 16px', background: activeBranch?._id === b._id ? 'var(--accent-glow)' : 'transparent', 
                              border: 'none', cursor: 'pointer', textAlign: 'left',
                              color: activeBranch?._id === b._id ? 'var(--accent)' : 'var(--text-primary)',
                              borderLeft: `3px solid ${activeBranch?._id === b._id ? 'var(--accent)' : 'transparent'}`,
                              transition: 'background 0.2s'
                            }}
                          >
                            {b.isHQ ? <HiOutlineOfficeBuilding size={18} /> : <HiOutlineLocationMarker size={18} />}
                            <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{b.isHQ ? 'HQ: ' : ''}{b.name}</span>
                          </button>
                        ))}
                      </div>
                      <div style={{ padding: '8px', borderTop: '1px solid var(--glass-border)', background: 'var(--bg-secondary)' }}>
                        <button 
                          onClick={() => {
                            setShowBranchDropdown(false);
                            navigate('/settings');
                            setTimeout(() => window.dispatchEvent(new CustomEvent('open-branches')), 100);
                          }}
                          style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%',
                            padding: '10px', background: 'transparent', border: '1px dashed var(--accent)',
                            borderRadius: 8, color: 'var(--accent)', fontWeight: 700, cursor: 'pointer',
                            fontSize: '0.85rem'
                          }}
                        >
                          <HiOutlinePlus size={16} /> Add New Branch
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              user?.role !== 'superadmin' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--glass-bg)', padding: '8px 16px', borderRadius: 12, border: '1px solid var(--glass-border)' }}>
                  {activeBranch?.isHQ ? <HiOutlineOfficeBuilding size={18} className="text-accent" /> : <HiOutlineLocationMarker size={18} className="text-accent" />}
                  <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{activeBranch?.name || restaurant?.name}</span>
                </div>
              )
            )}
            
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative' }}>
            <button className="btn-icon btn-ghost" onClick={() => setIsDarkMode(!isDarkMode)} title="Toggle Dark Mode">
              {isDarkMode ? <HiOutlineSun size={20} /> : <HiOutlineMoon size={20} />}
            </button>
            <button className="btn-icon btn-ghost" style={{ position: 'relative' }} onClick={() => setShowNotifications(!showNotifications)}>
              <HiOutlineBell size={20} />
              {unreadCount > 0 && (
                <span style={{ position: 'absolute', top: 4, right: 4, width: 14, height: 14, background: 'var(--danger)', borderRadius: '50%', color: '#fff', fontSize: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <>
                <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={() => setShowNotifications(false)} />
                <div style={{ position: 'absolute', top: 48, right: 0, width: 320, background: 'var(--bg-elevated)', border: '1px solid var(--glass-border-dark)', borderRadius: 12, boxShadow: '0 10px 40px rgba(0,0,0,0.5)', zIndex: 100, overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: '80vh' }}>
                  <div style={{ padding: '16px', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-elevated)' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>Notifications</h3>
                    {unreadCount > 0 && (
                      <button style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }} onClick={handleMarkAllRead}>
                        <HiOutlineCheckCircle /> Mark all read
                      </button>
                    )}
                  </div>
                  <div style={{ overflowY: 'auto', flex: 1 }}>
                    {notifications.length === 0 ? (
                      <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>No notifications yet</div>
                    ) : (
                      notifications.map(notif => {
                        const isRead = notif.readBy?.includes(user?._id) || notif.readBy?.some(id => id.toString() === user?._id?.toString());
                        return (
                          <div 
                            key={notif._id} 
                            style={{ padding: '12px 16px', borderBottom: '1px solid var(--glass-border)', background: isRead ? 'transparent' : 'rgba(56, 189, 248, 0.05)', cursor: 'pointer', display: 'flex', gap: 12, transition: 'background 0.2s' }}
                            onClick={() => handleMarkRead(notif._id, notif.link)}
                          >
                            <div style={{ width: 8, height: 8, borderRadius: '50%', background: isRead ? 'transparent' : 'var(--accent)', marginTop: 6, flexShrink: 0 }} />
                            <div>
                              <div style={{ fontSize: '0.9rem', color: isRead ? 'var(--text-secondary)' : 'var(--text-primary)', fontWeight: isRead ? 500 : 600, marginBottom: 4 }}>{notif.message}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{new Date(notif.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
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
        </div>
        <div className="page-content">
          <Outlet context={{ activeBranch }} />
        </div>
      </main>

      <style>{`
        @media (max-width: 768px) {
          #mobile-menu-btn { display: flex !important; }
        }
      `}</style>
    </div>
  );
}

