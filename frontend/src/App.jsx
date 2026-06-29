import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import DashboardLayout from './layouts/DashboardLayout';
import Login from './pages/Login';
import Register from './pages/Register';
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

import { BranchProvider } from './context/BranchContext';

function AppRoutes() {
  const { user, restaurant } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <RoleBasedRedirect user={user} /> : <Login />} />
      <Route path="/register" element={user ? <RoleBasedRedirect user={user} /> : <Register />} />
      <Route path="/menu/:slug" element={<CustomerMenu />} />
      <Route path="/setup" element={<ProtectedRoute><SetupRestaurant /></ProtectedRoute>} />
      <Route path="/" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<RoleBasedRedirect user={user} />} />
        <Route path="admin" element={user?.role === 'superadmin' ? <SuperAdminDashboard /> : <Navigate to="/" />} />
        <Route path="admin/plans" element={user?.role === 'superadmin' ? <SuperAdminPlans /> : <Navigate to="/" />} />
        <Route path="dashboard" element={['owner', 'manager'].includes(user?.role) ? (restaurant ? <Dashboard /> : <Navigate to="/setup" />) : <Navigate to="/" />} />
        <Route path="menu" element={<MenuManagement />} />
        <Route path="tables" element={!['kitchen'].includes(user?.role) ? <TableManagement /> : <Navigate to="/" />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="staff" element={['owner', 'manager'].includes(user?.role) ? <StaffManagement /> : <Navigate to="/" />} />
        <Route path="kitchen" element={user?.role !== 'waiter' ? <KitchenDisplay /> : <Navigate to="/" />} />
        <Route path="kitchen-board" element={['owner', 'manager'].includes(user?.role) ? <KitchenBoard /> : <Navigate to="/" />} />
        <Route path="settings" element={user?.role === 'owner' ? <RestaurantSettings /> : <Navigate to="/" />} />
        <Route path="history" element={['owner', 'manager'].includes(user?.role) ? <OrderHistory /> : <Navigate to="/" />} />
        <Route path="analytics" element={['owner', 'manager'].includes(user?.role) ? <Analytics /> : <Navigate to="/" />} />
        <Route path="invoices" element={['owner', 'manager'].includes(user?.role) ? <ManualInvoice /> : <Navigate to="/" />} />
        <Route path="expenses" element={['owner', 'manager'].includes(user?.role) ? <Expenses /> : <Navigate to="/" />} />
        <Route path="crm" element={['owner', 'manager'].includes(user?.role) ? <CRM /> : <Navigate to="/" />} />
        <Route path="marketing" element={['owner', 'manager'].includes(user?.role) ? <Marketing /> : <Navigate to="/" />} />
        <Route path="inventory" element={['owner', 'manager'].includes(user?.role) ? <Inventory /> : <Navigate to="/" />} />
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
