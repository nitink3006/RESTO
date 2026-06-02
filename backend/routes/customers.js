const express = require('express');
const router = express.Router();
const { getCustomerByPhone } = require('../controllers/customerController');

// Public route to get customer by phone (used in QR menu)
router.get('/:restaurantId/:phone', getCustomerByPhone);

module.exports = router;
