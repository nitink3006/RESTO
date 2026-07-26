const express = require('express');
const router = express.Router();
const { addStaff, getStaff, updateStaff, deleteStaff, getKitchenStaff } = require('../controllers/staffController');
const { protect, authorize, tenantCheck, preventRoleEscalation } = require('../middleware/auth');
const User = require('../models/User');

router.post('/:restaurantId', protect, tenantCheck(), authorize('owner', 'manager', 'superadmin'), preventRoleEscalation, addStaff);
router.get('/:restaurantId/kitchen', protect, tenantCheck(), authorize('owner', 'manager', 'superadmin', 'kitchen'), getKitchenStaff);
router.get('/:restaurantId', protect, tenantCheck(), authorize('owner', 'manager', 'superadmin'), getStaff);
router.put('/:id', protect, tenantCheck(User), authorize('owner', 'manager', 'superadmin'), preventRoleEscalation, updateStaff);
router.delete('/:id', protect, tenantCheck(User), authorize('owner', 'manager', 'superadmin'), deleteStaff);

module.exports = router;
