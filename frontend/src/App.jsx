import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { BranchProvider } from './context/BranchContext';
import { ConfirmProvider } from './components/ConfirmModal';
import { LanguageProvider } from './context/LanguageContext';
import DashboardLayout from './layouts/DashboardLayout';
import Login from './pages/Login';
import Register from './pages/Register';
import NotFound from './pages/NotFound';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { Analytics as VercelAnalytics } from '@vercel/analytics/react';
import PageLoader from './components/PageLoader';
import './index.css';

// Route-level code splitting for faster initial load & QR menu startup
const Dashboard = lazy(() => import('./pages/Dashboard'));
const MenuManagement = lazy(() => import('./pages/MenuManagement'));
const TableManagement = lazy(() => import('./pages/TableManagement'));
const OrdersPage = lazy(() => import('./pages/OrdersPage'));
const StaffManagement = lazy(() => import('./pages/StaffManagement'));
const KitchenDisplay = lazy(() => import('./pages/KitchenDisplay'));
const RestaurantSettings = lazy(() => import('./pages/RestaurantSettings'));
const CustomerMenu = lazy(() => import('./pages/CustomerMenu'));
const SuperAdminDashboard = lazy(() => import('./pages/SuperAdminDashboard'));
const SuperAdminPlans = lazy(() => import('./pages/SuperAdminPlans'));
const SetupRestaurant = lazy(() => import('./pages/SetupRestaurant'));
const OrderHistory = lazy(() => import('./pages/OrderHistory'));
const Analytics = lazy(() => import('./pages/Analytics'));
const ManualInvoice = lazy(() => import('./pages/ManualInvoice'));
const KitchenBoard = lazy(() => import('./pages/KitchenBoard'));
const Expenses = lazy(() => import('./pages/Expenses'));
const CRM = lazy(() => import('./pages/CRM'));
const Inventory = lazy(() => import('./pages/Inventory'));
const Marketing = lazy(() => import('./pages/Marketing'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const LegalPage = lazy(() => import('./pages/LegalPage'));

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader fullscreen label="RestoOS" sublabel="Checking your session..." />;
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

function AppRoutes() {
  const { user, logout } = useAuth();

  useEffect(() => {
    const handleAuthExpired = () => {
      logout();
    };
    window.addEventListener('auth-expired', handleAuthExpired);
    return () => window.removeEventListener('auth-expired', handleAuthExpired);
  }, [logout]);

  return (
    <Suspense fallback={<PageLoader fullscreen label="RestoOS" sublabel="Loading workspace..." />}>
      <Routes>
        <Route path="/login" element={user ? <RoleBasedRedirect user={user} /> : <Login />} />
        <Route path="/register" element={user ? <RoleBasedRedirect user={user} /> : <Register />} />
        <Route path="/forgot-password" element={user ? <RoleBasedRedirect user={user} /> : <ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/privacy" element={<LegalPage type="privacy" />} />
        <Route path="/terms" element={<LegalPage type="terms" />} />
        <Route path="/refunds" element={<LegalPage type="refunds" />} />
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
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error, info) {
    console.error('Unhandled UI Error:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'var(--bg-primary)', textAlign: 'center' }}>
          <div className="surface-card" style={{ maxWidth: 420, padding: 32 }}>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, marginBottom: 8 }}>Something went wrong</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 20 }}>
              An unexpected display error occurred. Please reload to continue safely.
            </p>
            <button className="btn btn-primary" onClick={() => window.location.reload()}>
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <BranchProvider>
            <SocketProvider>
              <ConfirmProvider>
                <LanguageProvider>
                  <AppRoutes />
                  <Toaster
                    position="top-right"
                    gutter={8}
                    containerStyle={{ top: 18, right: 18 }}
                    toastOptions={{
                      className: 'toast-custom',
                      duration: 3200
                    }}
                  />
                  <SpeedInsights />
                  <VercelAnalytics />
                </LanguageProvider>
              </ConfirmProvider>
            </SocketProvider>
          </BranchProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
