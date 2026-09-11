import React, { createContext, useState, useEffect, useContext } from 'react';
import { useAuth } from './AuthContext';
import { api } from '../services/api';

const BranchContext = createContext();

export const BranchProvider = ({ children }) => {
  const { user, restaurant } = useAuth();
  const [activeBranch, setActiveBranch] = useState(null);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBranches = async () => {
      if (!user || !restaurant) {
        setActiveBranch(null);
        setBranches([]);
        setLoading(false);
        return;
      }

      // If user is a manager or staff, they are locked to their own branch
      if (user.role === 'manager' || user.role === 'staff' || user.role === 'waiter' || user.role === 'kitchen') {
        setActiveBranch(restaurant);
        setBranches([restaurant]);
        setLoading(false);
        return;
      }

      // If user is owner/superadmin, fetch all accessible branches
      try {
        setLoading(true);
        // The HQ itself is treated as the primary branch
        const hqRestaurant = restaurant.hqId ? null : restaurant; 
        
        let branchList = [];
        if (hqRestaurant) {
          branchList.push({ ...hqRestaurant, isHQ: true });
          const res = await api.getBranches(hqRestaurant._id);
          if (res.success) {
            branchList = [...branchList, ...res.data];
          }
        } else {
          branchList.push(restaurant);
        }

        // Filter by accessibleBranches if not superadmin
        if (user.role !== 'superadmin' && user.accessibleBranches) {
          branchList = branchList.filter(b => {
            if (b._id === restaurant._id) return true;
            return user.accessibleBranches.some(ab => (ab._id || ab).toString() === b._id.toString());
          });
        }

        setBranches(branchList);
        
        // Restore active branch from localStorage or default to HQ
        const savedBranchId = localStorage.getItem('activeBranchId');
        if (savedBranchId) {
          const found = branchList.find(b => b._id === savedBranchId);
          if (found) {
            setActiveBranch(found);
          } else {
            setActiveBranch(branchList[0]);
          }
        } else {
          setActiveBranch(branchList[0]);
        }
      } catch (error) {
        console.error('Error fetching branches:', error);
        setActiveBranch(restaurant);
        setBranches([restaurant]);
      } finally {
        setLoading(false);
      }
    };

    fetchBranches();
  }, [user, restaurant]);

  const switchBranch = (branchId) => {
    const newBranch = branches.find(b => b._id === branchId);
    if (newBranch) {
      setActiveBranch(newBranch);
      localStorage.setItem('activeBranchId', branchId);
      // We might need to trigger a global event or just let React Context handle it
    }
  };

  return (
    <BranchContext.Provider value={{ activeBranch, branches, switchBranch, loading }}>
      {children}
    </BranchContext.Provider>
  );
};

export const useBranch = () => useContext(BranchContext);
