const express = require('express');
const router = express.Router();
const { createCategory, getCategories, updateCategory, deleteCategory, createMenuItem, getMenuItems, updateMenuItem, toggleAvailability, toggleMealOfDay, deleteMenuItem, getFullMenu, createCombo, getCombos, updateCombo, deleteCombo } = require('../controllers/menuController');
const { protect, authorize, tenantCheck } = require('../middleware/auth');
const MenuCategory = require('../models/MenuCategory');
const MenuItem = require('../models/MenuItem');
const Combo = require('../models/Combo');
const upload = require('../middleware/upload');
const validateFile = require('../middleware/validateFile');

const validateRequest = require('../middleware/validateRequest');
const { updateBranchOverrideSchema } = require('../validations/menu.validation');

// Categories
router.post('/:restaurantId/categories', protect, authorize('owner', 'manager', 'staff', 'superadmin'), tenantCheck(), createCategory);
router.get('/:restaurantId/categories', getCategories);
router.put('/categories/:id', protect, authorize('owner', 'manager', 'staff', 'superadmin'), tenantCheck(MenuCategory), updateCategory);
router.delete('/categories/:id', protect, authorize('owner', 'manager', 'staff', 'superadmin'), tenantCheck(MenuCategory), deleteCategory);

// Menu Items
router.post('/:restaurantId/items', protect, authorize('owner', 'manager', 'staff', 'superadmin'), tenantCheck(), upload.single('image'), validateFile, createMenuItem);
router.get('/:restaurantId/items', getMenuItems);
router.put('/items/:id', protect, authorize('owner', 'manager', 'staff', 'superadmin'), tenantCheck(MenuItem), upload.single('image'), validateFile, updateMenuItem);
router.patch('/items/:id/availability', protect, authorize('owner', 'manager', 'staff', 'waiter', 'superadmin'), tenantCheck(MenuItem), toggleAvailability);
router.patch('/items/:id/meal-of-day', protect, authorize('owner', 'manager', 'staff', 'superadmin'), tenantCheck(MenuItem), toggleMealOfDay);
router.patch('/items/:id/override', protect, authorize('owner', 'manager', 'superadmin'), tenantCheck(MenuItem), validateRequest(updateBranchOverrideSchema), require('../controllers/menuController').updateBranchOverride);
router.delete('/items/:id', protect, authorize('owner', 'manager', 'staff', 'superadmin'), tenantCheck(MenuItem), deleteMenuItem);

// Combos
router.post('/:restaurantId/combos', protect, authorize('owner', 'manager', 'staff', 'superadmin'), tenantCheck(), createCombo);
router.get('/:restaurantId/combos', getCombos);
router.put('/combos/:id', protect, authorize('owner', 'manager', 'staff', 'superadmin'), tenantCheck(Combo), updateCombo);
router.delete('/combos/:id', protect, authorize('owner', 'manager', 'staff', 'superadmin'), tenantCheck(Combo), deleteCombo);

// Full menu (public)
router.get('/:restaurantId/full', getFullMenu);

module.exports = router;
