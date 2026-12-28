const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  message: { type: String, required: true },
  type: { type: String, enum: ['order', 'system', 'table', 'payment', 'alert'], default: 'system' },
  targetRoles: [{ type: String, enum: ['superadmin', 'owner', 'manager', 'kitchen', 'waiter', 'staff'] }],
  link: { type: String, default: '' },
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  createdAt: { type: Date, default: Date.now, expires: 604800 } // Auto-delete after 7 days (7 * 24 * 60 * 60 seconds)
});

module.exports = mongoose.model('Notification', notificationSchema);
