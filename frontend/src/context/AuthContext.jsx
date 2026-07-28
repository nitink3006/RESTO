import { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';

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

  const fetchUser = async (force = false) => {
    const isPublicRoute = typeof window !== 'undefined' && (
      window.location.pathname === '/login' || 
      window.location.pathname === '/register' ||
      window.location.pathname.startsWith('/menu/')
    );

    if (isPublicRoute && !force) {
      setUser(null);
      setRestaurant(null);
      setLoading(false);
      return;
    }

    try {
      const data = await api.getMe();
      if (data && data.success) {
        setUser(data.data);
        const rData = await api.getMyRestaurant();
        if (rData && rData.success) setRestaurant(rData.data);
      } else {
        setUser(null);
      }
    } catch (err) {
      console.error(err);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      const data = await api.login({ email, password });
      if (data && data.success) {
        setUser(data.data.user);
        await fetchUser(true);
        return { success: true };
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
    setUser(null);
    setRestaurant(null);
  };

  return (
    <AuthContext.Provider value={{ user, restaurant, setRestaurant, login, register, logout, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
