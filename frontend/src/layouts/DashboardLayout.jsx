import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState, useEffect } from 'react';
import { HiOutlineViewGrid, HiOutlineBookOpen, HiOutlineViewBoards, HiOutlineClipboardList, HiOutlineUsers, HiOutlineFire, HiOutlineCog, HiOutlineLogout, HiOutlineMenuAlt2, HiOutlineX, HiOutlineBell, HiOutlineChartBar, HiOutlineArchive, HiOutlineDocumentText, HiOutlineUserGroup } from 'react-icons/hi';
import { useSocket } from '../context/SocketContext';
import toast from 'react-hot-toast';

export default function DashboardLayout() {
  const { user, restaurant, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const { socket } = useSocket();

  useEffect(() => {
    if (socket) {
      const handleNewOrder = (data) => {
        toast.success(`New Order Received! #${data?.orderNumber || ''}`, { icon: '🔔' });
        setUnreadCount(prev => prev + 1);
      };

      const handleOrderUpdate = (data) => {
        if (data?.status === 'ready') {
          toast.success(`Order #${data?.orderNumber || ''} is Ready!`, { icon: '✅' });
          setUnreadCount(prev => prev + 1);
        }
      };

      socket.on('newOrder', handleNewOrder);
      socket.on('orderUpdate', handleOrderUpdate);

      return () => {
        socket.off('newOrder', handleNewOrder);
        socket.off('orderUpdate', handleOrderUpdate);
      };
    }
  }, [socket]);

  const handleLogout = () => { logout(); navigate('/login'); };

  let navItems = [];
  if (user?.role === 'superadmin') {
    navItems = [{ section: 'Super Admin', items: [{ path: '/admin', icon: <HiOutlineViewGrid />, label: 'All Restaurants' }] }];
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
        {path: '/tables', icon: <HiOutlineViewBoards />, label: 'Tables' },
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
  }

  return (
    <div style={{ display: 'flex', width: '100%', minHeight: '100vh', flex: 1 }}>
      {sidebarOpen && <div className="modal-overlay" style={{ zIndex: 99, background: 'rgba(0,0,0,0.5)' }} onClick={() => setSidebarOpen(false)} />}
      
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo">R</div>
          <div>
            <div className="sidebar-brand">{restaurant?.name || 'RestoOS'}</div>
            <div className="sidebar-sub">{user?.role?.toUpperCase()}</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map(section => (
            <div className="nav-section" key={section.section}>
              <div className="nav-section-title">{section.section}</div>
              {section.items.map(item => (
                <NavLink key={item.path} to={item.path}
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
        <div className="top-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <button className="btn-icon btn-ghost" onClick={() => setSidebarOpen(!sidebarOpen)} style={{ display: 'none' }} id="mobile-menu-btn">
              {sidebarOpen ? <HiOutlineX /> : <HiOutlineMenuAlt2 />}
            </button>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button className="btn-icon btn-ghost" style={{ position: 'relative' }} onClick={() => setUnreadCount(0)}>
              <HiOutlineBell size={20} />
              {unreadCount > 0 && (
                <span style={{ position: 'absolute', top: 4, right: 4, width: 14, height: 14, background: 'var(--danger)', borderRadius: '50%', color: '#fff', fontSize: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>
        <div className="page-content">
          <Outlet />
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

