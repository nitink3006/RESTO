const mongoose = require('mongoose');

const planSchema = new mongoose.Schema({
  planId: { type: String, required: true, unique: true }, // e.g., 'basic', 'pro', 'enterprise'
  label: { type: String, required: true }, // e.g., 'Basic Plan'
  price: { type: String, required: true }, // e.g., '₹999/mo'
  features: [{ type: String }], // Array of strings e.g., ['Table Booking', 'QR Menu']
  color: { type: String, default: '#888' }, // e.g., '#0984e3'
  isActive: { type: Boolean, default: true },
  displayOrder: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Plan', planSchema);
