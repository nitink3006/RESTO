/**
 * Abstracted Socket.io Event Emitter
 * Helps to decouple WebSocket logic from HTTP controllers.
 */

/**
 * Emit an event to a specific restaurant's room.
 * @param {Object} io - Socket.io instance
 * @param {String} restaurantId - The restaurant ID
 * @param {String} eventName - The socket event name (e.g. 'orderUpdate')
 * @param {Object} data - The payload to send
 */
exports.emitToRestaurant = (io, restaurantId, eventName, data) => {
  if (io) {
    io.to(`restaurant_${restaurantId}`).emit(eventName, data);
  }
};

/**
 * Emit an event to a specific restaurant's public room (e.g. for customer menu).
 * @param {Object} io - Socket.io instance
 * @param {String} restaurantId - The restaurant ID
 * @param {String} eventName - The socket event name (e.g. 'tableUpdate')
 * @param {Object} data - The payload to send
 */
exports.emitToPublic = (io, restaurantId, eventName, data) => {
  if (io) {
    io.to(`restaurant_${restaurantId}_public`).emit(eventName, data);
  }
};
