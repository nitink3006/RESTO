import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user, restaurant } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    // Only connect if there's a VITE_BACKEND_URL (we don't strictly require a user/restaurant to connect,
    // e.g., CustomerMenu connects without auth, but we join rooms based on what we have).
    const newSocket = io(import.meta.env.VITE_BACKEND_URL, {
      withCredentials: true
    });
    setSocket(newSocket);

    newSocket.on('connect', () => {
      setIsConnected(true);
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
    });

    return () => {
      newSocket.disconnect();
    };
  }, []);

  // Handle joining rooms based on authentication state changes
  useEffect(() => {
    if (socket && isConnected) {
      if (restaurant?._id) {
        socket.emit('joinRestaurant', restaurant._id);
      }
      if (user?._id && (user.role === 'kitchen' || user.role === 'staff' || user.role === 'owner')) {
        socket.emit('joinKitchen', user._id);
      }
    }

    return () => {
      if (socket && isConnected) {
        if (restaurant?._id) socket.emit('leaveRestaurant', restaurant._id);
        if (user?._id) socket.emit('leaveKitchen', user._id);
      }
    };
  }, [socket, isConnected, restaurant, user]);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);
