const express = require('express');
const router = express.Router();
const { createCoupon, getCoupons, updateCoupon, deleteCoupon, validateCoupon } = require('../controllers/couponController');
const { protect, authorize, tenantCheck } = require('../middleware/auth');
const Coupon = require('../models/Coupon');
const rateLimit = require('express-rate-limit');

const validateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit each IP to 10 validation attempts per window
  message: { success: false, message: 'Too many coupon validation attempts. Please try again later.' }
});

router.post('/:restaurantId', protect, authorize('owner', 'manager', 'superadmin'), tenantCheck(), createCoupon);
router.get('/:restaurantId', protect, authorize('owner', 'manager', 'staff', 'superadmin'), tenantCheck(), getCoupons);
router.put('/:id', protect, authorize('owner', 'manager', 'superadmin'), tenantCheck(Coupon), updateCoupon);
router.delete('/:id', protect, authorize('owner', 'manager', 'superadmin'), tenantCheck(Coupon), deleteCoupon);
router.post('/:restaurantId/validate', validateLimiter, validateCoupon); // public

module.exports = router;
