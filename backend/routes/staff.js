const express = require('express');
const router = express.Router();
const { addStaff, getStaff, updateStaff, deleteStaff, getKitchenStaff } = require('../controllers/staffController');
const { protect, authorize } = require('../middleware/auth');

router.post('/:restaurantId', protect, authorize('owner', 'superadmin'), addStaff);
router.get('/:restaurantId/kitchen', protect, authorize('owner', 'superadmin', 'kitchen'), getKitchenStaff);
router.get('/:restaurantId', protect, authorize('owner', 'superadmin'), getStaff);
router.put('/:id', protect, authorize('owner', 'superadmin'), updateStaff);
router.delete('/:id', protect, authorize('owner', 'superadmin'), deleteStaff);

module.exports = router;
