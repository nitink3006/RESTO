const mongoose = require('mongoose');

const tableSchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  tableNumber: { type: String, required: true },
  capacity: { type: Number, default: 4 },
  floor: { type: String, default: 'Ground' },
  section: { type: String, default: 'Main' },
  status: { type: String, enum: ['available', 'occupied', 'reserved', 'maintenance'], default: 'available' },
  currentOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
  shape: { type: String, enum: ['square', 'round', 'rectangle'], default: 'square' },
  position: { x: { type: Number, default: 0 }, y: { type: Number, default: 0 } },
  assignedWaiter: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  customerName: { type: String },
  customerPhone: { type: String },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

tableSchema.index({ restaurantId: 1, tableNumber: 1 }, { unique: true });
tableSchema.index({ restaurantId: 1, status: 1 });
tableSchema.index({ restaurantId: 1, assignedWaiter: 1 });
tableSchema.index({ restaurantId: 1, isActive: 1 });

module.exports = mongoose.model('Table', tableSchema);
