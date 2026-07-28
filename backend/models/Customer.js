const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  email: { type: String, default: '' },
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  tableId: { type: mongoose.Schema.Types.ObjectId, ref: 'Table' },
  sessionToken: { type: String },
  sessionTokenExpiresAt: { type: Date },
  loyaltyPoints: { type: Number, default: 0 },
  totalSpent: { type: Number, default: 0 },
  totalOrders: { type: Number, default: 0 },
  lastVisit: { type: Date },
  tags: [{ type: String }],
  rfmSegment: { type: String, enum: ['champion', 'loyal', 'potential', 'new', 'at_risk', 'lost', 'unknown'], default: 'new' },
  loyaltyTier: { type: String, enum: ['Bronze', 'Silver', 'Gold', 'Platinum'], default: 'Bronze' },
  dob: { type: Date },
  anniversary: { type: Date },
  marketingOptIn: { type: Boolean, default: true },
  preferences: {
    isVeg: { type: Boolean, default: null },
    spiceLevel: { type: String, default: '' },
    allergies: [{ type: String }],
    favoriteItems: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem' }]
  },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

const crypto = require('crypto');

customerSchema.pre('save', function (next) {
  if (!this.isModified('sessionToken') || !this.sessionToken) {
    return next();
  }
  // Prevent hijacking by storing one-way hash
  this.sessionToken = crypto.createHash('sha256').update(this.sessionToken).digest('hex');
  next();
});

customerSchema.methods.matchSessionToken = function (enteredToken) {
  if (this.sessionTokenExpiresAt && new Date() > this.sessionTokenExpiresAt) {
    return false;
  }
  const hashedToken = crypto.createHash('sha256').update(enteredToken).digest('hex');
  return hashedToken === this.sessionToken;
};

customerSchema.index({ restaurantId: 1, phone: 1 });
customerSchema.index({ restaurantId: 1, tableId: 1 });
customerSchema.index({ restaurantId: 1, totalSpent: -1 });
customerSchema.index({ restaurantId: 1, rfmSegment: 1 });
customerSchema.index({ restaurantId: 1, isActive: 1 });
customerSchema.index({ sessionToken: 1 });

module.exports = mongoose.model('Customer', customerSchema);
