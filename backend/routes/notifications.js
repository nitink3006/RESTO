const express = require('express');
const router = express.Router();
const { getNotifications, markAsRead, markAllAsRead } = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/:restaurantId', getNotifications);
router.post('/:id/read', markAsRead);
router.post('/:restaurantId/read-all', markAllAsRead);

module.exports = router;
