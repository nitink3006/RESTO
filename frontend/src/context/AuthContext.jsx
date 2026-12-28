import { createContext, useContext, useState, useEffect } from 'react';
import { api, resetSessionExpiredGuard } from '../services/api';
import toast from 'react-hot-toast';
import PageLoader from '../components/PageLoader';

const AuthContext = createContext(null);

const getBackendUrl = () => {
  let rawBackendUrl = import.meta.env.VITE_BACKEND_URL;
  const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  if (!rawBackendUrl) {
    rawBackendUrl = isLocal ? 'http://localhost:5000' : (typeof window !== 'undefined' ? window.location.origin : '');
  }
  rawBackendUrl = rawBackendUrl.trim().replace(/\/$/, '');
  if (typeof window !== 'undefined' && window.location.protocol === 'https:' && rawBackendUrl.startsWith('http://') && !rawBackendUrl.includes('localhost') && !rawBackendUrl.includes('127.0.0.1')) {
    rawBackendUrl = rawBackendUrl.replace(/^http:\/\//, 'https://');
  }
  return rawBackendUrl.endsWith('/api') ? rawBackendUrl.replace(/\/api$/, '') : rawBackendUrl;
};

export const BACKEND_URL = getBackendUrl();
export const API = `${BACKEND_URL}/api`;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [restaurant, setRestaurant] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initApp = async () => {
      try {
        let res;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            res = await fetch(`${API}/csrf-token`, { credentials: 'include' });
            if (res && res.ok) break;
          } catch (e) {
            if (attempt === 0) {
              await new Promise(r => setTimeout(r, 2000));
            }
          }
        }
        if (res && res.ok) {
          const data = await res.json();
          if (data?.csrfToken) window.csrfToken = data.csrfToken;
        }
      } catch (err) {
        console.error('Failed to fetch CSRF token', err);
      }
      await fetchUser();
    };
    initApp();
  }, []);

  const fetchUser = async () => {
    try {
      const data = await api.getMe();
      if (data && data.success && data.data) {
        const currentUser = data.data;
        let currentRestaurant = null;

        // Skip restaurant lookup for superadmin
        if (currentUser.role !== 'superadmin') {
          const rData = await api.getMyRestaurant();
          if (rData && rData.success && rData.data) {
            currentRestaurant = rData.data;
          } else if (currentUser.restaurantId && typeof currentUser.restaurantId === 'object') {
            currentRestaurant = currentUser.restaurantId;
          }
        }

        // Set restaurant BEFORE user so RoleRoute never sees (user && !restaurant)
        setRestaurant(currentRestaurant);
        setUser(currentUser);
        return { success: true, user: currentUser, restaurant: currentRestaurant };
      } else {
        setRestaurant(null);
        setUser(null);
        return { success: false };
      }
    } catch (err) {
      setRestaurant(null);
      setUser(null);
      return { success: false };
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      const data = await api.login({ email, password });
      if (data && data.success) {
        resetSessionExpiredGuard();
        toast.dismiss('session-expired');
        // Hydrate BOTH user & restaurant atomically before exposing user to routes
        const hydrated = await fetchUser();
        if (hydrated.success) {
          return { success: true, user: hydrated.user, restaurant: hydrated.restaurant };
        }
        setUser(data.data.user);
        return { success: true, user: data.data.user, restaurant: null };
      }
      return { success: false, message: data?.message || 'Login failed' };
    } catch (err) {
      return { success: false, message: err.message };
    }
  };

  const register = async (userData) => {
    try {
      const data = await api.register(userData);
      if (data && data.success) {
        resetSessionExpiredGuard();
        toast.dismiss('session-expired');
        setUser(data.data.user);
        return { success: true };
      }
      return { success: false, message: data?.message || 'Registration failed' };
    } catch (err) {
      return { success: false, message: err.message };
    }
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch (e) {
      console.error(e);
    }
    toast.dismiss('session-expired');
    setUser(null);
    setRestaurant(null);
    localStorage.removeItem('activeBranchId');
    sessionStorage.removeItem('resto_customer_session_token');
  };

  return (
    <AuthContext.Provider value={{ user, restaurant, setRestaurant, fetchUser, login, register, logout, loading }}>
      {loading ? <PageLoader fullscreen label="RestoOS" sublabel="Starting your workspace..." /> : children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
