const express = require('express');
const router = express.Router();
const { createRestaurant, getRestaurant, getRestaurantBySlug, updateRestaurant, getMyRestaurant, regenerateQR, getAllRestaurants, createBranch, getBranches, getPublicBranches, seedDemo } = require('../controllers/restaurantController');
const { protect, authorize } = require('../middleware/auth');

router.get('/all', protect, authorize('superadmin'), getAllRestaurants);
router.post('/', protect, authorize('owner', 'superadmin'), createRestaurant);
router.get('/my/restaurant', protect, getMyRestaurant);
router.get('/slug/:slug', getRestaurantBySlug);
router.get('/:id/public-branches', getPublicBranches);
router.post('/seed-demo', seedDemo);
router.get('/:id', getRestaurant);
router.put('/:id', protect, authorize('owner', 'superadmin', 'manager'), updateRestaurant);
router.post('/:id/qr', protect, authorize('owner', 'superadmin', 'manager'), regenerateQR);
router.post('/:id/branches', protect, authorize('owner', 'superadmin'), createBranch);
router.get('/:id/branches', protect, authorize('owner', 'superadmin'), getBranches);

module.exports = router;
