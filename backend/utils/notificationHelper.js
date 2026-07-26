const Notification = require('../models/Notification');

// Simple In-Memory Queue for processing notifications in the background
// This prevents DB connection starvation if 100s of notifications are triggered simultaneously.
const notificationQueue = [];
let isProcessingQueue = false;

const processQueue = async () => {
  if (isProcessingQueue || notificationQueue.length === 0) return;
  isProcessingQueue = true;

  while (notificationQueue.length > 0) {
    const { restaurantId, io, data, resolve, reject } = notificationQueue.shift();
    try {
      const { message, type = 'system', targetRoles, link = '' } = data;
      
      const notification = await Notification.create({
        restaurantId,
        message,
        type,
        targetRoles,
        link
      });

      if (io) {
        io.to(`restaurant_${restaurantId}`).emit('notification', notification);
      }
      if (resolve) resolve(notification);
    } catch (error) {
      console.error('Error processing notification in queue:', error);
      if (reject) reject(error);
    }
  }

  isProcessingQueue = false;
};

/**
 * Send a role-based notification and emit a socket event.
 * Now enqueues the notification for background processing.
 */
exports.sendNotification = (restaurantId, io, data) => {
  return new Promise((resolve, reject) => {
    notificationQueue.push({ restaurantId, io, data, resolve, reject });
    // Trigger queue processing asynchronously
    setImmediate(processQueue);
  });
};
