const express = require('express');
const router = express.Router();
const { getDashboardStats, getCustomerAnalytics } = require('../controllers/analyticsController');
const { protect, authorize } = require('../middleware/auth');

router.get('/:restaurantId/dashboard', protect, authorize('owner', 'staff', 'superadmin'), getDashboardStats);
router.get('/:restaurantId/customers', protect, authorize('owner', 'staff', 'superadmin'), getCustomerAnalytics);

module.exports = router;
