const express = require('express');
const router = express.Router();
const { createCoupon, getCoupons, updateCoupon, deleteCoupon, validateCoupon } = require('../controllers/couponController');
const { protect, authorize } = require('../middleware/auth');

router.post('/:restaurantId', protect, authorize('owner', 'superadmin'), createCoupon);
router.get('/:restaurantId', protect, authorize('owner', 'staff', 'superadmin'), getCoupons);
router.put('/:id', protect, authorize('owner', 'superadmin'), updateCoupon);
router.delete('/:id', protect, authorize('owner', 'superadmin'), deleteCoupon);
router.post('/:restaurantId/validate', validateCoupon); // public

module.exports = router;
