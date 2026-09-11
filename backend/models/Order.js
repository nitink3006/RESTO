const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 },
  customizations: [{
    name: { type: String },
    selected: { type: String },
    price: { type: Number, default: 0 }
  }],
  notes: { type: String, default: '' },
  status: { type: String, enum: ['pending', 'confirmed', 'preparing', 'ready', 'served', 'cancelled'], default: 'pending' },
  prepStartedAt: { type: Date },
  readyAt: { type: Date },
  servedAt: { type: Date },
  isVeg: { type: Boolean }
}, { _id: true });

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, unique: true },
  accessToken: { type: String, default: () => require('crypto').randomBytes(16).toString('hex') },
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
  customerInfo: {
    name: { type: String },
    phone: { type: String }
  },
  tableId: { type: mongoose.Schema.Types.ObjectId, ref: 'Table' },
  items: [orderItemSchema],
  orderType: { type: String, enum: ['dine-in', 'takeaway', 'delivery', 'aggregator'], default: 'dine-in' },
  status: { type: String, enum: ['pending', 'confirmed', 'preparing', 'ready', 'served', 'completed', 'cancelled'], default: 'pending' },
  source: { type: String, enum: ['qr-menu', 'pos', 'whatsapp', 'phone', 'zomato', 'swiggy', 'website'], default: 'qr-menu' },
  subtotal: { type: Number, default: 0 },
  taxAmount: { type: Number, default: 0 },
  serviceCharge: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  paymentStatus: { type: String, enum: ['unpaid', 'paid', 'partial', 'refunded'], default: 'unpaid' },
  paymentMethod: { type: String, enum: ['cash', 'upi', 'card', 'wallet', 'online', 'split', ''], default: '' },
  paymentProviderOrderId: { type: String, default: '' },
  paymentProviderPaymentId: { type: String, default: '' },
  splitPayments: [{
    customerName: { type: String },
    amount: { type: Number },
    method: { type: String },
    isPaid: { type: Boolean, default: false }
  }],
  waiterNotes: { type: String, default: '' },
  kitchenNotes: { type: String, default: '' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  servedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  estimatedPrepTime: { type: Number, default: 0 },
  actualPrepTime: { type: Number, default: 0 },
  feedback: {
    rating: { type: Number, min: 1, max: 5 },
    comment: { type: String },
    submittedAt: { type: Date }
  },
  loyaltyPointsEarned: { type: Number, default: 0 },
  loyaltyPointsRedeemed: { type: Number, default: 0 },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  assignedAt: { type: Date }
}, { timestamps: true });

orderSchema.pre('save', async function(next) {
  if (!this.orderNumber) {
    const Counter = require('./Counter');
    const dateStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const shortRestId = this.restaurantId.toString().slice(-4).toUpperCase();
    
    const counterId = `order_${shortRestId}_${dateStr}`;
    
    const counter = await Counter.findByIdAndUpdate(
      counterId,
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );

    this.orderNumber = `ORD-${shortRestId}-${dateStr}-${String(counter.seq).padStart(4, '0')}`;
  }
  next();
});

orderSchema.index({ restaurantId: 1, createdAt: -1 });
orderSchema.index({ restaurantId: 1, status: 1, createdAt: -1 });
orderSchema.index({ restaurantId: 1, status: 1 });
orderSchema.index({ restaurantId: 1, orderType: 1 });
orderSchema.index({ restaurantId: 1, paymentStatus: 1 });
orderSchema.index({ restaurantId: 1, assignedTo: 1, status: 1 });
orderSchema.index({ tableId: 1, status: 1 });
orderSchema.index({ restaurantId: 1, 'customerInfo.phone': 1 });

module.exports = mongoose.model('Order', orderSchema);
