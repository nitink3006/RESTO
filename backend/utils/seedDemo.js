const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const MenuCategory = require('../models/MenuCategory');
const MenuItem = require('../models/MenuItem');
const Table = require('../models/Table');
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const Combo = require('../models/Combo');
const Coupon = require('../models/Coupon');
const InventoryItem = require('../models/InventoryItem');
const Expense = require('../models/Expense');
const Campaign = require('../models/Campaign');
const Notification = require('../models/Notification');
const Plan = require('../models/Plan');
const QRCode = require('qrcode');
const crypto = require('crypto');

const seedDemoData = async () => {
  // Always ensure subscription plans exist
  const defaultPlans = [
    {
      planId: 'basic',
      label: 'Basic Plan',
      price: '₹999/mo',
      features: ['Table Management', 'Digital QR Menu', 'GST Billing & Invoices', 'Waiter Management', 'Menu Management'],
      color: '#64748b',
      isActive: true,
      displayOrder: 1
    },
    {
      planId: 'pro',
      label: 'Pro Plan',
      price: '₹2,499/mo',
      features: ['Everything in Basic', 'Kitchen Display System (KDS)', 'Kitchen Workload Board', 'Advanced Analytics', 'Inventory & Recipes'],
      color: '#2563eb',
      isActive: true,
      displayOrder: 2
    },
    {
      planId: 'enterprise',
      label: 'Enterprise Plan',
      price: '₹4,999/mo',
      features: ['Everything in Pro', 'Multi-Branch HQ Management', 'White-Label Logo & Colors', 'CRM & Marketing Hub', 'Priority VIP Support'],
      color: '#0f5132',
      isActive: true,
      displayOrder: 3
    }
  ];

  for (const plan of defaultPlans) {
    await Plan.findOneAndUpdate({ planId: plan.planId }, { $setOnInsert: plan }, { upsert: true });
  }

  const existingUser = await User.findOne({ email: 'owner@demo.com' });
  if (existingUser) {
    console.log('📋 Demo data already exists. Skipping seed.');
    return;
  }

  console.log('🌱 Seeding complete demo data...');

  const fullPerms = { canManageMenu: true, canManageOrders: true, canManageStaff: true, canViewAnalytics: true, canManageInventory: true };
  const orderOnlyPerms = { canManageMenu: false, canManageOrders: true, canManageStaff: false, canViewAnalytics: false, canManageInventory: false };

  // ========== USERS ==========
  await User.create({
    name: 'RestoOS Admin', email: 'admin@restoos.com', phone: '9000000000',
    password: '123456', role: 'superadmin', permissions: fullPerms
  });

  const owner = await User.create({
    name: 'Nitin Kumar', email: 'owner@demo.com', phone: '9876543210',
    password: '123456', role: 'owner', permissions: fullPerms
  });

  // ========== RESTAURANTS (HQ + BRANCH) ==========
  const restaurant = await Restaurant.create({
    name: 'The Spice Kitchen',
    slug: 'the-spice-kitchen',
    description: 'Authentic Indian cuisine with a modern twist. From aromatic biryanis to sizzling tandoori.',
    ownerId: owner._id,
    cuisine: ['Indian', 'Chinese', 'Continental'],
    address: { street: '42, MG Road', city: 'Mumbai', state: 'Maharashtra', pincode: '400001' },
    contact: { phone: '+91 9876543210', email: 'hello@spicekitchen.in' },
    gstNumber: '27AAPFU0939F1ZV',
    fssaiNumber: '11521999000123',
    settings: {
      currency: '₹',
      taxRate: 5,
      serviceCharge: 0,
      autoAcceptOrders: true,
      enableDineIn: true,
      enableTakeaway: true,
      enableDelivery: false,
      enableLoyalty: true,
      loyaltyRewardPercent: 10,
      loyaltyTiers: { bronzeMax: 3000, silverMax: 8000, goldMax: 15000 },
      themeColor: '#0f5132',
      fontFamily: 'Inter, sans-serif'
    },
    subscription: { plan: 'enterprise', isActive: true, expiresAt: new Date('2027-12-31') }
  });

  const branch = await Restaurant.create({
    name: 'The Spice Kitchen - Downtown',
    slug: 'spice-kitchen-downtown',
    hqId: restaurant._id,
    ownerId: owner._id,
    description: 'Our lively downtown express outlet serving your Spice Kitchen favorites.',
    cuisine: ['Indian', 'Chinese'],
    address: { street: '15, Downtown Avenue', city: 'Mumbai', state: 'Maharashtra', pincode: '400002' },
    contact: { phone: '+91 9876543211', email: 'downtown@spicekitchen.in' },
    gstNumber: '27AAPFU0939F1ZV',
    fssaiNumber: '11521999000124',
    settings: restaurant.settings,
    subscription: { plan: 'enterprise', isActive: true, expiresAt: new Date('2027-12-31') }
  });

  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  const menuUrl = `${frontendUrl}/menu/${restaurant.slug}`;
  restaurant.qrCodeUrl = await QRCode.toDataURL(menuUrl, { width: 500, margin: 2, color: { dark: '#0f172a', light: '#ffffff' } });
  await restaurant.save();

  branch.qrCodeUrl = await QRCode.toDataURL(`${frontendUrl}/menu/${branch.slug}`, { width: 500, margin: 2, color: { dark: '#0f172a', light: '#ffffff' } });
  await branch.save();

  owner.restaurantId = restaurant._id;
  owner.accessibleBranches = [restaurant._id, branch._id];
  await owner.save();

  // ========== STAFF (Unique phones & emails!) ==========
  const waiter1 = await User.create({
    name: 'Amit Sharma', email: 'waiter@demo.com', phone: '9876543212',
    password: '123456', role: 'waiter', restaurantId: restaurant._id, permissions: orderOnlyPerms
  });
  const waiter2 = await User.create({
    name: 'Priya Verma', email: 'waiter2@demo.com', phone: '9876543213',
    password: '123456', role: 'waiter', restaurantId: restaurant._id, permissions: orderOnlyPerms
  });

  const kitchenStaff = [
    await User.create({
      name: 'Deepa Nair', email: 'kitchen@demo.com', phone: '9876543216',
      password: '123456', role: 'kitchen', restaurantId: restaurant._id, permissions: orderOnlyPerms
    }),
    await User.create({
      name: 'Vikram Singh', email: 'kitchen1@demo.com', phone: '9876543214',
      password: '123456', role: 'kitchen', restaurantId: restaurant._id, permissions: orderOnlyPerms
    }),
    await User.create({
      name: 'Suresh Iyer', email: 'kitchen2@demo.com', phone: '9876543215',
      password: '123456', role: 'kitchen', restaurantId: restaurant._id, permissions: orderOnlyPerms
    }),
  ];

  // ========== TABLES ==========
  const allTables = [];
  for (let i = 1; i <= 12; i++) {
    const tbl = await Table.create({
      restaurantId: restaurant._id,
      tableNumber: String(i),
      capacity: i <= 4 ? 2 : i <= 8 ? 4 : 6,
      floor: i <= 8 ? 'Ground' : 'First',
      section: i <= 4 ? 'Window' : i <= 8 ? 'Main Hall' : 'Terrace',
      shape: i % 3 === 0 ? 'round' : i % 3 === 1 ? 'square' : 'rectangle',
      status: 'available',
      assignedWaiter: i % 2 === 1 ? waiter1._id : waiter2._id
    });
    allTables.push(tbl);
  }

  // ========== INVENTORY ==========
  const inventoryItems = await InventoryItem.insertMany([
    { restaurantId: restaurant._id, name: 'Fresh Paneer', category: 'dairy', unit: 'kg', currentStock: 14, lowStockAlert: 5, costPerUnit: 320 },
    { restaurantId: restaurant._id, name: 'Chicken Breast', category: 'meat', unit: 'kg', currentStock: 18, lowStockAlert: 6, costPerUnit: 260 },
    { restaurantId: restaurant._id, name: 'Basmati Rice', category: 'dry_goods', unit: 'kg', currentStock: 35, lowStockAlert: 10, costPerUnit: 110 },
    { restaurantId: restaurant._id, name: 'Fresh Tomatoes', category: 'vegetables', unit: 'kg', currentStock: 3.5, lowStockAlert: 5, costPerUnit: 40 },
    { restaurantId: restaurant._id, name: 'Amul Butter', category: 'dairy', unit: 'kg', currentStock: 2, lowStockAlert: 3, costPerUnit: 520 },
    { restaurantId: restaurant._id, name: 'Cooking Cream', category: 'dairy', unit: 'l', currentStock: 8, lowStockAlert: 3, costPerUnit: 210 },
    { restaurantId: restaurant._id, name: 'Whole Wheat Flour', category: 'dry_goods', unit: 'kg', currentStock: 28, lowStockAlert: 8, costPerUnit: 48 },
    { restaurantId: restaurant._id, name: 'Garam Masala', category: 'spices', unit: 'kg', currentStock: 4, lowStockAlert: 1, costPerUnit: 680 },
    { restaurantId: restaurant._id, name: 'Takeaway Boxes', category: 'packaging', unit: 'pcs', currentStock: 240, lowStockAlert: 50, costPerUnit: 6 },
    { restaurantId: restaurant._id, name: 'Fresh Mint', category: 'vegetables', unit: 'packets', currentStock: 15, lowStockAlert: 5, costPerUnit: 20 },
  ]);

  // ========== CATEGORIES ==========
  const cats = await MenuCategory.insertMany([
    { restaurantId: restaurant._id, name: 'Starters', description: 'Begin your meal right', displayOrder: 0 },
    { restaurantId: restaurant._id, name: 'Main Course', description: 'Hearty mains', displayOrder: 1 },
    { restaurantId: restaurant._id, name: 'Breads', description: 'Fresh from the tandoor', displayOrder: 2 },
    { restaurantId: restaurant._id, name: 'Rice & Biryani', description: 'Fragrant rice dishes', displayOrder: 3 },
    { restaurantId: restaurant._id, name: 'Chinese', description: 'Indo-Chinese favorites', displayOrder: 4 },
    { restaurantId: restaurant._id, name: 'Beverages', description: 'Refresh yourself', displayOrder: 5 },
    { restaurantId: restaurant._id, name: 'Desserts', description: 'Sweet endings', displayOrder: 6 },
  ]);

  // ========== MENU ITEMS ==========
  const items = [
    { name: 'Paneer Tikka', desc: 'Marinated cottage cheese grilled in tandoor', price: 280, isVeg: true, cat: 0, tags: ['bestseller'], prep: 15, mealOfDay: true, img: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=800&q=80', recipe: [{ inventoryItemId: inventoryItems[0]._id, quantityRequired: 0.2 }, { inventoryItemId: inventoryItems[7]._id, quantityRequired: 0.01 }] },
    { name: 'Chicken Malai Tikka', desc: 'Creamy chicken chunks in cheese and cream', price: 320, isVeg: false, cat: 0, tags: ['bestseller'], prep: 18, img: 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&w=800&q=80', recipe: [{ inventoryItemId: inventoryItems[1]._id, quantityRequired: 0.22 }, { inventoryItemId: inventoryItems[5]._id, quantityRequired: 0.05 }] },
    { name: 'Veg Spring Rolls', desc: 'Crispy rolls stuffed with seasoned vegetables', price: 180, isVeg: true, cat: 0, tags: ['new'], prep: 10, img: 'https://images.unsplash.com/photo-1607301405752-61a77f4b07c9?auto=format&fit=crop&w=800&q=80' },
    { name: 'Fish Amritsari', desc: 'Crispy fried fish with mint chutney', price: 350, isVeg: false, cat: 0, tags: ['spicy'], prep: 15, img: 'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=800&q=80' },
    { name: 'Hara Bhara Kebab', desc: 'Spinach and green pea patties', price: 220, isVeg: true, cat: 0, tags: [], prep: 12, img: 'https://images.unsplash.com/photo-1628294895950-9805252327bc?auto=format&fit=crop&w=800&q=80' },
    { name: 'Tandoori Chicken', desc: 'Half chicken marinated in yogurt and spices', price: 380, isVeg: false, cat: 0, tags: ['bestseller', 'spicy'], prep: 25, img: 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&w=800&q=80' },
    { name: 'Butter Chicken', desc: 'Tender chicken in rich tomato-butter gravy', price: 350, isVeg: false, cat: 1, tags: ['bestseller'], prep: 20, mealOfDay: true, img: 'https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?auto=format&fit=crop&w=800&q=80', recipe: [{ inventoryItemId: inventoryItems[1]._id, quantityRequired: 0.25 }, { inventoryItemId: inventoryItems[3]._id, quantityRequired: 0.15 }, { inventoryItemId: inventoryItems[4]._id, quantityRequired: 0.04 }] },
    { name: 'Paneer Butter Masala', desc: 'Cottage cheese in creamy tomato gravy', price: 280, isVeg: true, cat: 1, tags: ['bestseller'], prep: 15, img: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc0?auto=format&fit=crop&w=800&q=80', recipe: [{ inventoryItemId: inventoryItems[0]._id, quantityRequired: 0.2 }, { inventoryItemId: inventoryItems[3]._id, quantityRequired: 0.15 }, { inventoryItemId: inventoryItems[4]._id, quantityRequired: 0.03 }] },
    { name: 'Dal Makhani', desc: 'Black lentils slow-cooked overnight with cream', price: 250, isVeg: true, cat: 1, tags: ['bestseller'], prep: 10, img: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80' },
    { name: 'Mutton Rogan Josh', desc: 'Kashmiri-style spiced lamb curry', price: 420, isVeg: false, cat: 1, tags: ['spicy'], prep: 25, img: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },
    { name: 'Palak Paneer', desc: 'Cottage cheese in creamy spinach gravy', price: 260, isVeg: true, cat: 1, tags: [], prep: 15, img: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80' },
    { name: 'Chicken Tikka Masala', desc: 'Grilled chicken in spiced tomato curry', price: 340, isVeg: false, cat: 1, tags: [], prep: 20, img: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },
    { name: 'Shahi Paneer', desc: 'Paneer in rich cashew and cream gravy', price: 290, isVeg: true, cat: 1, tags: ['new'], prep: 15, img: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc0?auto=format&fit=crop&w=800&q=80' },
    { name: 'Butter Naan', desc: 'Soft bread brushed with butter', price: 60, isVeg: true, cat: 2, tags: [], prep: 5, img: 'https://images.unsplash.com/photo-1626074964002-df604db0340d?auto=format&fit=crop&w=800&q=80' },
    { name: 'Garlic Naan', desc: 'Naan topped with garlic and herbs', price: 80, isVeg: true, cat: 2, tags: ['bestseller'], prep: 5, img: 'https://images.unsplash.com/photo-1626074964002-df604db0340d?auto=format&fit=crop&w=800&q=80' },
    { name: 'Tandoori Roti', desc: 'Whole wheat bread from tandoor', price: 40, isVeg: true, cat: 2, tags: [], prep: 5, img: 'https://images.unsplash.com/photo-1505253758473-96b7015fcd40?auto=format&fit=crop&w=800&q=80' },
    { name: 'Cheese Naan', desc: 'Naan stuffed with melted cheese', price: 100, isVeg: true, cat: 2, tags: ['new'], prep: 7, img: 'https://images.unsplash.com/photo-1626074964002-df604db0340d?auto=format&fit=crop&w=800&q=80' },
    { name: 'Laccha Paratha', desc: 'Layered flaky paratha', price: 70, isVeg: true, cat: 2, tags: [], prep: 5, img: 'https://images.unsplash.com/photo-1626074964002-df604db0340d?auto=format&fit=crop&w=800&q=80' },
    { name: 'Chicken Biryani', desc: 'Fragrant basmati rice with spiced chicken', price: 320, isVeg: false, cat: 3, tags: ['bestseller'], prep: 25, img: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80', recipe: [{ inventoryItemId: inventoryItems[2]._id, quantityRequired: 0.25 }, { inventoryItemId: inventoryItems[1]._id, quantityRequired: 0.2 }] },
    { name: 'Veg Biryani', desc: 'Mixed vegetables with aromatic basmati', price: 250, isVeg: true, cat: 3, tags: [], prep: 20, img: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80' },
    { name: 'Mutton Biryani', desc: 'Lucknowi-style mutton dum biryani', price: 380, isVeg: false, cat: 3, tags: ['spicy'], prep: 30, img: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80' },
    { name: 'Jeera Rice', desc: 'Cumin-tempered steamed rice', price: 150, isVeg: true, cat: 3, tags: [], prep: 10, img: 'https://images.unsplash.com/photo-1516684732162-798a0062be99?auto=format&fit=crop&w=800&q=80' },
    { name: 'Veg Hakka Noodles', desc: 'Stir-fried noodles with vegetables', price: 200, isVeg: true, cat: 4, tags: [], prep: 12, img: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80' },
    { name: 'Chicken Fried Rice', desc: 'Wok-tossed rice with chicken and eggs', price: 250, isVeg: false, cat: 4, tags: [], prep: 12, img: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80' },
    { name: 'Chilli Paneer', desc: 'Crispy paneer tossed in spicy sauce', price: 260, isVeg: true, cat: 4, tags: ['bestseller', 'spicy'], prep: 15, img: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },
    { name: 'Dragon Chicken', desc: 'Spicy Indo-Chinese chicken with peppers', price: 300, isVeg: false, cat: 4, tags: ['spicy'], prep: 15, img: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },
    { name: 'Manchurian Gravy', desc: 'Vegetable balls in tangy sauce', price: 220, isVeg: true, cat: 4, tags: [], prep: 12, img: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },
    { name: 'Masala Chai', desc: 'Traditional Indian spiced tea', price: 50, isVeg: true, cat: 5, tags: [], prep: 5, img: 'https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?auto=format&fit=crop&w=800&q=80' },
    { name: 'Fresh Lime Soda', desc: 'Sparkling lime with mint', price: 80, isVeg: true, cat: 5, tags: [], prep: 3, img: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80' },
    { name: 'Mango Lassi', desc: 'Thick yogurt smoothie with mango', price: 120, isVeg: true, cat: 5, tags: ['bestseller'], prep: 5, img: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80' },
    { name: 'Virgin Mojito', desc: 'Refreshing mint and lime mocktail', price: 150, isVeg: true, cat: 5, tags: [], prep: 5, img: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80' },
    { name: 'Cold Coffee', desc: 'Iced coffee with vanilla ice cream', price: 140, isVeg: true, cat: 5, tags: ['new'], prep: 5, img: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80' },
    { name: 'Gulab Jamun', desc: 'Deep-fried milk dumplings in sugar syrup', price: 120, isVeg: true, cat: 6, tags: ['bestseller'], prep: 5, img: 'https://images.unsplash.com/photo-1582576163090-09d3b6f8a969?auto=format&fit=crop&w=800&q=80' },
    { name: 'Brownie with Ice Cream', desc: 'Warm chocolate brownie with vanilla scoop', price: 180, isVeg: true, cat: 6, tags: ['new'], prep: 8, img: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=800&q=80' },
    { name: 'Rasmalai', desc: 'Soft cheese patties in saffron milk', price: 150, isVeg: true, cat: 6, tags: [], prep: 5, img: 'https://images.unsplash.com/photo-1582576163090-09d3b6f8a969?auto=format&fit=crop&w=800&q=80' },
    { name: 'Kulfi', desc: 'Traditional Indian ice cream — pista flavor', price: 100, isVeg: true, cat: 6, tags: [], prep: 3, img: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=800&q=80' },
  ];

  const allItems = [];
  for (const i of items) {
    const created = await MenuItem.create({
      restaurantId: restaurant._id,
      categoryId: cats[i.cat]._id,
      name: i.name,
      description: i.desc,
      price: i.price,
      isVeg: i.isVeg,
      tags: i.tags,
      isMealOfDay: Boolean(i.mealOfDay),
      preparationTime: i.prep,
      image: i.img,
      recipe: i.recipe || []
    });
    allItems.push(created);
  }

  // ========== COMBOS & COUPONS ==========
  await Combo.insertMany([
    {
      restaurantId: restaurant._id,
      name: 'Family Special Combo',
      description: 'Butter Chicken + Paneer Tikka + 2 Garlic Naan.',
      items: [
        { menuItemId: allItems[6]._id, quantity: 1 },
        { menuItemId: allItems[0]._id, quantity: 1 },
        { menuItemId: allItems[14]._id, quantity: 2 }
      ],
      comboPrice: 650,
      originalPrice: 790,
      isAvailable: true,
      isVeg: false
    },
    {
      restaurantId: restaurant._id,
      name: 'Executive Veg Lunch',
      description: 'Paneer Butter Masala + Dal Makhani + 2 Butter Naan.',
      items: [
        { menuItemId: allItems[7]._id, quantity: 1 },
        { menuItemId: allItems[8]._id, quantity: 1 },
        { menuItemId: allItems[13]._id, quantity: 2 }
      ],
      comboPrice: 499,
      originalPrice: 650,
      isAvailable: true,
      isVeg: true
    }
  ]);

  await Coupon.insertMany([
    {
      restaurantId: restaurant._id,
      code: 'WELCOME10',
      discountType: 'percentage',
      discountValue: 10,
      minOrderValue: 300,
      maxDiscount: 100,
      usageLimit: 1000,
      isActive: true,
      expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    },
    {
      restaurantId: restaurant._id,
      code: 'FEAST150',
      discountType: 'flat',
      discountValue: 150,
      minOrderValue: 999,
      maxDiscount: 150,
      usageLimit: 500,
      isActive: true,
      expiryDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000)
    }
  ]);

  // ========== CUSTOMERS (Rich CRM tiers & RFM segments) ==========
  const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
  const customers = await Customer.insertMany([
    {
      name: 'Arav Sharma', phone: '9810012345', email: 'arav@example.com',
      restaurantId: restaurant._id, tableId: allTables[0]._id,
      totalOrders: 14, totalSpent: 16850, loyaltyPoints: 685, loyaltyTier: 'Platinum', rfmSegment: 'champion',
      preferences: { isVeg: false, spiceLevel: 'medium', favoriteItems: [allItems[6]._id, allItems[14]._id] },
      marketingOptIn: true, sessionToken: crypto.randomBytes(16).toString('hex'), lastVisit: daysAgo(1)
    },
    {
      name: 'Rohan Gupta', phone: '9830078901', email: 'rohan@example.com',
      restaurantId: restaurant._id, tableId: allTables[2]._id,
      totalOrders: 9, totalSpent: 9400, loyaltyPoints: 420, loyaltyTier: 'Gold', rfmSegment: 'loyal',
      preferences: { isVeg: true, spiceLevel: 'mild', favoriteItems: [allItems[7]._id, allItems[8]._id] },
      marketingOptIn: true, sessionToken: crypto.randomBytes(16).toString('hex'), lastVisit: daysAgo(3)
    },
    {
      name: 'Vikram Patel', phone: '9850067890', email: 'vikram@example.com',
      restaurantId: restaurant._id, tableId: allTables[4]._id,
      totalOrders: 6, totalSpent: 4600, loyaltyPoints: 260, loyaltyTier: 'Silver', rfmSegment: 'at_risk',
      preferences: { isVeg: false, spiceLevel: 'spicy', favoriteItems: [allItems[18]._id] },
      marketingOptIn: true, sessionToken: crypto.randomBytes(16).toString('hex'), lastVisit: daysAgo(34)
    },
    {
      name: 'Priya Mehta', phone: '9820054321', email: 'priya@example.com',
      restaurantId: restaurant._id, tableId: allTables[1]._id,
      totalOrders: 4, totalSpent: 2340, loyaltyPoints: 154, loyaltyTier: 'Bronze', rfmSegment: 'loyal',
      preferences: { isVeg: true, spiceLevel: 'mild', favoriteItems: [allItems[0]._id, allItems[29]._id] },
      marketingOptIn: true, sessionToken: crypto.randomBytes(16).toString('hex'), lastVisit: daysAgo(5)
    },
    {
      name: 'Sneha Joshi', phone: '9840023456', email: 'sneha@example.com',
      restaurantId: restaurant._id, tableId: allTables[3]._id,
      totalOrders: 2, totalSpent: 980, loyaltyPoints: 98, loyaltyTier: 'Bronze', rfmSegment: 'new',
      preferences: { isVeg: true, spiceLevel: 'medium', favoriteItems: [allItems[24]._id] },
      marketingOptIn: false, sessionToken: crypto.randomBytes(16).toString('hex'), lastVisit: daysAgo(2)
    },
  ]);

  // ========== ORDERS ==========
  const makeOrderItems = (picks, orderStatus) => {
    const itemStatus = ['completed', 'served'].includes(orderStatus) ? 'served'
      : orderStatus === 'ready' ? 'ready'
      : orderStatus === 'preparing' ? 'preparing'
      : 'pending';
    return picks.map((item, idx) => ({
      menuItemId: item._id,
      name: item.name,
      price: item.price,
      quantity: idx === 0 ? 2 : 1,
      isVeg: item.isVeg,
      status: itemStatus,
      notes: ''
    }));
  };

  const taxRate = restaurant.settings.taxRate / 100;
  const orderDefs = [
    { daysAgo: 6, tableIdx: 0, custIdx: 0, picks: [0, 6, 13], status: 'completed', payment: 'paid', method: 'upi' },
    { daysAgo: 6, tableIdx: 1, custIdx: 3, picks: [1, 7, 18], status: 'completed', payment: 'paid', method: 'cash' },
    { daysAgo: 5, tableIdx: 2, custIdx: 1, picks: [2, 8, 23, 29], status: 'completed', payment: 'paid', method: 'card' },
    { daysAgo: 5, tableIdx: 3, custIdx: 4, picks: [3, 9, 19], status: 'completed', payment: 'paid', method: 'upi' },
    { daysAgo: 4, tableIdx: 4, custIdx: 2, picks: [4, 10, 25, 32], status: 'completed', payment: 'paid', method: 'cash' },
    { daysAgo: 4, tableIdx: 5, custIdx: 0, picks: [5, 11, 14, 30], status: 'completed', payment: 'paid', method: 'upi' },
    { daysAgo: 3, tableIdx: 6, custIdx: 3, picks: [0, 7, 13, 27], status: 'completed', payment: 'paid', method: 'card' },
    { daysAgo: 3, tableIdx: 7, custIdx: 1, picks: [6, 8, 20, 33], status: 'completed', payment: 'paid', method: 'cash' },
    { daysAgo: 2, tableIdx: 8, custIdx: 4, picks: [1, 9, 24, 31], status: 'completed', payment: 'paid', method: 'upi' },
    { daysAgo: 2, tableIdx: 9, custIdx: 2, picks: [5, 12, 19], status: 'completed', payment: 'paid', method: 'cash' },
    { daysAgo: 1, tableIdx: 0, custIdx: 0, picks: [2, 7, 14, 28], status: 'completed', payment: 'paid', method: 'card' },
    { daysAgo: 1, tableIdx: 1, custIdx: 3, picks: [3, 10, 22, 30], status: 'completed', payment: 'paid', method: 'upi' },
    { daysAgo: 1, tableIdx: 2, custIdx: 1, picks: [0, 6, 18, 32], status: 'completed', payment: 'paid', method: 'cash' },
    // Today's active orders (assigned to kitchenStaff starting with kitchen@demo.com!)
    { daysAgo: 0, tableIdx: 3, custIdx: 4, picks: [1, 8, 15], status: 'served', payment: 'unpaid', method: '' },
    { daysAgo: 0, tableIdx: 4, custIdx: 2, picks: [4, 11, 26], status: 'preparing', payment: 'unpaid', method: '' },
    { daysAgo: 0, tableIdx: 5, custIdx: 0, picks: [5, 7, 33], status: 'ready', payment: 'unpaid', method: '' },
    { daysAgo: 0, tableIdx: 7, custIdx: 1, picks: [0, 12, 20], status: 'pending', payment: 'unpaid', method: '' },
    // Today's completed
    { daysAgo: 0, tableIdx: 6, custIdx: 3, picks: [2, 9, 21, 29], status: 'completed', payment: 'paid', method: 'upi' },
    { daysAgo: 0, tableIdx: 8, custIdx: 4, picks: [3, 6, 25, 31], status: 'completed', payment: 'paid', method: 'card' },
    // Cancelled
    { daysAgo: 3, tableIdx: 10, custIdx: 2, picks: [7, 19], status: 'cancelled', payment: 'unpaid', method: '' },
    { daysAgo: 1, tableIdx: 11, custIdx: 0, picks: [4, 8], status: 'cancelled', payment: 'unpaid', method: '' },
    // Takeaway
    { daysAgo: 2, tableIdx: null, custIdx: 3, picks: [6, 13, 22], status: 'completed', payment: 'paid', method: 'online', type: 'takeaway' },
    { daysAgo: 1, tableIdx: null, custIdx: 1, picks: [1, 18, 30], status: 'completed', payment: 'paid', method: 'online', type: 'takeaway' },
    { daysAgo: 0, tableIdx: null, custIdx: 4, picks: [5, 9, 24], status: 'completed', payment: 'paid', method: 'upi', type: 'takeaway' },
  ];

  const shortRestId = restaurant._id.toString().slice(-4).toUpperCase();
  let orderSeq = 1;
  let activeKitchenIdx = 0;

  for (const def of orderDefs) {
    const validPicks = def.picks.map(p => allItems[p % allItems.length]).filter(Boolean);
    const orderItems = makeOrderItems(validPicks, def.status);
    const subtotal = orderItems.reduce((s, it) => s + it.price * it.quantity, 0);
    const taxAmount = Number((subtotal * taxRate).toFixed(2));
    const total = Math.round(subtotal + taxAmount);

    const createdAt = new Date();
    createdAt.setDate(createdAt.getDate() - def.daysAgo);
    const hour = def.daysAgo === 0 ? Math.max(10, new Date().getHours() - (activeKitchenIdx % 3)) : (12 + (orderSeq % 9));
    createdAt.setHours(hour, (orderSeq * 11) % 60, 0, 0);

    const dateStr = createdAt.toISOString().slice(2, 10).replace(/-/g, '');
    const orderNumber = `ORD-${shortRestId}-${dateStr}-${String(orderSeq++).padStart(4, '0')}`;

    const tableId = def.tableIdx !== null ? allTables[def.tableIdx]._id : null;
    const customer = customers[def.custIdx];
    const isActive = !['completed', 'cancelled'].includes(def.status);
    const assignedTo = isActive ? kitchenStaff[activeKitchenIdx++ % kitchenStaff.length]._id : null;
    const assignedWaiter = def.tableIdx !== null ? allTables[def.tableIdx].assignedWaiter : waiter1._id;

    const order = await Order.create({
      restaurantId: restaurant._id,
      customerId: customer._id,
      customerInfo: { name: customer.name, phone: customer.phone },
      tableId,
      items: orderItems,
      orderNumber,
      orderType: def.type || 'dine-in',
      source: def.type === 'takeaway' ? 'pos' : 'qr-menu',
      subtotal,
      taxAmount,
      serviceCharge: 0,
      total,
      status: def.status,
      paymentStatus: def.payment,
      paymentMethod: def.method,
      createdBy: assignedWaiter,
      assignedTo,
      assignedAt: isActive ? createdAt : null,
      estimatedPrepTime: 18,
      createdAt,
      updatedAt: createdAt
    });

    // Keep table state synced with active orders so Table Management looks live!
    if (isActive && tableId) {
      await Table.findByIdAndUpdate(tableId, {
        status: 'occupied',
        currentOrderId: order._id,
        customerName: customer.name,
        customerPhone: customer.phone
      });
    }

    restaurant.stats.totalOrders += 1;
    if (def.payment === 'paid') restaurant.stats.totalRevenue += total;
  }
  await restaurant.save();

  // ========== EXPENSES ==========
  await Expense.insertMany([
    { restaurantId: restaurant._id, category: 'Inventory', amount: 1850, description: 'Morning vegetable & dairy restock', recordedBy: owner._id, date: new Date() },
    { restaurantId: restaurant._id, category: 'Utility', amount: 4200, description: 'Monthly electricity bill', recordedBy: owner._id, date: daysAgo(2) },
    { restaurantId: restaurant._id, category: 'Inventory', amount: 6400, description: 'Weekly chicken & paneer supplier invoice', recordedBy: owner._id, date: daysAgo(4) },
    { restaurantId: restaurant._id, category: 'Marketing', amount: 1200, description: 'Table QR standees & tent cards', recordedBy: owner._id, date: daysAgo(5) },
  ]);

  // ========== CAMPAIGNS ==========
  await Campaign.insertMany([
    {
      restaurantId: restaurant._id,
      targetSegment: 'champion',
      message: 'Exclusive preview of our Chef Special weekend menu! Enjoy a complimentary dessert on your next visit.',
      offerCode: 'VIPDESSERT',
      targetedCount: 1,
      status: 'sent',
      sentAt: daysAgo(3)
    },
    {
      restaurantId: restaurant._id,
      targetSegment: 'all',
      message: 'Use WELCOME10 for 10% OFF on dine-in orders above ₹300 this week.',
      offerCode: 'WELCOME10',
      targetedCount: 4,
      status: 'sent',
      sentAt: daysAgo(6)
    }
  ]);

  // ========== NOTIFICATIONS ==========
  await Notification.insertMany([
    {
      restaurantId: restaurant._id,
      message: 'Low Stock Alert: Fresh Tomatoes is running low (3.5 kg left)',
      type: 'alert',
      targetRoles: ['owner', 'manager'],
      link: '/inventory',
      createdAt: daysAgo(0)
    },
    {
      restaurantId: restaurant._id,
      message: 'Low Stock Alert: Amul Butter is running low (2 kg left)',
      type: 'alert',
      targetRoles: ['owner', 'manager'],
      link: '/inventory',
      createdAt: daysAgo(0)
    },
    {
      restaurantId: restaurant._id,
      message: 'Welcome to RestoOS! Your demo workspace for The Spice Kitchen is ready.',
      type: 'system',
      targetRoles: ['owner', 'manager', 'waiter', 'kitchen'],
      link: '/dashboard',
      createdAt: daysAgo(1)
    }
  ]);

  console.log('─'.repeat(55));
  console.log('  🎉 DEMO DATA LOADED SUCCESSFULLY');
  console.log('─'.repeat(55));
  console.log('  SuperAdmin: admin@restoos.com / 123456');
  console.log('  Owner:      owner@demo.com    / 123456');
  console.log('  Kitchen:    kitchen@demo.com  / 123456 (assigned active orders!)');
  console.log('  Waiter:     waiter@demo.com   / 123456');
  console.log(`  QR Menu:    ${menuUrl}`);
  console.log(`  Tables: 12 | Items: ${allItems.length} | Orders: ${orderDefs.length}`);
  console.log(`  Inventory: ${inventoryItems.length} | Customers: ${customers.length}`);
  console.log('─'.repeat(55));
};

module.exports = seedDemoData;
