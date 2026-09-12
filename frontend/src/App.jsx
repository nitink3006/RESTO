import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import DashboardLayout from './layouts/DashboardLayout';
import Login from './pages/Login';
import Register from './pages/Register';
import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import MenuManagement from './pages/MenuManagement';
import TableManagement from './pages/TableManagement';
import OrdersPage from './pages/OrdersPage';
import StaffManagement from './pages/StaffManagement';
import KitchenDisplay from './pages/KitchenDisplay';
import RestaurantSettings from './pages/RestaurantSettings';
import CustomerMenu from './pages/CustomerMenu';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import SuperAdminPlans from './pages/SuperAdminPlans';
import SetupRestaurant from './pages/SetupRestaurant';
import OrderHistory from './pages/OrderHistory';
import Analytics from './pages/Analytics';
import ManualInvoice from './pages/ManualInvoice';
import KitchenBoard from './pages/KitchenBoard';
import Expenses from './pages/Expenses';
import CRM from './pages/CRM';
import Inventory from './pages/Inventory';
import Marketing from './pages/Marketing';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { Analytics as VercelAnalytics } from '@vercel/analytics/react';
import './index.css';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex-center" style={{ height: '100vh' }}><div className="resto-loader"></div></div>;
  if (!user) return <Navigate to="/login" />;
  return children;
}

function RoleBasedRedirect({ user }) {
  if (user?.role === 'superadmin') return <Navigate to="/admin" />;
  if (user?.role === 'staff' || user?.role === 'kitchen') return <Navigate to="/kitchen" />;
  if (user?.role === 'waiter') return <Navigate to="/tables" />;
  return <Navigate to="/dashboard" />;
}

function RoleRoute({ children, allowedRoles, excludeRoles, requireRestaurant }) {
  const { user, restaurant } = useAuth();
  
  if (requireRestaurant && !restaurant) return <Navigate to="/setup" />;
  if (allowedRoles && !allowedRoles.includes(user?.role)) return <Navigate to="/" />;
  if (excludeRoles && excludeRoles.includes(user?.role)) return <Navigate to="/" />;
  
  return children;
}

import { BranchProvider } from './context/BranchContext';

function AppRoutes() {
  const { user, restaurant, logout } = useAuth();

  useEffect(() => {
    const handleAuthExpired = () => {
      logout();
    };
    window.addEventListener('auth-expired', handleAuthExpired);
    return () => window.removeEventListener('auth-expired', handleAuthExpired);
  }, [logout]);

  return (
    <Routes>
      <Route path="/login" element={user ? <RoleBasedRedirect user={user} /> : <Login />} />
      <Route path="/register" element={user ? <RoleBasedRedirect user={user} /> : <Register />} />
      <Route path="/" element={user ? <RoleBasedRedirect user={user} /> : <Landing />} />
      <Route path="/menu/:slug" element={<CustomerMenu />} />
      <Route path="/setup" element={<ProtectedRoute><SetupRestaurant /></ProtectedRoute>} />
      <Route path="/" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<RoleBasedRedirect user={user} />} />
        <Route path="admin" element={<RoleRoute allowedRoles={['superadmin']}><SuperAdminDashboard /></RoleRoute>} />
        <Route path="admin/plans" element={<RoleRoute allowedRoles={['superadmin']}><SuperAdminPlans /></RoleRoute>} />
        <Route path="dashboard" element={<RoleRoute allowedRoles={['owner', 'manager']} requireRestaurant><Dashboard /></RoleRoute>} />
        <Route path="menu" element={<MenuManagement />} />
        <Route path="tables" element={<RoleRoute excludeRoles={['kitchen']}><TableManagement /></RoleRoute>} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="staff" element={<RoleRoute allowedRoles={['owner', 'manager']}><StaffManagement /></RoleRoute>} />
        <Route path="kitchen" element={<RoleRoute excludeRoles={['waiter']}><KitchenDisplay /></RoleRoute>} />
        <Route path="kitchen-board" element={<RoleRoute allowedRoles={['owner', 'manager']}><KitchenBoard /></RoleRoute>} />
        <Route path="settings" element={<RoleRoute allowedRoles={['owner']}><RestaurantSettings /></RoleRoute>} />
        <Route path="history" element={<RoleRoute allowedRoles={['owner', 'manager']}><OrderHistory /></RoleRoute>} />
        <Route path="analytics" element={<RoleRoute allowedRoles={['owner', 'manager']}><Analytics /></RoleRoute>} />
        <Route path="invoices" element={<RoleRoute allowedRoles={['owner', 'manager']}><ManualInvoice /></RoleRoute>} />
        <Route path="expenses" element={<RoleRoute allowedRoles={['owner', 'manager']}><Expenses /></RoleRoute>} />
        <Route path="crm" element={<RoleRoute allowedRoles={['owner', 'manager']}><CRM /></RoleRoute>} />
        <Route path="marketing" element={<RoleRoute allowedRoles={['owner', 'manager']}><Marketing /></RoleRoute>} />
        <Route path="inventory" element={<RoleRoute allowedRoles={['owner', 'manager']}><Inventory /></RoleRoute>} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <BranchProvider>
          <SocketProvider>
            <AppRoutes />
            <Toaster position="top-right" toastOptions={{ className: 'toast-custom', duration: 3000 }} />
            <SpeedInsights />
            <VercelAnalytics />
          </SocketProvider>
        </BranchProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
