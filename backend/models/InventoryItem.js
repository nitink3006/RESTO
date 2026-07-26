const mongoose = require('mongoose');

const inventoryItemSchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  name: { type: String, required: true },
  category: { type: String, enum: ['dairy', 'vegetables', 'meat', 'spices', 'dry_goods', 'beverages', 'packaging', 'other'], default: 'other' },
  unit: { type: String, enum: ['kg', 'g', 'l', 'ml', 'pcs', 'packets'], required: true },
  currentStock: { type: Number, default: 0 },
  lowStockAlert: { type: Number, default: 5 }, // when currentStock drops below this, alert
  costPerUnit: { type: Number, default: 0 },
  lastRestockedAt: { type: Date }
}, { timestamps: true });

inventoryItemSchema.index({ restaurantId: 1, name: 1 });
inventoryItemSchema.index({ restaurantId: 1, category: 1 });

module.exports = mongoose.model('InventoryItem', inventoryItemSchema);
