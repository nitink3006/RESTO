import { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);

const rawBackendUrl = (import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000').trim().replace(/\/$/, '');
export const BACKEND_URL = rawBackendUrl.endsWith('/api')
  ? rawBackendUrl.replace(/\/api$/, '')
  : rawBackendUrl;

export const API = `${BACKEND_URL}/api`;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [restaurant, setRestaurant] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initApp = async () => {
      try {
        const res = await fetch(`${API}/csrf-token`, { credentials: 'include' });
        const data = await res.json();
        window.csrfToken = data.csrfToken;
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
        await fetchUser();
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
