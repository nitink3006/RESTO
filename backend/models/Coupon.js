const mongoose = require('mongoose');

const couponSchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  code: { type: String, required: true, uppercase: true, trim: true },
  discountType: { type: String, enum: ['percentage', 'flat'], default: 'percentage' },
  discountValue: { type: Number, required: true },
  minOrderValue: { type: Number, default: 0 },
  maxDiscount: { type: Number, default: 0 }, // 0 means no limit
  isActive: { type: Boolean, default: true },
  expiryDate: { type: Date },
  usageLimit: { type: Number, default: 0 }, // 0 means unlimited
  usedCount: { type: Number, default: 0 }
}, { timestamps: true });

couponSchema.index({ restaurantId: 1, code: 1 }, { unique: true });

module.exports = mongoose.model('Coupon', couponSchema);
