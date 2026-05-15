const express = require('express');
const router = express.Router();
const { createRestaurant, getRestaurant, getRestaurantBySlug, updateRestaurant, getMyRestaurant, regenerateQR, getAllRestaurants } = require('../controllers/restaurantController');
const { protect, authorize } = require('../middleware/auth');

router.get('/all', protect, authorize('superadmin'), getAllRestaurants);
router.post('/', protect, authorize('owner', 'superadmin'), createRestaurant);
router.get('/my/restaurant', protect, getMyRestaurant);
router.get('/slug/:slug', getRestaurantBySlug);
router.get('/:id', getRestaurant);
router.put('/:id', protect, authorize('owner', 'superadmin'), updateRestaurant);
router.post('/:id/qr', protect, authorize('owner', 'superadmin'), regenerateQR);

module.exports = router;
