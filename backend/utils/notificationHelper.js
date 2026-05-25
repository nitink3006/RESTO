const Notification = require('../models/Notification');

/**
 * Send a role-based notification and emit a socket event.
 * @param {String} restaurantId - The ID of the restaurant
 * @param {Object} io - Socket.io instance
 * @param {Object} data - { message, type, targetRoles, link }
 */
exports.sendNotification = async (restaurantId, io, data) => {
  try {
    const { message, type = 'system', targetRoles, link = '' } = data;
    
    // Save to DB
    const notification = await Notification.create({
      restaurantId,
      message,
      type,
      targetRoles,
      link
    });

    // Emit to socket room for the restaurant
    if (io) {
      io.to(`restaurant_${restaurantId}`).emit('notification', notification);
    }

    return notification;
  } catch (error) {
    console.error('Error sending notification:', error);
  }
};
