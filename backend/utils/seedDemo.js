const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const MenuCategory = require('../models/MenuCategory');
const MenuItem = require('../models/MenuItem');
const Table = require('../models/Table');
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const QRCode = require('qrcode');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const Plan = require('../models/Plan');

const seedDemoData = async () => {
  // Seed Plans
  const existingPlans = await Plan.countDocuments();
  if (existingPlans === 0) {
    const plans = [
      { planId: 'basic', label: 'Basic Plan', price: '₹999/mo', features: ['Table Booking', 'QR Booking', 'Billing & Invoice', 'Waiter Management', 'Menu Management'], color: '#a8a29e', isActive: true, displayOrder: 1 },
      { planId: 'pro', label: 'Pro Plan', price: '₹2499/mo', features: ['All Basic Features', 'Kitchen Display System (KDS)', 'Advanced Analytics', 'Staff Management'], color: '#fbbf24', isActive: true, displayOrder: 2 },
      { planId: 'enterprise', label: 'Enterprise Plan', price: '₹4999/mo', features: ['All Pro Features', 'Multi-Branch Support', 'Custom Domain', 'White-labeling'], color: '#f87171', isActive: true, displayOrder: 3 }
    ];
    await Plan.insertMany(plans);
    console.log('  📦 Demo Plans created.');
  }

  const existingUser = await User.findOne({ email: 'owner@demo.com' });
  if (existingUser) { console.log('📋 Demo data already exists. Skipping seed.'); return; }

  console.log('🌱 Seeding demo data...');

  // Super Admin
  await User.create({
    name: 'RestoOS Admin', email: 'admin@restoos.com', phone: '9000000000', password: '123456', role: 'superadmin',
    permissions: { canManageMenu: true, canManageOrders: true, canManageStaff: true, canViewAnalytics: true, canManageInventory: true }
  });

  // Owner
  const owner = await User.create({
    name: 'Nitin Kumar', email: 'owner@demo.com', phone: '9876543210', password: '123456', role: 'owner',
    permissions: { canManageMenu: true, canManageOrders: true, canManageStaff: true, canViewAnalytics: true, canManageInventory: true }
  });

  // Restaurant
  const restaurant = await Restaurant.create({
    name: 'The Spice Kitchen', description: 'Authentic Indian cuisine with a modern twist.', ownerId: owner._id,
    cuisine: ['Indian', 'Chinese', 'Continental'],
    address: { street: '42, MG Road', city: 'Mumbai', state: 'Maharashtra', pincode: '400001' },
    contact: { phone: '+91 9876543210', email: 'hello@spicekitchen.in' },
    gstNumber: '27AAPFU0939F1ZV', fssaiNumber: '11521999000123',
    settings: { taxRate: 5, serviceCharge: 0, autoAcceptOrders: true, enableDineIn: true, enableTakeaway: true, enableLoyalty: true },
    subscription: { plan: 'enterprise', isActive: true }
  });

  const branch = await Restaurant.create({
    name: 'The Spice Kitchen - Downtown', slug: 'spice-kitchen-downtown', hqId: restaurant._id, ownerId: owner._id,
    cuisine: ['Indian', 'Chinese', 'Continental'],
    address: { street: '15, Downtown Avenue', city: 'Mumbai', state: 'Maharashtra', pincode: '400002' },
    contact: { phone: '+91 9876543211', email: 'downtown@spicekitchen.in' },
    settings: restaurant.settings,
    subscription: { plan: 'enterprise', isActive: true }
  });

  // Generate QR
  const frontendUrl = process.env.FRONTEND_URL || 'https://resto-sigma-three.vercel.app';
  const menuUrl = `${frontendUrl}/menu/${restaurant.slug}`;
  const qrDataUrl = await QRCode.toDataURL(menuUrl, { width: 500, margin: 2, color: { dark: '#1a1a2e', light: '#ffffff' } });
  restaurant.qrCodeUrl = qrDataUrl;
  await restaurant.save();

  owner.restaurantId = restaurant._id;
  owner.accessibleBranches = [restaurant._id, branch._id];
  await owner.save();

  // Kitchen Staff
  await User.create({ name: 'Deepa Kitchen', email: 'kitchen@demo.com', phone: '9876543216', password: '123456', role: 'kitchen', restaurantId: restaurant._id,
    permissions: { canManageMenu: false, canManageOrders: true, canManageStaff: false, canViewAnalytics: false, canManageInventory: false } });

  // Waiters
  await User.create({ name: 'Amit Waiter', email: 'waiter@demo.com', phone: '9876543212', password: '123456', role: 'waiter', restaurantId: restaurant._id,
    permissions: { canManageMenu: false, canManageOrders: true, canManageStaff: false, canViewAnalytics: false, canManageInventory: false } });
  await User.create({ name: 'Priya Server', email: 'waiter2@demo.com', phone: '9876543213', password: '123456', role: 'waiter', restaurantId: restaurant._id,
    permissions: { canManageMenu: false, canManageOrders: true, canManageStaff: false, canViewAnalytics: false, canManageInventory: false } });

  // Kitchen Staff
  const kitchenStaff = [
    await User.create({ name: 'Vikram Cook', email: 'kitchen1@demo.com', phone: '9876543214', password: '123456', role: 'kitchen', restaurantId: restaurant._id,
      permissions: { canManageMenu: false, canManageOrders: true, canManageStaff: false, canViewAnalytics: false, canManageInventory: false } }),
    await User.create({ name: 'Suresh Chef', email: 'kitchen2@demo.com', phone: '9876543215', password: '123456', role: 'kitchen', restaurantId: restaurant._id,
      permissions: { canManageMenu: false, canManageOrders: true, canManageStaff: false, canViewAnalytics: false, canManageInventory: false } }),
    await User.create({ name: 'Deepa Kitchen', email: 'kitchen3@demo.com', phone: '9876543216', password: '123456', role: 'kitchen', restaurantId: restaurant._id,
      permissions: { canManageMenu: false, canManageOrders: true, canManageStaff: false, canViewAnalytics: false, canManageInventory: false } }),
  ];

  // Tables
  for (let i = 1; i <= 12; i++) {
    await Table.create({ restaurantId: restaurant._id, tableNumber: String(i), capacity: i <= 4 ? 2 : i <= 8 ? 4 : 6,
      floor: i <= 8 ? 'Ground' : 'First', section: i <= 4 ? 'Window' : i <= 8 ? 'Main Hall' : 'Terrace',
      shape: i % 3 === 0 ? 'round' : i % 3 === 1 ? 'square' : 'rectangle' });
  }

  // Categories
  const cats = await MenuCategory.insertMany([
    { restaurantId: restaurant._id, name: 'Starters', description: 'Begin your meal right', displayOrder: 0 },
    { restaurantId: restaurant._id, name: 'Main Course', description: 'Hearty mains', displayOrder: 1 },
    { restaurantId: restaurant._id, name: 'Breads', description: 'Fresh from the tandoor', displayOrder: 2 },
    { restaurantId: restaurant._id, name: 'Rice & Biryani', description: 'Fragrant rice dishes', displayOrder: 3 },
    { restaurantId: restaurant._id, name: 'Chinese', description: 'Indo-Chinese favorites', displayOrder: 4 },
    { restaurantId: restaurant._id, name: 'Beverages', description: 'Refresh yourself', displayOrder: 5 },
    { restaurantId: restaurant._id, name: 'Desserts', description: 'Sweet endings', displayOrder: 6 },
  ]);

  // Menu Items
  const items = [
    { name:'Paneer Tikka',desc:'Marinated cottage cheese grilled in tandoor',price:280,isVeg:true,cat:0,tags:['bestseller'],prep:15,img:'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=800&q=80' },
    { name:'Chicken Malai Tikka',desc:'Creamy chicken chunks in cheese and cream',price:320,isVeg:false,cat:0,tags:['bestseller'],prep:18,img:'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&w=800&q=80' },
    { name:'Veg Spring Rolls',desc:'Crispy rolls stuffed with vegetables',price:180,isVeg:true,cat:0,tags:['new'],prep:10,img:'https://images.unsplash.com/photo-1607301405752-61a77f4b07c9?auto=format&fit=crop&w=800&q=80' },
    { name:'Fish Amritsari',desc:'Beer-battered fried fish with mint chutney',price:350,isVeg:false,cat:0,tags:['spicy'],prep:15,img:'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=800&q=80' },
    { name:'Hara Bhara Kebab',desc:'Spinach and green pea patties',price:220,isVeg:true,cat:0,tags:[],prep:12,img:'https://images.unsplash.com/photo-1628294895950-9805252327bc?auto=format&fit=crop&w=800&q=80' },
    { name:'Tandoori Chicken',desc:'Half chicken marinated in yogurt and spices',price:380,isVeg:false,cat:0,tags:['bestseller','spicy'],prep:25,img:'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&w=800&q=80' },
    { name:'Butter Chicken',desc:'Tender chicken in rich tomato-butter gravy',price:350,isVeg:false,cat:1,tags:['bestseller'],prep:20,img:'https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?auto=format&fit=crop&w=800&q=80' },
    { name:'Paneer Butter Masala',desc:'Cottage cheese in creamy tomato gravy',price:280,isVeg:true,cat:1,tags:['bestseller'],prep:15,img:'https://images.unsplash.com/photo-1631452180519-c014fe946bc0?auto=format&fit=crop&w=800&q=80' },
    { name:'Dal Makhani',desc:'Black lentils slow-cooked overnight with cream',price:250,isVeg:true,cat:1,tags:['bestseller'],prep:10,img:'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80' },
    { name:'Mutton Rogan Josh',desc:'Kashmiri-style spiced lamb curry',price:420,isVeg:false,cat:1,tags:['spicy'],prep:25,img:'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },
    { name:'Palak Paneer',desc:'Cottage cheese in creamy spinach gravy',price:260,isVeg:true,cat:1,tags:[],prep:15,img:'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80' },
    { name:'Chicken Tikka Masala',desc:'Grilled chicken in spiced tomato curry',price:340,isVeg:false,cat:1,tags:[],prep:20,img:'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },
    { name:'Shahi Paneer',desc:'Paneer in rich cashew and cream gravy',price:290,isVeg:true,cat:1,tags:['new'],prep:15,img:'https://images.unsplash.com/photo-1631452180519-c014fe946bc0?auto=format&fit=crop&w=800&q=80' },
    { name:'Butter Naan',desc:'Soft bread brushed with butter',price:60,isVeg:true,cat:2,tags:[],prep:5,img:'https://images.unsplash.com/photo-1626074964002-df604db0340d?auto=format&fit=crop&w=800&q=80' },
    { name:'Garlic Naan',desc:'Naan topped with garlic and herbs',price:80,isVeg:true,cat:2,tags:['bestseller'],prep:5,img:'https://images.unsplash.com/photo-1626074964002-df604db0340d?auto=format&fit=crop&w=800&q=80' },
    { name:'Tandoori Roti',desc:'Whole wheat bread from tandoor',price:40,isVeg:true,cat:2,tags:[],prep:5,img:'https://images.unsplash.com/photo-1505253758473-96b7015fcd40?auto=format&fit=crop&w=800&q=80' },
    { name:'Cheese Naan',desc:'Naan stuffed with melted cheese',price:100,isVeg:true,cat:2,tags:['new'],prep:7,img:'https://images.unsplash.com/photo-1626074964002-df604db0340d?auto=format&fit=crop&w=800&q=80' },
    { name:'Laccha Paratha',desc:'Layered flaky paratha',price:70,isVeg:true,cat:2,tags:[],prep:5,img:'https://images.unsplash.com/photo-1626074964002-df604db0340d?auto=format&fit=crop&w=800&q=80' },
    { name:'Chicken Biryani',desc:'Fragrant basmati rice with spiced chicken',price:320,isVeg:false,cat:3,tags:['bestseller'],prep:25,img:'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80' },
    { name:'Veg Biryani',desc:'Mixed vegetables with aromatic basmati',price:250,isVeg:true,cat:3,tags:[],prep:20,img:'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80' },
    { name:'Mutton Biryani',desc:'Lucknowi-style mutton dum biryani',price:380,isVeg:false,cat:3,tags:['spicy'],prep:30,img:'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80' },
    { name:'Jeera Rice',desc:'Cumin-tempered steamed rice',price:150,isVeg:true,cat:3,tags:[],prep:10,img:'https://images.unsplash.com/photo-1516684732162-798a0062be99?auto=format&fit=crop&w=800&q=80' },
    { name:'Veg Hakka Noodles',desc:'Stir-fried noodles with vegetables',price:200,isVeg:true,cat:4,tags:[],prep:12,img:'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80' },
    { name:'Chicken Fried Rice',desc:'Wok-tossed rice with chicken and eggs',price:250,isVeg:false,cat:4,tags:[],prep:12,img:'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80' },
    { name:'Chilli Paneer',desc:'Crispy paneer tossed in spicy sauce',price:260,isVeg:true,cat:4,tags:['bestseller','spicy'],prep:15,img:'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },
    { name:'Dragon Chicken',desc:'Spicy Indo-Chinese chicken with peppers',price:300,isVeg:false,cat:4,tags:['spicy'],prep:15,img:'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },
    { name:'Manchurian Gravy',desc:'Vegetable balls in tangy sauce',price:220,isVeg:true,cat:4,tags:[],prep:12,img:'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },
    { name:'Masala Chai',desc:'Traditional Indian spiced tea',price:50,isVeg:true,cat:5,tags:[],prep:5,img:'https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?auto=format&fit=crop&w=800&q=80' },
    { name:'Fresh Lime Soda',desc:'Sparkling lime with mint',price:80,isVeg:true,cat:5,tags:[],prep:3,img:'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80' },
    { name:'Mango Lassi',desc:'Thick yogurt smoothie with mango',price:120,isVeg:true,cat:5,tags:['bestseller'],prep:5,img:'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80' },
    { name:'Virgin Mojito',desc:'Refreshing mint and lime mocktail',price:150,isVeg:true,cat:5,tags:[],prep:5,img:'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80' },
    { name:'Cold Coffee',desc:'Iced coffee with vanilla ice cream',price:140,isVeg:true,cat:5,tags:['new'],prep:5,img:'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80' },
    { name:'Gulab Jamun',desc:'Deep-fried milk dumplings in sugar syrup',price:120,isVeg:true,cat:6,tags:['bestseller'],prep:5,img:'https://images.unsplash.com/photo-1582576163090-09d3b6f8a969?auto=format&fit=crop&w=800&q=80' },
    { name:'Brownie with Ice Cream',desc:'Warm chocolate brownie with vanilla scoop',price:180,isVeg:true,cat:6,tags:['new'],prep:8,img:'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=800&q=80' },
    { name:'Rasmalai',desc:'Soft cheese patties in saffron milk',price:150,isVeg:true,cat:6,tags:[],prep:5,img:'https://images.unsplash.com/photo-1582576163090-09d3b6f8a969?auto=format&fit=crop&w=800&q=80' },
    { name:'Kulfi',desc:'Traditional Indian ice cream — pista flavor',price:100,isVeg:true,cat:6,tags:[],prep:3,img:'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=800&q=80' },
  ];

  for (const i of items) {
    await MenuItem.create({ restaurantId: restaurant._id, categoryId: cats[i.cat]._id, name: i.name, description: i.desc, price: i.price, isVeg: i.isVeg, tags: i.tags, preparationTime: i.prep, image: i.img });
  }

  const allItems = await MenuItem.find({ restaurantId: restaurant._id });
  const allTables = await Table.find({ restaurantId: restaurant._id });

  // Seed demo customers
  const customers = await Customer.insertMany([
    { name: 'Arav Sharma', phone: '9810012345', restaurantId: restaurant._id, tableId: allTables[0]._id, totalOrders: 5, totalSpent: 2850, loyaltyPoints: 285, sessionToken: crypto.randomBytes(16).toString('hex'), lastVisit: new Date() },
    { name: 'Priya Mehta', phone: '9820054321', restaurantId: restaurant._id, tableId: allTables[1]._id, totalOrders: 3, totalSpent: 1540, loyaltyPoints: 154, sessionToken: crypto.randomBytes(16).toString('hex'), lastVisit: new Date() },
    { name: 'Rohan Gupta', phone: '9830078901', restaurantId: restaurant._id, tableId: allTables[2]._id, totalOrders: 8, totalSpent: 5200, loyaltyPoints: 520, sessionToken: crypto.randomBytes(16).toString('hex'), lastVisit: new Date() },
    { name: 'Sneha Joshi', phone: '9840023456', restaurantId: restaurant._id, tableId: allTables[3]._id, totalOrders: 2, totalSpent: 980, loyaltyPoints: 98, sessionToken: crypto.randomBytes(16).toString('hex'), lastVisit: new Date() },
    { name: 'Vikram Patel', phone: '9850067890', restaurantId: restaurant._id, tableId: allTables[4]._id, totalOrders: 6, totalSpent: 3600, loyaltyPoints: 360, sessionToken: crypto.randomBytes(16).toString('hex'), lastVisit: new Date() },
  ]);

  // Helper to pick random items and build order
  const makeOrderItems = (picks, orderStatus) => {
    // Set item status based on order status
    let itemStatus = 'pending';
    if (orderStatus === 'completed' || orderStatus === 'served') itemStatus = 'served';
    else if (orderStatus === 'ready') itemStatus = 'ready';
    else if (orderStatus === 'preparing') itemStatus = 'preparing';
    
    return picks.map(item => ({
      menuItemId: item._id, name: item.name, price: item.price, quantity: Math.floor(Math.random() * 2) + 1,
      isVeg: item.isVeg, status: itemStatus, notes: '',
    }));
  };

  const taxRate = restaurant.settings.taxRate / 100;

  const orderDefs = [
    // Past 6 days - completed orders
    { daysAgo: 6, tableIdx: 0, custIdx: 0, picks: [0,6,13], status: 'completed', payment: 'paid', method: 'upi' },
    { daysAgo: 6, tableIdx: 1, custIdx: 1, picks: [1,7,18], status: 'completed', payment: 'paid', method: 'cash' },
    { daysAgo: 5, tableIdx: 2, custIdx: 2, picks: [2,8,23,29], status: 'completed', payment: 'paid', method: 'card' },
    { daysAgo: 5, tableIdx: 3, custIdx: 3, picks: [3,9,19], status: 'completed', payment: 'paid', method: 'upi' },
    { daysAgo: 4, tableIdx: 4, custIdx: 4, picks: [4,10,25,32], status: 'completed', payment: 'paid', method: 'cash' },
    { daysAgo: 4, tableIdx: 5, custIdx: 0, picks: [5,11,14,30], status: 'completed', payment: 'paid', method: 'upi' },
    { daysAgo: 3, tableIdx: 6, custIdx: 1, picks: [0,7,13,27], status: 'completed', payment: 'paid', method: 'card' },
    { daysAgo: 3, tableIdx: 7, custIdx: 2, picks: [6,8,20,33], status: 'completed', payment: 'paid', method: 'cash' },
    { daysAgo: 2, tableIdx: 8, custIdx: 3, picks: [1,9,24,31], status: 'completed', payment: 'paid', method: 'upi' },
    { daysAgo: 2, tableIdx: 9, custIdx: 4, picks: [5,12,19], status: 'completed', payment: 'paid', method: 'cash' },
    { daysAgo: 1, tableIdx: 0, custIdx: 0, picks: [2,7,14,28], status: 'completed', payment: 'paid', method: 'card' },
    { daysAgo: 1, tableIdx: 1, custIdx: 1, picks: [3,10,22,30], status: 'completed', payment: 'paid', method: 'upi' },
    { daysAgo: 1, tableIdx: 2, custIdx: 2, picks: [0,6,18,32], status: 'completed', payment: 'paid', method: 'cash' },
    // Today's orders - mix of statuses
    { daysAgo: 0, tableIdx: 3, custIdx: 3, picks: [1,8,15], status: 'served', payment: 'unpaid', method: 'cash' },
    { daysAgo: 0, tableIdx: 4, custIdx: 4, picks: [4,11,26], status: 'preparing', payment: 'unpaid', method: 'upi' },
    { daysAgo: 0, tableIdx: 5, custIdx: 0, picks: [5,7,33], status: 'ready', payment: 'unpaid', method: 'card' },
    { daysAgo: 0, tableIdx: 6, custIdx: 1, picks: [2,9,21,29], status: 'completed', payment: 'paid', method: 'upi' },
    { daysAgo: 0, tableIdx: 7, custIdx: 2, picks: [0,12,20], status: 'pending', payment: 'unpaid', method: 'cash' },
    { daysAgo: 0, tableIdx: 8, custIdx: 3, picks: [3,6,25,31], status: 'completed', payment: 'paid', method: 'card' },
    // Cancelled
    { daysAgo: 3, tableIdx: 10, custIdx: 4, picks: [7,19], status: 'cancelled', payment: 'unpaid', method: 'cash' },
    { daysAgo: 1, tableIdx: 11, custIdx: 0, picks: [4,8], status: 'cancelled', payment: 'unpaid', method: 'upi' },
    // Takeaway
    { daysAgo: 2, tableIdx: null, custIdx: 1, picks: [6,13,22], status: 'completed', payment: 'paid', method: 'online', type: 'takeaway' },
    { daysAgo: 1, tableIdx: null, custIdx: 2, picks: [1,18,30], status: 'completed', payment: 'paid', method: 'online', type: 'takeaway' },
    { daysAgo: 0, tableIdx: null, custIdx: 3, picks: [5,9,24], status: 'completed', payment: 'paid', method: 'upi', type: 'takeaway' },
  ];

  // Add Combo, Coupon, and Meal of the day for HQ
  const Combo = require('../models/Combo');
  const Coupon = require('../models/Coupon');

  if (allItems[6]) {
    restaurant.mealOfDay = [allItems[6]._id];
  }
  
  await Combo.create({
    restaurantId: restaurant._id,
    name: 'Family Special Combo',
    description: 'Perfect for a family of 4. Includes Butter Chicken, Paneer Tikka, Naan, and Gulab Jamun.',
    items: [
      { menuItemId: allItems[6]._id }, // Butter Chicken
      { menuItemId: allItems[0]._id }, // Paneer Tikka
    ],
    comboPrice: 650,
    originalPrice: 800,
    isAvailable: true,
    isVeg: false
  });

  await Coupon.create({
    restaurantId: restaurant._id,
    code: 'WELCOME10',
    discountType: 'percentage',
    discountValue: 10,
    minOrderValue: 300,
    maxDiscount: 100,
    usageLimit: 1000,
    isActive: true,
    expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  });

  let orderNum = 1001;
  for (const def of orderDefs) {
    const validPicks = def.picks.map(p => allItems[p % allItems.length]).filter(Boolean);
    const orderItems = makeOrderItems(validPicks, def.status);
    const subtotal = orderItems.reduce((s, it) => s + it.price * it.quantity, 0);
    const taxAmount = subtotal * taxRate;
    const total = subtotal + taxAmount;

    const createdAt = new Date();
    createdAt.setDate(createdAt.getDate() - def.daysAgo);
    createdAt.setHours(Math.floor(Math.random() * 8) + 11, Math.floor(Math.random() * 60));

    const tableId = def.tableIdx !== null ? allTables[def.tableIdx]._id : null;
    const customer = customers[def.custIdx];

    // Auto-assign active orders to kitchen staff (round-robin)
    const isActive = !['completed', 'cancelled'].includes(def.status);
    const assignedTo = isActive ? kitchenStaff[orderNum % kitchenStaff.length]._id : null;

    await Order.create({
      restaurantId: restaurant._id, customerId: customer._id, tableId,
      items: orderItems, orderNumber: orderNum++,
      orderType: def.type || 'dine-in', source: def.type === 'takeaway' ? 'pos' : 'qr-menu',
      subtotal, taxAmount, serviceCharge: 0, total,
      status: def.status, paymentStatus: def.payment, paymentMethod: def.method,
      assignedTo, assignedAt: isActive ? createdAt : null,
      createdAt, updatedAt: createdAt,
    });

    restaurant.stats.totalOrders += 1;
    if (def.payment === 'paid') restaurant.stats.totalRevenue += total;
  }
  await restaurant.save();

  console.log('─'.repeat(55));
  console.log('  🎉 DEMO DATA LOADED');
  console.log('─'.repeat(55));
  console.log('  🛡️ SuperAdmin: admin@restoos.com / 123456');
  console.log('  👑 Owner:      owner@demo.com    / 123456');
  console.log('  👨‍🍳 Staff:      staff@demo.com    / 123456');
  console.log('  🧑‍🍳 Waiter:     waiter@demo.com   / 123456');
  console.log('  🍳 Kitchen:    kitchen1@demo.com / 123456');
  console.log('  🏪 Restaurant: The Spice Kitchen');
  console.log(`  📱 QR Menu: ${menuUrl}`);
  console.log(`  🪑 Tables: 12  |  🍽️ Items: ${items.length}  |  📋 Orders: ${orderDefs.length}`);
  console.log('─'.repeat(55));
};

module.exports = seedDemoData;
