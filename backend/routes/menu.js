const express = require('express');
const router = express.Router();
const { createCategory, getCategories, updateCategory, deleteCategory, createMenuItem, getMenuItems, updateMenuItem, toggleAvailability, toggleMealOfDay, deleteMenuItem, getFullMenu, createCombo, getCombos, updateCombo, deleteCombo } = require('../controllers/menuController');
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Categories
router.post('/:restaurantId/categories', protect, authorize('owner', 'staff', 'superadmin'), createCategory);
router.get('/:restaurantId/categories', getCategories);
router.put('/categories/:id', protect, authorize('owner', 'staff', 'superadmin'), updateCategory);
router.delete('/categories/:id', protect, authorize('owner', 'staff', 'superadmin'), deleteCategory);

// Menu Items
router.post('/:restaurantId/items', protect, authorize('owner', 'staff', 'superadmin'), upload.single('image'), createMenuItem);
router.get('/:restaurantId/items', getMenuItems);
router.put('/items/:id', protect, authorize('owner', 'staff', 'superadmin'), upload.single('image'), updateMenuItem);
router.patch('/items/:id/availability', protect, authorize('owner', 'manager', 'staff', 'waiter', 'superadmin'), toggleAvailability);
router.patch('/items/:id/meal-of-day', protect, authorize('owner', 'manager', 'staff', 'superadmin'), toggleMealOfDay);
router.patch('/items/:id/override', protect, authorize('owner', 'manager', 'superadmin'), require('../controllers/menuController').updateBranchOverride);
router.delete('/items/:id', protect, authorize('owner', 'staff', 'superadmin'), deleteMenuItem);

// Combos
router.post('/:restaurantId/combos', protect, authorize('owner', 'staff', 'superadmin'), createCombo);
router.get('/:restaurantId/combos', getCombos);
router.put('/combos/:id', protect, authorize('owner', 'staff', 'superadmin'), updateCombo);
router.delete('/combos/:id', protect, authorize('owner', 'staff', 'superadmin'), deleteCombo);

// Full menu (public)
router.get('/:restaurantId/full', getFullMenu);

module.exports = router;
