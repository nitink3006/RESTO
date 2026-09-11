const express = require('express');
const router = express.Router();
const { getCustomerByPhone, getCustomerOrders } = require('../controllers/customerController');
const { protect, authorize, tenantCheck, optionalProtect } = require('../middleware/auth');
const Customer = require('../models/Customer');
const rateLimit = require('express-rate-limit');

const customerLookupLimiter = rateLimit({
	windowMs: 15 * 60 * 1000,
	max: 20,
	standardHeaders: true,
	legacyHeaders: false,
	message: { success: false, message: 'Too many customer lookup attempts. Please try again later.' }
});

router.get('/:customerId/orders', protect, authorize('owner', 'superadmin', 'manager'), tenantCheck(Customer), getCustomerOrders);

// Public route to get customer by phone (used in QR menu)
router.get('/:restaurantId/:phone', customerLookupLimiter, optionalProtect, getCustomerByPhone);

module.exports = router;
