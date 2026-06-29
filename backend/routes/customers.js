const express = require('express');
const router = express.Router();
const { getCustomerByPhone, getCustomerOrders } = require('../controllers/customerController');
const { protect, authorize } = require('../middleware/auth');

router.get('/:customerId/orders', protect, authorize('owner', 'superadmin', 'manager'), getCustomerOrders);

// Public route to get customer by phone (used in QR menu)
router.get('/:restaurantId/:phone', getCustomerByPhone);

module.exports = router;
