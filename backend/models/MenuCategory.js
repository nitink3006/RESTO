const mongoose = require('mongoose');

const menuCategorySchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  image: { type: String, default: '' },
  displayOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  availableFrom: { type: String, default: '' }, // e.g., '08:00'
  availableTo: { type: String, default: '' } // e.g., '11:00'
}, { timestamps: true });

menuCategorySchema.index({ restaurantId: 1, displayOrder: 1 });

module.exports = mongoose.model('MenuCategory', menuCategorySchema);
