import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState, useEffect } from 'react';
import { HiOutlineViewGrid, HiOutlineBookOpen, HiOutlineViewBoards, HiOutlineClipboardList, HiOutlineUsers, HiOutlineFire, HiOutlineCog, HiOutlineLogout, HiOutlineMenuAlt2, HiOutlineX, HiOutlineBell, HiOutlineChartBar, HiOutlineArchive, HiOutlineDocumentText, HiOutlineUserGroup } from 'react-icons/hi';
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

  const { socket } = useSocket();

  const loadNotifications = async () => {
    if (!activeBranch?._id) return;
    const res = await api.getNotifications(activeBranch._id);
    if (res.success) {
      setNotifications(res.data);
      setUnreadCount(res.unreadCount);
    }
  };

  useEffect(() => { loadNotifications(); }, [activeBranch]);

  useEffect(() => {
    if (socket) {
      const handleNotification = (data) => {
        if (!data.targetRoles.includes(user?.role) && !['superadmin', 'owner'].includes(user?.role)) return;
        setNotifications(prev => [data, ...prev]);
        setUnreadCount(prev => prev + 1);
        toast(data.message, { icon: data.type === 'order' ? '🍽️' : data.type === 'payment' ? '💳' : '🔔' });
      };

      const handleNewOrder = (data) => {
        if (!['kitchen', 'waiter'].includes(user?.role)) {
          // Backward compatibility for socket events before Notification model
          toast.success(`New Order Received! #${data?.orderNumber || ''}`, { icon: '🔔' });
        }
      };

      const handleOrderUpdate = (data) => {
        if (data?.status === 'ready' && !['kitchen'].includes(user?.role)) {
          toast.success(`Order #${data?.orderNumber || ''} is Ready!`, { icon: '✅' });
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
      { section: 'Kitchen & Service', items: [
        { path: '/kitchen', icon: <HiOutlineFire />, label: 'My Orders (KDS)' },
        { path: '/menu', icon: <HiOutlineBookOpen />, label: 'Menu Items' },
      ]}
    ];
  } else if (user?.role === 'waiter') {
    navItems = [
      { section: 'Service', items: [
        { path: '/tables', icon: <HiOutlineViewBoards />, label: 'Tables' },
        { path: '/orders', icon: <HiOutlineClipboardList />, label: 'Orders' },
        { path: '/menu', icon: <HiOutlineBookOpen />, label: 'Menu Items' }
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
        { path: '/invoices', icon: <HiOutlineDocumentText />, label: 'Direct Invoices' },
      ]},
      { section: 'Insights', items: [
        { path: '/history', icon: <HiOutlineArchive />, label: 'Order History' },
        { path: '/analytics', icon: <HiOutlineChartBar />, label: 'Analytics' },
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
          <div className="sidebar-logo">R</div>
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
            
            {/* Branch Switcher UI */}
            {user?.role === 'owner' ? (
              <div style={{ position: 'relative' }}>
                <select 
                  className="input-field" 
                  style={{ paddingRight: 32, paddingLeft: 36, background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', color: 'var(--text-primary)', fontWeight: 600, height: 40, borderRadius: 12, appearance: 'none', cursor: 'pointer', maxWidth: 250, textOverflow: 'ellipsis' }}
                  value={activeBranch?._id || ''}
                  onChange={(e) => {
                    if (e.target.value === 'add_new') {
                      navigate('/settings');
                      // Wait for navigation then set hash or state
                      setTimeout(() => window.dispatchEvent(new CustomEvent('open-branches')), 100);
                    } else {
                      switchBranch(e.target.value);
                    }
                  }}
                >
                  {branches?.map(b => (
                    <option key={b._id} value={b._id}>
                      {b.isHQ ? '🏢 HQ: ' : '📍 '}{b.name}
                    </option>
                  ))}
                  <option value="add_new" style={{ fontWeight: 700, color: 'var(--accent)' }}>➕ Add New Branch</option>
                </select>
                <div style={{ position: 'absolute', left: 12, top: 10, color: 'var(--text-muted)', pointerEvents: 'none' }}>
                  {activeBranch?.isHQ ? <HiOutlineOfficeBuilding size={18} /> : <HiOutlineLocationMarker size={18} />}
                </div>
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
                <div style={{ position: 'absolute', top: 48, right: 0, width: 320, background: 'var(--bg-secondary)', border: '1px solid var(--glass-border-dark)', borderRadius: 12, boxShadow: '0 10px 40px rgba(0,0,0,0.5)', zIndex: 100, overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: '80vh' }}>
                  <div style={{ padding: '16px', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--glass-bg)' }}>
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

