const mongoose = require('mongoose');
const Plan = require('../models/Plan');
require('dotenv').config({ path: '../.env' });

const PLANS = [
  { planId: 'basic', label: 'Basic Plan', price: '₹999/mo', features: ['Table Booking', 'QR Menu & Booking', 'Billing & Invoice', 'Waiter App', 'Menu Management'], color: '#888', displayOrder: 1 },
  { planId: 'pro', label: 'Pro Plan', price: '₹1999/mo', features: ['All Basic Features', 'Kitchen Display System (KDS)', 'Advanced Analytics', 'Priority Support'], color: '#0984e3', displayOrder: 2 },
  { planId: 'enterprise', label: 'Enterprise', price: '₹3999/mo', features: ['All Pro Features', 'Multi-Branch Management', 'HQ Dashboard', 'Dedicated Server', 'API Access'], color: '#6c5ce7', displayOrder: 3 },
];

const seedPlans = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/resto');
    console.log('MongoDB Connected for Seeding Plans...');

    for (const plan of PLANS) {
      await Plan.findOneAndUpdate({ planId: plan.planId }, plan, { upsert: true, new: true });
    }

    console.log('✅ Subscription Plans Seeded Successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error Seeding Plans:', error);
    process.exit(1);
  }
};

seedPlans();
