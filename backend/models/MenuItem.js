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
  recipe: [{
    inventoryItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryItem' },
    quantityRequired: { type: Number, required: true } // Quantity in the unit of the inventory item
  }],
  ingredients: [{ type: String }],
  allergens: [{ type: String }],
  pairsWith: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem' }],
  salesCount: { type: Number, default: 0 },
  displayOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },

  // Meal of the Day
  isMealOfDay: { type: Boolean, default: false },
  mealOfDayDate: { type: Date, default: null },

  // Branch Specific Overrides
  branchOverrides: [{
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant' },
    price: { type: Number },
    isAvailable: { type: Boolean },
    isMealOfDay: { type: Boolean }
  }],

  // Spice level indicator
  spiceLevel: { type: Number, default: 0, min: 0, max: 3 }, // 0=none, 1=mild, 2=medium, 3=hot

  // Portion size
  portionSize: { type: String, enum: ['small', 'regular', 'large', ''], default: '' },

  // Rating from customer feedback
  rating: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 }
}, { timestamps: true });

menuItemSchema.index({ restaurantId: 1, categoryId: 1 });
menuItemSchema.index({ restaurantId: 1, isAvailable: 1 });
menuItemSchema.index({ restaurantId: 1, isMealOfDay: 1 });
menuItemSchema.index({ restaurantId: 1, salesCount: -1 });

module.exports = mongoose.model('MenuItem', menuItemSchema);
