import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth, BACKEND_URL } from './AuthContext';
import { useBranch } from './BranchContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user, restaurant } = useAuth();
  const branchCtx = useBranch();
  const activeBranch = branchCtx?.activeBranch;
  const activeRestaurantId = activeBranch?._id || restaurant?._id;
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const newSocket = io(BACKEND_URL, {
      withCredentials: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500
    });
    setSocket(newSocket);

    const onConnect = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);

    newSocket.on('connect', onConnect);
    newSocket.on('disconnect', onDisconnect);

    return () => {
      newSocket.off('connect', onConnect);
      newSocket.off('disconnect', onDisconnect);
      newSocket.disconnect();
    };
  }, []);

  useEffect(() => {
    if (socket && isConnected) {
      if (activeRestaurantId) {
        socket.emit('joinRestaurant', activeRestaurantId);
      }
      if (user?._id && ['kitchen', 'staff', 'owner', 'manager'].includes(user.role)) {
        socket.emit('joinKitchen', user._id);
      }
    }

    return () => {
      if (socket && isConnected) {
        if (activeRestaurantId) socket.emit('leaveRestaurant', activeRestaurantId);
        if (user?._id) socket.emit('leaveKitchen', user._id);
      }
    };
  }, [socket, isConnected, activeRestaurantId, user?._id, user?.role]);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);
