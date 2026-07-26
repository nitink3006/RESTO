import { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);
export const API = `${import.meta.env.VITE_BACKEND_URL}/api`;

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
      // Use standard fetch with credentials since api.js methods might be circular
      const res = await fetch(`${API}/auth/me`, { credentials: 'include' });
      const data = await res.json();
      if (res.ok && data.success) {
        setUser(data.data);
        const rRes = await fetch(`${API}/restaurants/my/restaurant`, { credentials: 'include' });
        const rData = await rRes.json();
        if (rData.success) setRestaurant(rData.data);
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
      const res = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.csrfToken },
        body: JSON.stringify({ email, password }),
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success) {
        setUser(data.data.user);
        await fetchUser(); // get restaurant
        return { success: true };
      }
      return { success: false, message: data.message };
    } catch (err) {
      return { success: false, message: err.message };
    }
  };

  const register = async (userData) => {
    try {
      const res = await fetch(`${API}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success) {
        setUser(data.data.user);
        return { success: true };
      }
      return { success: false, message: data.message };
    } catch (err) {
      return { success: false, message: err.message };
    }
  };

  const logout = async () => {
    try {
      await fetch(`${API}/auth/logout`, { credentials: 'include' });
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
