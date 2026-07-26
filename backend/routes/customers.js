const express = require('express');
const router = express.Router();
const { getCustomerByPhone, getCustomerOrders } = require('../controllers/customerController');
const { protect, authorize, tenantCheck, optionalProtect } = require('../middleware/auth');
const Customer = require('../models/Customer');

router.get('/:customerId/orders', protect, authorize('owner', 'superadmin', 'manager'), tenantCheck(Customer), getCustomerOrders);

// Public route to get customer by phone (used in QR menu)
router.get('/:restaurantId/:phone', optionalProtect, getCustomerByPhone);

module.exports = router;
