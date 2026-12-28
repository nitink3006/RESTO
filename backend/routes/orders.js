const express = require('express');
const router = express.Router();
const { createOrder, getOrders, updateOrderStatus, updateItemStatus, updatePayment, getOrder, addItemsToOrder, getAnalytics, getKitchenOrders, getKitchenBoard, reassignOrder, submitReview, createOnlinePayment, verifyOnlinePayment, requestPaymentMethod } = require('../controllers/orderController');
const { protect, optionalProtect, authorize, tenantCheck } = require('../middleware/auth');
const validateRequest = require('../middleware/validateRequest');
const { createOrderSchema, submitReviewSchema, addItemsToOrderSchema } = require('../validations/order.validation');
const Order = require('../models/Order');
const rateLimit = require('express-rate-limit');

const publicOrderLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 15, // Per table/session (prevents blocking all guests sharing restaurant Wi-Fi)
  skip: (req) => !!req.user,
  keyGenerator: (req) => {
    const sessionToken = req.headers['x-session-token'];
    if (sessionToken) return `sess:${sessionToken}`;
    const restId = req.body?.restaurantId || 'unknown';
    const tableId = req.body?.tableId;
    if (tableId) return `tbl:${restId}:${tableId}`;
    return `ip:${req.ip}`;
  },
  message: { success: false, message: 'Too many orders from this table right now. Please wait a few minutes.' }
});

const publicReviewLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 25,
  skip: (req) => !!req.user,
  message: { success: false, message: 'Too many review submissions. Please try again later.' }
});

router.post('/', optionalProtect, publicOrderLimiter, validateRequest(createOrderSchema), createOrder);
router.post('/:id/review', optionalProtect, publicReviewLimiter, validateRequest(submitReviewSchema), submitReview);
const analyticsLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 20, // limit each IP to 20 requests per windowMs
  message: { success: false, message: 'Too many analytics requests, please try again later.' }
});

router.get('/:restaurantId/analytics', protect, authorize('owner', 'manager', 'superadmin'), tenantCheck(), analyticsLimiter, getAnalytics);
router.get('/:restaurantId/kitchen/my', protect, authorize('kitchen'), tenantCheck(), getKitchenOrders);
router.get('/:restaurantId/kitchen/board', protect, authorize('owner', 'manager', 'superadmin'), tenantCheck(), getKitchenBoard);
router.get('/:restaurantId', protect, authorize('owner', 'manager', 'staff', 'waiter', 'kitchen', 'superadmin'), tenantCheck(), getOrders);
router.get('/single/:id', optionalProtect, getOrder);
router.post('/:id/payment/order', optionalProtect, createOnlinePayment);
router.post('/:id/payment/request', optionalProtect, requestPaymentMethod);
router.post('/:id/payment/verify', optionalProtect, validateRequest({ body: require('zod').z.object({ razorpay_order_id: require('zod').z.string().min(1), razorpay_payment_id: require('zod').z.string().min(1), razorpay_signature: require('zod').z.string().min(1) }) }), verifyOnlinePayment);
router.patch('/:id/status', protect, authorize('owner', 'manager', 'staff', 'waiter', 'kitchen', 'superadmin'), tenantCheck(Order), updateOrderStatus);
router.patch('/:orderId/items/:itemId/status', protect, authorize('owner', 'manager', 'staff', 'kitchen', 'superadmin'), tenantCheck(Order), updateItemStatus);
router.patch('/:id/payment', protect, authorize('owner', 'manager', 'staff', 'superadmin'), tenantCheck(Order), updatePayment);
router.patch('/:id/assign', protect, authorize('owner', 'manager', 'superadmin'), tenantCheck(Order), reassignOrder);
router.post('/:id/items', protect, authorize('owner', 'manager', 'staff', 'waiter', 'superadmin'), tenantCheck(Order), validateRequest(addItemsToOrderSchema), addItemsToOrder);

module.exports = router;
