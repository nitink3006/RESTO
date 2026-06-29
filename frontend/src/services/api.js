import { API } from '../context/AuthContext';

const getHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

export const api = {
  // Auth
  login: (data) => fetch(`${API}/auth/login`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  register: (data) => fetch(`${API}/auth/register`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),

  // Restaurant
  createRestaurant: (data) => fetch(`${API}/restaurants`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  getMyRestaurant: () => fetch(`${API}/restaurants/my/restaurant`, { headers: getHeaders() }).then(r => r.json()),
  getRestaurantBySlug: (slug) => fetch(`${API}/restaurants/slug/${slug}`).then(r => r.json()),
  updateRestaurant: (id, data) => fetch(`${API}/restaurants/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  regenerateQR: (id) => fetch(`${API}/restaurants/${id}/qr`, { method: 'POST', headers: getHeaders() }).then(r => r.json()),
  getAllRestaurants: () => fetch(`${API}/restaurants/all`, { headers: getHeaders() }).then(r => r.json()),
  createBranch: (id, data) => fetch(`${API}/restaurants/${id}/branches`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  getBranches: (id) => fetch(`${API}/restaurants/${id}/branches`, { headers: getHeaders() }).then(r => r.json()),
  getPublicBranches: (id) => fetch(`${API}/restaurants/${id}/public-branches`).then(r => r.json()),

  // Menu
  getCategories: (rid) => fetch(`${API}/menu/${rid}/categories`, { headers: getHeaders() }).then(r => r.json()),
  createCategory: (rid, data) => fetch(`${API}/menu/${rid}/categories`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  updateCategory: (id, data) => fetch(`${API}/menu/categories/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  deleteCategory: (id) => fetch(`${API}/menu/categories/${id}`, { method: 'DELETE', headers: getHeaders() }).then(r => r.json()),
  getMenuItems: (rid, params = '') => fetch(`${API}/menu/${rid}/items${params}`, { headers: getHeaders() }).then(r => r.json()),
  createMenuItem: (rid, data) => fetch(`${API}/menu/${rid}/items`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  updateMenuItem: (id, data) => fetch(`${API}/menu/items/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  toggleAvailability: (id) => fetch(`${API}/menu/items/${id}/availability`, { method: 'PATCH', headers: getHeaders() }).then(r => r.json()),
  toggleMealOfDay: (id) => fetch(`${API}/menu/items/${id}/meal-of-day`, { method: 'PATCH', headers: getHeaders() }).then(r => r.json()),
  updateBranchOverride: (id, data) => fetch(`${API}/menu/items/${id}/override`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  deleteMenuItem: (id) => fetch(`${API}/menu/items/${id}`, { method: 'DELETE', headers: getHeaders() }).then(r => r.json()),
  getFullMenu: (rid) => fetch(`${API}/menu/${rid}/full`).then(r => r.json()),

  // Combos
  getCombos: (rid) => fetch(`${API}/menu/${rid}/combos`, { headers: getHeaders() }).then(r => r.json()),
  createCombo: (rid, data) => fetch(`${API}/menu/${rid}/combos`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  updateCombo: (id, data) => fetch(`${API}/menu/combos/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  deleteCombo: (id) => fetch(`${API}/menu/combos/${id}`, { method: 'DELETE', headers: getHeaders() }).then(r => r.json()),

  // Tables
  getTables: (rid) => fetch(`${API}/tables/${rid}`, { headers: getHeaders() }).then(r => r.json()),
  getAvailableTables: (rid) => fetch(`${API}/tables/${rid}/available`).then(r => r.json()),
  getPublicTable: (id) => fetch(`${API}/tables/public/${id}`).then(r => r.json()),
  createTable: (rid, data) => fetch(`${API}/tables/${rid}`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  updateTable: (id, data) => fetch(`${API}/tables/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  updateTableStatus: (id, data) => fetch(`${API}/tables/${id}/status`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  occupyTable: (id, data) => fetch(`${API}/tables/${id}/occupy`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data || {}) }).then(r => r.json()),
  deleteTable: (id) => fetch(`${API}/tables/${id}`, { method: 'DELETE', headers: getHeaders() }).then(r => r.json()),

  // Orders
  createOrder: (data) => fetch(`${API}/orders`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  getOrders: (rid, params = '') => fetch(`${API}/orders/${rid}${params}`, { headers: getHeaders() }).then(r => r.json()),
  getOrder: (id) => fetch(`${API}/orders/single/${id}`).then(r => r.json()),
  getOrderById: (id) => fetch(`${API}/orders/single/${id}`).then(r => r.json()),
  addItemsToOrder: (id, data) => fetch(`${API}/orders/${id}/items`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  updateOrderStatus: (id, data) => fetch(`${API}/orders/${id}/status`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  updateItemStatus: (orderId, itemId, data) => fetch(`${API}/orders/${orderId}/items/${itemId}/status`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  updatePayment: (id, data) => fetch(`${API}/orders/${id}/payment`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  submitReview: (id, data) => fetch(`${API}/orders/${id}/review`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then(r => r.json()),

  // Plans
  getPlans: () => fetch(`${API}/plans`, { headers: getHeaders() }).then(r => r.json()),
  createPlan: (data) => fetch(`${API}/plans`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  updatePlan: (id, data) => fetch(`${API}/plans/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  deletePlan: (id) => fetch(`${API}/plans/${id}`, { method: 'DELETE', headers: getHeaders() }).then(r => r.json()),

  // Staff
  getStaff: (rid) => fetch(`${API}/staff/${rid}`, { headers: getHeaders() }).then(r => r.json()),
  addStaff: (rid, data) => fetch(`${API}/staff/${rid}`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  updateStaff: (id, data) => fetch(`${API}/staff/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  deleteStaff: (id) => fetch(`${API}/staff/${id}`, { method: 'DELETE', headers: getHeaders() }).then(r => r.json()),

  // Order History (all orders, any status)
  getOrderHistory: (rid, params = '') => fetch(`${API}/orders/${rid}?limit=200${params}`, { headers: getHeaders() }).then(r => r.json()),

  // Kitchen
  getMyKitchenOrders: (rid) => fetch(`${API}/orders/${rid}/kitchen/my`, { headers: getHeaders() }).then(r => r.json()),
  getKitchenBoard: (rid) => fetch(`${API}/orders/${rid}/kitchen/board`, { headers: getHeaders() }).then(r => r.json()),
  reassignOrder: (id, data) => fetch(`${API}/orders/${id}/assign`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  getKitchenStaff: (rid) => fetch(`${API}/staff/${rid}/kitchen`, { headers: getHeaders() }).then(r => r.json()),

  // Analytics
  getAnalytics: (rid, params = '') => fetch(`${API}/orders/${rid}/analytics${params}`, { headers: getHeaders() }).then(r => r.json()),
  getCustomers: (rid) => fetch(`${API}/analytics/${rid}/customers`, { headers: getHeaders() }).then(r => r.json()),
  getCustomerByPhone: (rid, phone) => fetch(`${API}/customers/${rid}/${phone}`).then(r => r.json()),
  getCustomerOrders: (customerId) => fetch(`${API}/customers/${customerId}/orders?t=${Date.now()}`, { headers: getHeaders() }).then(r => r.json()),

  // Expenses
  getExpenses: (rid) => fetch(`${API}/expenses/${rid}`, { headers: getHeaders() }).then(r => r.json()),
  createExpense: (rid, data) => fetch(`${API}/expenses/${rid}`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  deleteExpense: (id) => fetch(`${API}/expenses/${id}`, { method: 'DELETE', headers: getHeaders() }).then(r => r.json()),

  // Image upload
  uploadImage: (formData) => fetch(`${API}/upload`, { method: 'POST', headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }, body: formData }).then(r => r.json()),
  
  // Inventory
  getInventory: (rid) => fetch(`${API}/inventory/${rid}`, { headers: getHeaders() }).then(r => r.json()),
  addInventoryItem: (rid, data) => fetch(`${API}/inventory/${rid}`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  updateInventoryItem: (itemId, data) => fetch(`${API}/inventory/item/${itemId}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  deleteInventoryItem: (itemId) => fetch(`${API}/inventory/item/${itemId}`, { method: 'DELETE', headers: getHeaders() }).then(r => r.json()),
  restockInventoryItem: (itemId, data) => fetch(`${API}/inventory/restock/${itemId}`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  updateRecipe: (menuItemId, recipe) => fetch(`${API}/inventory/recipe/${menuItemId}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify({ recipe }) }).then(r => r.json()),

  // Coupons
  getCoupons: (rid) => fetch(`${API}/coupons/${rid}`, { headers: getHeaders() }).then(r => r.json()),
  createCoupon: (rid, data) => fetch(`${API}/coupons/${rid}`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  updateCoupon: (id, data) => fetch(`${API}/coupons/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
  deleteCoupon: (id) => fetch(`${API}/coupons/${id}`, { method: 'DELETE', headers: getHeaders() }).then(r => r.json()),
  validateCoupon: (rid, code, orderTotal) => fetch(`${API}/coupons/${rid}/validate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, orderTotal }) }).then(r => r.json()),

  // Notifications
  getNotifications: (rid) => fetch(`${API}/notifications/${rid}`, { headers: getHeaders() }).then(r => r.json()),
  markNotificationRead: (id) => fetch(`${API}/notifications/${id}/read`, { method: 'POST', headers: getHeaders() }).then(r => r.json()),
  markAllNotificationsRead: (rid) => fetch(`${API}/notifications/${rid}/read-all`, { method: 'POST', headers: getHeaders() }).then(r => r.json()),

  // Marketing
  getMarketingStats: (rid) => fetch(`${API}/marketing/stats/${rid}`, { headers: getHeaders() }).then(r => r.json()),
  getCampaigns: (rid) => fetch(`${API}/marketing/campaigns/${rid}`, { headers: getHeaders() }).then(r => r.json()),
  sendCampaign: (data) => fetch(`${API}/marketing/campaign`, { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(r => r.json()),
};
