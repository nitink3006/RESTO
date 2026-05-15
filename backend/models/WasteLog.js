const mongoose = require('mongoose');

const wasteLogSchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  itemName: { type: String, required: true },
  quantity: { type: Number, required: true },
  unit: { type: String, default: 'kg' },
  reason: { type: String, enum: ['expired', 'overcooked', 'burnt', 'dropped', 'spoiled', 'over_prepared', 'customer_return', 'other'], required: true },
  costLoss: { type: Number, default: 0 },
  loggedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  notes: { type: String, default: '' }
}, { timestamps: true });

wasteLogSchema.index({ restaurantId: 1, createdAt: -1 });

module.exports = mongoose.model('WasteLog', wasteLogSchema);
