const express = require('express');
const router = express.Router();
const { createOrder, getOrders, updateOrderStatus, updateItemStatus, updatePayment, getOrder, addItemsToOrder, getAnalytics, getKitchenOrders, getKitchenBoard, reassignOrder, submitReview } = require('../controllers/orderController');
const { protect, optionalProtect, authorize } = require('../middleware/auth');

router.post('/', optionalProtect, createOrder);
router.post('/:id/review', submitReview); // public/QR
router.get('/:restaurantId/analytics', protect, authorize('owner', 'superadmin'), getAnalytics);
router.get('/:restaurantId/kitchen/my', protect, authorize('kitchen'), getKitchenOrders);
router.get('/:restaurantId/kitchen/board', protect, authorize('owner', 'superadmin'), getKitchenBoard);
router.get('/:restaurantId', protect, authorize('owner', 'staff', 'waiter', 'kitchen', 'superadmin'), getOrders);
router.get('/single/:id', getOrder);
router.patch('/:id/status', protect, authorize('owner', 'staff', 'waiter', 'kitchen', 'superadmin'), updateOrderStatus);
router.patch('/:orderId/items/:itemId/status', protect, authorize('owner', 'staff', 'kitchen', 'superadmin'), updateItemStatus);
router.patch('/:id/payment', protect, authorize('owner', 'staff', 'superadmin'), updatePayment);
router.patch('/:id/assign', protect, authorize('owner', 'superadmin'), reassignOrder);
router.post('/:id/items', protect, authorize('owner', 'staff', 'waiter', 'superadmin'), addItemsToOrder);

module.exports = router;
