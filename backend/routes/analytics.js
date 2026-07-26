const express = require('express');
const router = express.Router();
const { getDashboardStats, getCustomerAnalytics } = require('../controllers/analyticsController');
const { protect, authorize, tenantCheck } = require('../middleware/auth');

router.get('/:restaurantId/dashboard', protect, authorize('owner', 'manager', 'staff', 'superadmin'), tenantCheck(), getDashboardStats);
router.get('/:restaurantId/customers', protect, authorize('owner', 'manager', 'staff', 'superadmin'), tenantCheck(), getCustomerAnalytics);

module.exports = router;
