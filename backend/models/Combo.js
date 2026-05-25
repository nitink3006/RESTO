const mongoose = require('mongoose');

const comboSchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  image: { type: String, default: '' },
  items: [{
    menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    quantity: { type: Number, default: 1 }
  }],
  originalPrice: { type: Number, default: 0 },   // sum of individual item prices
  comboPrice: { type: Number, required: true },    // discounted combo price
  isVeg: { type: Boolean, default: true },
  isAvailable: { type: Boolean, default: true },
  isActive: { type: Boolean, default: true },
  displayOrder: { type: Number, default: 0 },
  tags: [{ type: String }],
  salesCount: { type: Number, default: 0 },
  validFrom: { type: String, default: '' },  // time like "11:00"
  validTo: { type: String, default: '' }     // time like "15:00"
}, { timestamps: true });

comboSchema.index({ restaurantId: 1, isActive: 1 });

module.exports = mongoose.model('Combo', comboSchema);
