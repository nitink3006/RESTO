const express = require('express');
const router = express.Router();
const { createRestaurant, getRestaurant, getRestaurantBySlug, updateRestaurant, getMyRestaurant, regenerateQR, getAllRestaurants, createBranch, getBranches, getPublicBranches, seedDemo } = require('../controllers/restaurantController');
const { protect, authorize } = require('../middleware/auth');
const validateRequest = require('../middleware/validateRequest');
const { createRestaurantSchema, updateRestaurantSchema } = require('../validations/restaurant.validation');

router.get('/all', protect, authorize('superadmin'), getAllRestaurants);
router.post('/', protect, authorize('owner', 'superadmin'), validateRequest(createRestaurantSchema), createRestaurant);
router.get('/my/restaurant', protect, getMyRestaurant);
router.get('/slug/:slug', getRestaurantBySlug);
router.get('/:id/public-branches', getPublicBranches);
router.post('/seed-demo', protect, authorize('superadmin'), seedDemo);
router.get('/:id', protect, getRestaurant);
router.put('/:id', protect, authorize('owner', 'superadmin', 'manager'), validateRequest(updateRestaurantSchema), updateRestaurant);
router.post('/:id/qr', protect, authorize('owner', 'superadmin', 'manager'), regenerateQR);
router.post('/:id/branches', protect, authorize('owner', 'superadmin'), validateRequest(createRestaurantSchema), createBranch);
router.get('/:id/branches', protect, authorize('owner', 'manager', 'superadmin'), getBranches);

module.exports = router;
