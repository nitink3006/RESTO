const mongoose = require('mongoose');
const slugify = require('slugify');

const restaurantSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, unique: true },
  description: { type: String, default: '' },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  hqId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null }, // Null means it's an HQ, otherwise it's a branch
  mealOfDay: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem' }], // Branch-specific meal of the day
  logo: { type: String, default: '' },
  coverImage: { type: String, default: '' },
  cuisine: [{ type: String }],
  address: {
    street: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    pincode: { type: String, default: '' },
    landmark: { type: String, default: '' }
  },
  contact: {
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    website: { type: String, default: '' }
  },
  gstNumber: { type: String, default: '' },
  fssaiNumber: { type: String, default: '' },
  operatingHours: [{
    day: { type: String, enum: ['monday','tuesday','wednesday','thursday','friday','saturday','sunday'] },
    open: { type: String },
    close: { type: String },
    isClosed: { type: Boolean, default: false }
  }],
  qrCodeUrl: { type: String, default: '' },
  settings: {
    currency: { type: String, default: '₹' },
    taxRate: { type: Number, default: 5 },
    serviceCharge: { type: Number, default: 0 },
    autoAcceptOrders: { type: Boolean, default: true },
    enableWhatsApp: { type: Boolean, default: false },
    enableDelivery: { type: Boolean, default: false },
    enableTakeaway: { type: Boolean, default: true },
    enableDineIn: { type: Boolean, default: true },
    enableLoyalty: { type: Boolean, default: false },
    loyaltyRewardPercent: { type: Number, default: 10 },
    loyaltyTiers: {
      bronzeMax: { type: Number, default: 3000 },
      silverMax: { type: Number, default: 8000 },
      goldMax: { type: Number, default: 15000 }
    },
    surgePricingEnabled: { type: Boolean, default: false },
    surgePricingMultiplier: { type: Number, default: 1.05 },
    themeColor: { type: String, default: '#ff6b35' },
    fontFamily: { type: String, default: 'Inter, sans-serif' }
  },
  subscription: {
    plan: { type: String, enum: ['basic', 'pro', 'enterprise'], default: 'basic' },
    expiresAt: { type: Date },
    isActive: { type: Boolean, default: true }
  },
  stats: {
    totalOrders: { type: Number, default: 0 },
    totalRevenue: { type: Number, default: 0 },
    avgRating: { type: Number, default: 0 },
    totalReviews: { type: Number, default: 0 }
  },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

restaurantSchema.pre('save', function(next) {
  // Special handling for demo restaurant - make it clean and working
  if (this.name === 'The Spice Kitchen') {
    this.slug = 'the-spice-kitchen';
    return next();
  }

  if (!this.slug) {
    this.slug = slugify(this.name, { lower: true, strict: true });
  }
  next();
});

module.exports = mongoose.model('Restaurant', restaurantSchema);
