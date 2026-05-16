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
import SetupRestaurant from './pages/SetupRestaurant';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import OrderHistory from './pages/OrderHistory';
import Analytics from './pages/Analytics';
import ManualInvoice from './pages/ManualInvoice';
import KitchenBoard from './pages/KitchenBoard';
import './index.css';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex-center" style={{ height: '100vh' }}><div className="animate-spin" style={{ width: 40, height: 40, border: '3px solid var(--glass-border)', borderTop: '3px solid var(--accent)', borderRadius: '50%' }} /></div>;
  if (!user) return <Navigate to="/login" />;
  return children;
}

function RoleBasedRedirect({ user }) {
  if (user?.role === 'superadmin') return <Navigate to="/admin" />;
  if (user?.role === 'staff' || user?.role === 'kitchen') return <Navigate to="/kitchen" />;
  if (user?.role === 'waiter') return <Navigate to="/tables" />;
  return <Navigate to="/dashboard" />;
}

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
        <Route path="dashboard" element={user?.role === 'owner' ? (restaurant ? <Dashboard /> : <Navigate to="/setup" />) : <Navigate to="/" />} />
        <Route path="menu" element={<MenuManagement />} />
        <Route path="tables" element={!['kitchen', 'staff'].includes(user?.role) ? <TableManagement /> : <Navigate to="/" />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="staff" element={user?.role === 'owner' ? <StaffManagement /> : <Navigate to="/" />} />
        <Route path="kitchen" element={user?.role !== 'waiter' ? <KitchenDisplay /> : <Navigate to="/" />} />
        <Route path="kitchen-board" element={user?.role === 'owner' ? <KitchenBoard /> : <Navigate to="/" />} />
        <Route path="settings" element={user?.role === 'owner' ? <RestaurantSettings /> : <Navigate to="/" />} />
        <Route path="history" element={user?.role === 'owner' ? <OrderHistory /> : <Navigate to="/" />} />
        <Route path="analytics" element={user?.role === 'owner' ? <Analytics /> : <Navigate to="/" />} />
        <Route path="invoices" element={user?.role === 'owner' ? <ManualInvoice /> : <Navigate to="/" />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <AppRoutes />
          <Toaster position="top-right" toastOptions={{ className: 'toast-custom', duration: 3000 }} />
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
