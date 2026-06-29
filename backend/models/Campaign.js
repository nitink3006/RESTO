const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  targetSegment: { type: String, required: true },
  offerCode: { type: String, default: '' },
  message: { type: String, required: true },
  targetedCount: { type: Number, default: 0 },
  status: { type: String, enum: ['sent', 'failed'], default: 'sent' },
  sentAt: { type: Date, default: Date.now },
  revenueGenerated: { type: Number, default: 0 },
  usageCount: { type: Number, default: 0 }
}, { timestamps: true });

campaignSchema.index({ restaurantId: 1, sentAt: -1 });

module.exports = mongoose.model('Campaign', campaignSchema);
