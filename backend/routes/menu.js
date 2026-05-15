const express = require('express');
const router = express.Router();
const { createCategory, getCategories, updateCategory, deleteCategory, createMenuItem, getMenuItems, updateMenuItem, toggleAvailability, deleteMenuItem, getFullMenu } = require('../controllers/menuController');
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
router.patch('/items/:id/availability', protect, authorize('owner', 'staff', 'waiter', 'superadmin'), toggleAvailability);
router.delete('/items/:id', protect, authorize('owner', 'staff', 'superadmin'), deleteMenuItem);

// Full menu (public)
router.get('/:restaurantId/full', getFullMenu);

module.exports = router;
