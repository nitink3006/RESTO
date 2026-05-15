const mongoose = require('mongoose');

const menuItemSchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuCategory', required: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  price: { type: Number, required: true },
  discountPrice: { type: Number, default: 0 },
  image: { type: String, default: '' },
  isVeg: { type: Boolean, default: true },
  isAvailable: { type: Boolean, default: true },
  preparationTime: { type: Number, default: 15 },
  calories: { type: Number, default: 0 },
  tags: [{ type: String }],
  customizations: [{
    name: { type: String },
    required: { type: Boolean, default: false },
    maxSelect: { type: Number, default: 1 },
    options: [{
      label: { type: String },
      price: { type: Number, default: 0 }
    }]
  }],
  ingredients: [{ type: String }],
  allergens: [{ type: String }],
  pairsWith: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem' }],
  salesCount: { type: Number, default: 0 },
  displayOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

menuItemSchema.index({ restaurantId: 1, categoryId: 1 });
menuItemSchema.index({ restaurantId: 1, isAvailable: 1 });

module.exports = mongoose.model('MenuItem', menuItemSchema);
