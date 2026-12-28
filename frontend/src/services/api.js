import { API } from '../context/AuthContext';
import toast from 'react-hot-toast';

const getHeaders = (isFormData = false) => {
  const headers = {};
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (window.csrfToken) headers['X-CSRF-Token'] = window.csrfToken;
  const custToken = sessionStorage.getItem('resto_customer_session_token');
  if (custToken) headers['x-session-token'] = custToken;
  return headers;
};

const refreshCsrfToken = async () => {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${API}/csrf-token`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        if (data && data.csrfToken) {
          window.csrfToken = data.csrfToken;
          return data.csrfToken;
        }
      }
    } catch (e) {
      if (attempt === 0) {
        await new Promise(r => setTimeout(r, 2000));
      } else {
        console.error("Failed to fetch CSRF token", e);
      }
    }
  }
  return null;
};

let sessionExpiredNotified = false;

export const resetSessionExpiredGuard = () => {
  sessionExpiredNotified = false;
};

const fetchWithAuth = async (url, options = {}) => {
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      toast.error('Network offline. Please check your internet connection.');
      return { success: false, message: 'Network connection offline' };
    }

    options.credentials = 'include';
    if (!options.headers) {
      options.headers = getHeaders();
    }
    
    const isModifyingRequest = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(options.method || 'GET');
    if (isModifyingRequest && !options.headers['X-CSRF-Token']) {
      if (!window.csrfToken) {
        await refreshCsrfToken();
      }
      if (window.csrfToken) {
        options.headers['X-CSRF-Token'] = window.csrfToken;
      }
    }

    let response;
    try {
      response = await fetch(url, options);
    } catch {
      // Retry once after 2s to allow sleeping backend containers (e.g. Render) time to spin up
      try {
        await new Promise(r => setTimeout(r, 2000));
        response = await fetch(url, options);
      } catch {
        console.error('Network / API request failure');
        toast.error('Unable to connect to server. Please check your network or backend deployment status.');
        return { success: false, message: 'Network connection error' };
      }
    }
    
    // Handle CSRF token invalidation auto-refresh and retry
    if (response.status === 403) {
      const clone = response.clone();
      const errorData = await clone.json().catch(() => ({}));
      if (errorData?.code === 'EBADCSRFTOKEN' || errorData?.message?.toLowerCase().includes('csrf')) {
        const newToken = await refreshCsrfToken();
        if (newToken) {
          options.headers['X-CSRF-Token'] = newToken;
          try {
            response = await fetch(url, options);
          } catch {
            toast.error('Network error during request retry.');
            return { success: false, message: 'Network connection error' };
          }
        }
      }
    }

    if (response.status === 401) {
      const path = typeof window !== 'undefined' ? window.location.pathname : '';
      const isPublicAuthPage = path === '/login' || path === '/register' || path.startsWith('/menu/');
      const isAuthEndpoint = url.includes('/auth/me') || url.includes('/auth/login') || url.includes('/auth/logout');

      if (!isAuthEndpoint && !isPublicAuthPage && !sessionExpiredNotified) {
        sessionExpiredNotified = true;
        toast.error('Session expired. Please log in again.', { id: 'session-expired', duration: 3500 });
        window.dispatchEvent(new Event('auth-expired'));
      }
      const unauthData = await response.json().catch(() => ({}));
      return { success: false, status: 401, message: unauthData?.message || 'Unauthorized' };
    } else if (response.status === 403 && !window.location.pathname.includes('/menu')) {
      toast.error('Not Authorized: You do not have permission to perform this action.', { id: 'auth-forbidden' });
    }

    const data = await response.json().catch(() => ({}));
    const suppressToast = Boolean(options.suppressErrorToast);
    if (!suppressToast && data && data.success === false && data.message && response.status >= 400 && response.status !== 401 && response.status !== 403) {
      toast.error(data.message, { id: `api-err-${data.message}` });
    }

    return data;
  } catch (err) {
    console.error('Unhandled fetch error:', err);
    toast.error('An unexpected error occurred.');
    return { success: false, message: err.message || 'Unexpected error' };
  }
};

export const api = {
  // Auth
  login: (data) => fetchWithAuth(`${API}/auth/login`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  register: (data) => fetchWithAuth(`${API}/auth/register`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  forgotPassword: (email) => fetchWithAuth(`${API}/auth/forgot-password`, { method: 'POST', headers: getHeaders(), body: JSON.stringify({ email }) }),
  resetPassword: (token, password) => fetchWithAuth(`${API}/auth/reset-password/${token}`, { method: 'POST', headers: getHeaders(), body: JSON.stringify({ password }) }),
  changePassword: (data) => fetchWithAuth(`${API}/auth/change-password`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }),
  getMe: () => fetchWithAuth(`${API}/auth/me`, { headers: getHeaders() }),
  logout: () => fetchWithAuth(`${API}/auth/logout`, { method: 'POST', headers: getHeaders() }),

  // Restaurant
  createRestaurant: (data) => fetchWithAuth(`${API}/restaurants`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  getMyRestaurant: () => fetchWithAuth(`${API}/restaurants/my/restaurant`, { headers: getHeaders(), suppressErrorToast: true }),
  getRestaurantBySlug: (slug) => fetchWithAuth(`${API}/restaurants/slug/${slug}`),
  updateRestaurant: (id, data) => fetchWithAuth(`${API}/restaurants/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }),
  regenerateQR: (id) => fetchWithAuth(`${API}/restaurants/${id}/qr`, { method: 'POST', headers: getHeaders() }),
  getAllRestaurants: () => fetchWithAuth(`${API}/restaurants/all`, { headers: getHeaders() }),
  createBranch: (id, data) => fetchWithAuth(`${API}/restaurants/${id}/branches`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  getBranches: (id) => fetchWithAuth(`${API}/restaurants/${id}/branches`, { headers: getHeaders() }),
  getPublicBranches: (id) => fetchWithAuth(`${API}/restaurants/${id}/public-branches`),

  // Menu
  getCategories: (rid) => fetchWithAuth(`${API}/menu/${rid}/categories`, { headers: getHeaders() }),
  createCategory: (rid, data) => fetchWithAuth(`${API}/menu/${rid}/categories`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  updateCategory: (id, data) => fetchWithAuth(`${API}/menu/categories/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }),
  deleteCategory: (id) => fetchWithAuth(`${API}/menu/categories/${id}`, { method: 'DELETE', headers: getHeaders() }),
  getMenuItems: (rid, params = '') => fetchWithAuth(`${API}/menu/${rid}/items${params}`, { headers: getHeaders() }),
  createMenuItem: (rid, data) => fetchWithAuth(`${API}/menu/${rid}/items`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  updateMenuItem: (id, data) => fetchWithAuth(`${API}/menu/items/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }),
  toggleAvailability: (id) => fetchWithAuth(`${API}/menu/items/${id}/availability`, { method: 'PATCH', headers: getHeaders() }),
  toggleMealOfDay: (id) => fetchWithAuth(`${API}/menu/items/${id}/meal-of-day`, { method: 'PATCH', headers: getHeaders() }),
  updateBranchOverride: (id, data) => fetchWithAuth(`${API}/menu/items/${id}/override`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data) }),
  deleteMenuItem: (id) => fetchWithAuth(`${API}/menu/items/${id}`, { method: 'DELETE', headers: getHeaders() }),
  getFullMenu: (rid) => fetchWithAuth(`${API}/menu/${rid}/full`),

  // Combos
  getCombos: (rid) => fetchWithAuth(`${API}/menu/${rid}/combos`, { headers: getHeaders() }),
  createCombo: (rid, data) => fetchWithAuth(`${API}/menu/${rid}/combos`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  updateCombo: (id, data) => fetchWithAuth(`${API}/menu/combos/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }),
  deleteCombo: (id) => fetchWithAuth(`${API}/menu/combos/${id}`, { method: 'DELETE', headers: getHeaders() }),

  // Tables
  getTables: (rid) => fetchWithAuth(`${API}/tables/${rid}`, { headers: getHeaders() }),
  getAvailableTables: (rid) => fetchWithAuth(`${API}/tables/${rid}/available`),
  getPublicTable: (id) => fetchWithAuth(`${API}/tables/public/${id}`),
  createTable: (rid, data) => fetchWithAuth(`${API}/tables/${rid}`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  updateTable: (id, data) => fetchWithAuth(`${API}/tables/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }),
  updateTableStatus: (id, data) => fetchWithAuth(`${API}/tables/${id}/status`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data) }),
  occupyTable: (id, data) => fetchWithAuth(`${API}/tables/${id}/occupy`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data || {}) }),
  occupyTablePublic: (id, data) => fetchWithAuth(`${API}/tables/public/${id}/occupy`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data || {}) }),
  deleteTable: (id) => fetchWithAuth(`${API}/tables/${id}`, { method: 'DELETE', headers: getHeaders() }),

  // Orders
  createOrder: (data) => fetchWithAuth(`${API}/orders`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  getOrders: (rid, params = '') => fetchWithAuth(`${API}/orders/${rid}${params}`, { headers: getHeaders() }),
  getOrder: (id, token = '') => fetchWithAuth(`${API}/orders/single/${id}${token ? `?token=${token}` : ''}`, { headers: getHeaders() }),
  getOrderById: (id, token = '') => fetchWithAuth(`${API}/orders/single/${id}${token ? `?token=${token}` : ''}`, { headers: getHeaders() }),
  addItemsToOrder: (id, data) => fetchWithAuth(`${API}/orders/${id}/items`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  updateOrderStatus: (id, data) => fetchWithAuth(`${API}/orders/${id}/status`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data) }),
  updateItemStatus: (orderId, itemId, data) => fetchWithAuth(`${API}/orders/${orderId}/items/${itemId}/status`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data) }),
  updatePayment: (id, data) => fetchWithAuth(`${API}/orders/${id}/payment`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data) }),
  createOnlinePayment: (id) => fetchWithAuth(`${API}/orders/${id}/payment/order`, { method: 'POST', headers: getHeaders() }),
  requestPaymentMethod: (id, paymentMethod) => fetchWithAuth(`${API}/orders/${id}/payment/request`, { method: 'POST', headers: getHeaders(), body: JSON.stringify({ paymentMethod }) }),
  verifyOnlinePayment: (id, data) => fetchWithAuth(`${API}/orders/${id}/payment/verify`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  submitReview: (id, data) => fetchWithAuth(`${API}/orders/${id}/review`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),

  // Plans
  getPlans: () => fetchWithAuth(`${API}/plans`, { headers: getHeaders() }),
  createPlan: (data) => fetchWithAuth(`${API}/plans`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  updatePlan: (id, data) => fetchWithAuth(`${API}/plans/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }),
  deletePlan: (id) => fetchWithAuth(`${API}/plans/${id}`, { method: 'DELETE', headers: getHeaders() }),

  // Staff
  getStaff: (rid) => fetchWithAuth(`${API}/staff/${rid}`, { headers: getHeaders() }),
  addStaff: (rid, data) => fetchWithAuth(`${API}/staff/${rid}`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  updateStaff: (id, data) => fetchWithAuth(`${API}/staff/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }),
  deleteStaff: (id) => fetchWithAuth(`${API}/staff/${id}`, { method: 'DELETE', headers: getHeaders() }),

  // Order History (all orders, any status)
  getOrderHistory: (rid, params = '') => fetchWithAuth(`${API}/orders/${rid}?limit=200${params}`, { headers: getHeaders() }),

  // Kitchen
  getMyKitchenOrders: (rid) => fetchWithAuth(`${API}/orders/${rid}/kitchen/my`, { headers: getHeaders() }),
  getKitchenBoard: (rid) => fetchWithAuth(`${API}/orders/${rid}/kitchen/board`, { headers: getHeaders() }),
  reassignOrder: (id, data) => fetchWithAuth(`${API}/orders/${id}/assign`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data) }),
  getKitchenStaff: (rid) => fetchWithAuth(`${API}/staff/${rid}/kitchen`, { headers: getHeaders() }),

  // Analytics
  getAnalytics: (rid, params = '') => fetchWithAuth(`${API}/orders/${rid}/analytics${params}`, { headers: getHeaders() }),
  getCustomers: (rid) => fetchWithAuth(`${API}/analytics/${rid}/customers`, { headers: getHeaders() }),
  getCustomerByPhone: (rid, phone) => fetchWithAuth(`${API}/customers/${rid}/${phone}`),
  getCustomerOrders: (customerId) => fetchWithAuth(`${API}/customers/${customerId}/orders?t=${Date.now()}`, { headers: getHeaders() }),

  // Expenses
  getExpenses: (rid) => fetchWithAuth(`${API}/expenses/${rid}`, { headers: getHeaders() }),
  createExpense: (rid, data) => fetchWithAuth(`${API}/expenses/${rid}`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  deleteExpense: (id) => fetchWithAuth(`${API}/expenses/item/${id}`, { method: 'DELETE', headers: getHeaders() }),

  // Image upload
  uploadImage: (formData) => fetchWithAuth(`${API}/upload`, { method: 'POST', headers: getHeaders(true), body: formData }),
  
  // Inventory
  getInventory: (rid) => fetchWithAuth(`${API}/inventory/${rid}`, { headers: getHeaders() }),
  addInventoryItem: (rid, data) => fetchWithAuth(`${API}/inventory/${rid}`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  updateInventoryItem: (itemId, data) => fetchWithAuth(`${API}/inventory/item/${itemId}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }),
  deleteInventoryItem: (itemId) => fetchWithAuth(`${API}/inventory/item/${itemId}`, { method: 'DELETE', headers: getHeaders() }),
  restockInventoryItem: (itemId, data) => fetchWithAuth(`${API}/inventory/restock/${itemId}`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  updateRecipe: (menuItemId, recipe) => fetchWithAuth(`${API}/inventory/recipe/${menuItemId}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify({ recipe }) }),

  // Coupons
  getCoupons: (rid) => fetchWithAuth(`${API}/coupons/${rid}`, { headers: getHeaders() }),
  createCoupon: (rid, data) => fetchWithAuth(`${API}/coupons/${rid}`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
  updateCoupon: (id, data) => fetchWithAuth(`${API}/coupons/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }),
  deleteCoupon: (id) => fetchWithAuth(`${API}/coupons/${id}`, { method: 'DELETE', headers: getHeaders() }),
  validateCoupon: (rid, code, orderTotal) => fetchWithAuth(`${API}/coupons/${rid}/validate`, { method: 'POST', headers: getHeaders(), body: JSON.stringify({ code, orderTotal }) }),

  // Notifications
  getNotifications: (rid) => fetchWithAuth(`${API}/notifications/${rid}`, { headers: getHeaders() }),
  markNotificationRead: (id) => fetchWithAuth(`${API}/notifications/${id}/read`, { method: 'POST', headers: getHeaders() }),
  markAllNotificationsRead: (rid) => fetchWithAuth(`${API}/notifications/${rid}/read-all`, { method: 'POST', headers: getHeaders() }),

  // Marketing
  getMarketingStats: (rid) => fetchWithAuth(`${API}/marketing/stats/${rid}`, { headers: getHeaders() }),
  getCampaigns: (rid) => fetchWithAuth(`${API}/marketing/campaigns/${rid}`, { headers: getHeaders() }),
  sendCampaign: (data) => fetchWithAuth(`${API}/marketing/campaign`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }),
};
