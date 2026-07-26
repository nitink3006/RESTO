const express = require('express');
const router = express.Router();
const { getNotifications, markAsRead, markAllAsRead } = require('../controllers/notificationController');
const { protect, tenantCheck } = require('../middleware/auth');
const Notification = require('../models/Notification');

router.use(protect);

router.get('/:restaurantId', tenantCheck(), getNotifications);
router.post('/:id/read', tenantCheck(Notification), markAsRead);
router.post('/:restaurantId/read-all', tenantCheck(), markAllAsRead);

module.exports = router;
