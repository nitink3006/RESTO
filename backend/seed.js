const mongoose = require('mongoose');
require('dotenv').config();

const User = require('./models/User');
const Restaurant = require('./models/Restaurant');
const MenuCategory = require('./models/MenuCategory');
const MenuItem = require('./models/MenuItem');
const Table = require('./models/Table');
const Order = require('./models/Order');
const Customer = require('./models/Customer');
const Combo = require('./models/Combo');
const Coupon = require('./models/Coupon');
const InventoryItem = require('./models/InventoryItem');
const Expense = require('./models/Expense');
const Campaign = require('./models/Campaign');
const Notification = require('./models/Notification');
const Counter = require('./models/Counter');
const seedDemoData = require('./utils/seedDemo');

const run = async () => {
  const shouldReset = process.argv.includes('--reset');
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/resto';
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log('✅ Connected to MongoDB');

    if (shouldReset) {
      await Promise.all([
        User.deleteMany({}),
        Restaurant.deleteMany({}),
        MenuCategory.deleteMany({}),
        MenuItem.deleteMany({}),
        Table.deleteMany({}),
        Order.deleteMany({}),
        Customer.deleteMany({}),
        Combo.deleteMany({}),
        Coupon.deleteMany({}),
        InventoryItem.deleteMany({}),
        Expense.deleteMany({}),
        Campaign.deleteMany({}),
        Notification.deleteMany({}),
        Counter.deleteMany({}),
      ]);
      console.log('🗑️  Cleared existing database collections');
    }

    await seedDemoData();
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed Error:', error.message);
    process.exit(1);
  }
};

run();
