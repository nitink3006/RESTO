const Notification = require('../models/Notification');
const Restaurant = require('../models/Restaurant');

// @desc    Get notifications for current user's role
// @route   GET /api/notifications/:restaurantId
exports.getNotifications = async (req, res) => {
  try {
    const { restaurantId } = req.params;
    
    // For superadmin, owner, manager, we might show all, but targetRoles filter is better
    const role = req.user.role;
    
    // Find all notifications for this restaurant where targetRoles includes user's role
    // (Superadmin or owner might see everything, so let's check)
    let filter = { restaurantId };
    
    if (role !== 'superadmin' && role !== 'owner') {
      filter.targetRoles = role;
    }

    const notifications = await Notification.find(filter)
      .sort('-createdAt')
      .limit(50); // Fetch latest 50

    // Compute unread count for THIS user
    const userIdStr = req.user._id.toString();
    const unreadCount = notifications.filter(n => !n.readBy.some(id => id.toString() === userIdStr)).length;

    res.json({ success: true, data: notifications, unreadCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Mark a single notification as read
// @route   POST /api/notifications/:id/read
exports.markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) return res.status(404).json({ success: false, message: 'Notification not found' });

    if (!notification.readBy.includes(req.user._id)) {
      notification.readBy.push(req.user._id);
      await notification.save();
    }

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Mark all fetched notifications as read
// @route   POST /api/notifications/:restaurantId/read-all
exports.markAllAsRead = async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const role = req.user.role;
    
    let filter = { restaurantId };
    if (role !== 'superadmin' && role !== 'owner') {
      filter.targetRoles = role;
    }

    const notifications = await Notification.find(filter);

    const promises = notifications.map(async (notification) => {
      if (!notification.readBy.includes(req.user._id)) {
        notification.readBy.push(req.user._id);
        return notification.save();
      }
    });

    await Promise.all(promises);

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
