const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  amount: { type: Number, required: true },
  category: { 
    type: String, 
    required: true,
    enum: ['Inventory', 'Salary', 'Utility', 'Marketing', 'Maintenance', 'Other']
  },
  description: { type: String, required: true },
  date: { type: Date, default: Date.now },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

expenseSchema.index({ restaurantId: 1, date: -1 });
expenseSchema.index({ restaurantId: 1, category: 1 });

module.exports = mongoose.model('Expense', expenseSchema);
