const mongoose = require('mongoose');

const inventoryItemSchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, enum: ['vegetable', 'fruit', 'dairy', 'meat', 'grain', 'spice', 'oil', 'beverage', 'packaging', 'other'], default: 'other' },
  unit: { type: String, enum: ['kg', 'g', 'l', 'ml', 'pcs', 'dozen', 'box'], default: 'kg' },
  currentStock: { type: Number, default: 0 },
  minStock: { type: Number, default: 0 },
  maxStock: { type: Number, default: 100 },
  costPerUnit: { type: Number, default: 0 },
  supplier: { type: String, default: '' },
  supplierPhone: { type: String, default: '' },
  lastRestocked: { type: Date },
  expiryDate: { type: Date },
  isPerishable: { type: Boolean, default: false },
  storageTemp: { type: String, default: '' },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

inventoryItemSchema.index({ restaurantId: 1 });

module.exports = mongoose.model('InventoryItem', inventoryItemSchema);
