const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
require('dotenv').config();

const User = require('./models/User');
const Restaurant = require('./models/Restaurant');
const MenuCategory = require('./models/MenuCategory');
const MenuItem = require('./models/MenuItem');
const Table = require('./models/Table');
const Customer = require('./models/Customer');

const seedData = async () => {
  try {
    // Connect to MongoDB
    let uri = process.env.MONGODB_URI;
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    } catch (e) {
      console.log('⚠️  Local MongoDB not available. Using in-memory...');
      const mongod = await MongoMemoryServer.create();
      uri = mongod.getUri();
      await mongoose.connect(uri);
    }
    console.log('✅ Connected to MongoDB');

    // Clear existing data
    await Promise.all([
      User.deleteMany({}),
      Restaurant.deleteMany({}),
      MenuCategory.deleteMany({}),
      MenuItem.deleteMany({}),
      Table.deleteMany({}),
      Customer.deleteMany({})
    ]);
    console.log('🗑️  Cleared existing data');

    // ========== CREATE OWNER ==========
    const owner = await User.create({
      name: 'Nitin Kumar',
      email: 'owner@demo.com',
      phone: '9876543210',
      password: '123456',
      role: 'owner',
      permissions: { canManageMenu: true, canManageOrders: true, canManageStaff: true, canViewAnalytics: true, canManageInventory: true }
    });
    console.log('👑 Owner created: owner@demo.com / 123456');

    // ========== CREATE RESTAURANT ==========
    const restaurant = await Restaurant.create({
      name: 'The Spice Kitchen',
      description: 'Authentic Indian cuisine with a modern twist. From aromatic biryanis to sizzling tandoori — a culinary journey awaits!',
      ownerId: owner._id,
      cuisine: ['Indian', 'Chinese', 'Continental'],
      address: { street: '42, MG Road', city: 'Mumbai', state: 'Maharashtra', pincode: '400001', landmark: 'Near Gateway of India' },
      contact: { phone: '+91 9876543210', email: 'hello@spicekitchen.in', website: 'www.spicekitchen.in' },
      gstNumber: '27AAPFU0939F1ZV',
      fssaiNumber: '11521999000123',
      settings: {
        currency: '₹', taxRate: 5, serviceCharge: 0,
        autoAcceptOrders: true, enableDineIn: true, enableTakeaway: true,
        enableDelivery: false, enableLoyalty: true, loyaltyPointsPerRupee: 1
      },
      subscription: { plan: 'enterprise', isActive: true, expiresAt: new Date('2027-12-31') }
    });
    
    // Link owner to restaurant
    owner.restaurantId = restaurant._id;
    await owner.save();
    console.log('🏪 Restaurant created: The Spice Kitchen');



    // ========== CREATE KITCHEN STAFF ==========
    const kitchenStaff = await User.create({
      name: 'Deepa Kitchen',
      email: 'kitchen@demo.com',
      phone: '9876543216',
      password: '123456',
      role: 'kitchen',
      restaurantId: restaurant._id,
      permissions: { canManageMenu: false, canManageOrders: true, canManageStaff: false, canViewAnalytics: false, canManageInventory: false }
    });
    console.log('👨‍🍳 Kitchen Staff created: kitchen@demo.com / 123456');

    // ========== CREATE WAITER ==========
    const waiter = await User.create({
      name: 'Amit Waiter',
      email: 'waiter@demo.com',
      phone: '9876543212',
      password: '123456',
      role: 'waiter',
      restaurantId: restaurant._id,
      permissions: { canManageMenu: false, canManageOrders: true, canManageStaff: false, canViewAnalytics: false, canManageInventory: false }
    });
    console.log('🧑‍🍳 Waiter created: waiter@demo.com / 123456');

    // ========== CREATE SECOND WAITER ==========
    await User.create({
      name: 'Priya Server',
      email: 'waiter2@demo.com',
      phone: '9876543213',
      password: '123456',
      role: 'waiter',
      restaurantId: restaurant._id,
      permissions: { canManageMenu: false, canManageOrders: true, canManageStaff: false, canViewAnalytics: false, canManageInventory: false }
    });
    console.log('🧑‍🍳 Waiter 2 created: waiter2@demo.com / 123456');

    // ========== CREATE TABLES ==========
    const tables = [];
    for (let i = 1; i <= 12; i++) {
      const table = await Table.create({
        restaurantId: restaurant._id,
        tableNumber: String(i),
        capacity: i <= 4 ? 2 : i <= 8 ? 4 : 6,
        floor: i <= 8 ? 'Ground' : 'First',
        section: i <= 4 ? 'Window' : i <= 8 ? 'Main Hall' : 'Terrace',
        shape: i % 3 === 0 ? 'round' : i % 3 === 1 ? 'square' : 'rectangle',
        status: 'available',
        assignedWaiter: i % 2 === 0 ? waiter._id : null // Assign 'Amit Waiter' to even numbered tables
      });
      tables.push(table);
    }
    console.log('🪑 12 Tables created (Ground + First Floor)');

    // ========== CREATE MENU CATEGORIES ==========
    const categories = await MenuCategory.insertMany([
      { restaurantId: restaurant._id, name: 'Starters', description: 'Begin your meal right', displayOrder: 0 },
      { restaurantId: restaurant._id, name: 'Main Course', description: 'Hearty mains', displayOrder: 1 },
      { restaurantId: restaurant._id, name: 'Breads', description: 'Fresh from the tandoor', displayOrder: 2 },
      { restaurantId: restaurant._id, name: 'Rice & Biryani', description: 'Fragrant rice dishes', displayOrder: 3 },
      { restaurantId: restaurant._id, name: 'Chinese', description: 'Indo-Chinese favorites', displayOrder: 4 },
      { restaurantId: restaurant._id, name: 'Beverages', description: 'Refresh yourself', displayOrder: 5 },
      { restaurantId: restaurant._id, name: 'Desserts', description: 'Sweet endings', displayOrder: 6 },
    ]);
    console.log('📁 7 Menu categories created');

    // ========== CREATE MENU ITEMS ==========
    const menuItems = [
      // Starters
      { name: 'Paneer Tikka', description: 'Marinated cottage cheese grilled in tandoor with spices', price: 280, isVeg: true, categoryId: categories[0]._id, tags: ['bestseller'], preparationTime: 15, image: 'https://images.unsplash.com/photo-1599487405615-566060c490a0?auto=format&fit=crop&w=800&q=80' },
      { name: 'Chicken Malai Tikka', description: 'Creamy chicken chunks marinated in cheese and cream', price: 320, isVeg: false, categoryId: categories[0]._id, tags: ['bestseller'], preparationTime: 18, image: 'https://images.unsplash.com/photo-1599487405615-566060c490a0?auto=format&fit=crop&w=800&q=80' },
      { name: 'Veg Spring Rolls', description: 'Crispy rolls stuffed with vegetables', price: 180, isVeg: true, categoryId: categories[0]._id, tags: ['new'], preparationTime: 10, image: 'https://images.unsplash.com/photo-1544025162-811114215b22?auto=format&fit=crop&w=800&q=80' },
      { name: 'Fish Amritsari', description: 'Beer-battered fried fish with mint chutney', price: 350, isVeg: false, categoryId: categories[0]._id, tags: ['spicy'], preparationTime: 15, image: 'https://images.unsplash.com/photo-1599487405615-566060c490a0?auto=format&fit=crop&w=800&q=80' },
      { name: 'Hara Bhara Kebab', description: 'Spinach and green pea patties', price: 220, isVeg: true, categoryId: categories[0]._id, tags: [], preparationTime: 12, image: 'https://images.unsplash.com/photo-1628294895950-9805252327bc?auto=format&fit=crop&w=800&q=80' },
      { name: 'Tandoori Chicken', description: 'Half chicken marinated in yogurt and spices', price: 380, isVeg: false, categoryId: categories[0]._id, tags: ['bestseller', 'spicy'], preparationTime: 25, image: 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&w=800&q=80' },

      // Main Course
      { name: 'Butter Chicken', description: 'Tender chicken in rich tomato-butter gravy', price: 350, isVeg: false, categoryId: categories[1]._id, tags: ['bestseller'], preparationTime: 20, image: 'https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?auto=format&fit=crop&w=800&q=80' },
      { name: 'Paneer Butter Masala', description: 'Cottage cheese in creamy tomato gravy', price: 280, isVeg: true, categoryId: categories[1]._id, tags: ['bestseller'], preparationTime: 15, image: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc0?auto=format&fit=crop&w=800&q=80' },
      { name: 'Dal Makhani', description: 'Black lentils slow-cooked overnight with cream', price: 250, isVeg: true, categoryId: categories[1]._id, tags: ['bestseller'], preparationTime: 10, image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80' },
      { name: 'Mutton Rogan Josh', description: 'Kashmiri-style spiced lamb curry', price: 420, isVeg: false, categoryId: categories[1]._id, tags: ['spicy'], preparationTime: 25, image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },
      { name: 'Palak Paneer', description: 'Cottage cheese in creamy spinach gravy', price: 260, isVeg: true, categoryId: categories[1]._id, tags: [], preparationTime: 15, image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80' },
      { name: 'Chicken Tikka Masala', description: 'Grilled chicken in spiced tomato curry', price: 340, isVeg: false, categoryId: categories[1]._id, tags: [], preparationTime: 20, image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },
      { name: 'Shahi Paneer', description: 'Paneer in rich cashew and cream gravy', price: 290, isVeg: true, categoryId: categories[1]._id, tags: ['new'], preparationTime: 15, image: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc0?auto=format&fit=crop&w=800&q=80' },

      // Breads
      { name: 'Butter Naan', description: 'Soft leavened bread brushed with butter', price: 60, isVeg: true, categoryId: categories[2]._id, tags: [], preparationTime: 5, image: 'https://images.unsplash.com/photo-1626074964002-df604db0340d?auto=format&fit=crop&w=800&q=80' },
      { name: 'Garlic Naan', description: 'Naan topped with garlic and herbs', price: 80, isVeg: true, categoryId: categories[2]._id, tags: ['bestseller'], preparationTime: 5, image: 'https://images.unsplash.com/photo-1626074964002-df604db0340d?auto=format&fit=crop&w=800&q=80' },
      { name: 'Tandoori Roti', description: 'Whole wheat bread from the tandoor', price: 40, isVeg: true, categoryId: categories[2]._id, tags: [], preparationTime: 5, image: 'https://images.unsplash.com/photo-1505253758473-96b7015fcd40?auto=format&fit=crop&w=800&q=80' },
      { name: 'Cheese Naan', description: 'Naan stuffed with melted cheese', price: 100, isVeg: true, categoryId: categories[2]._id, tags: ['new'], preparationTime: 7, image: 'https://images.unsplash.com/photo-1626074964002-df604db0340d?auto=format&fit=crop&w=800&q=80' },
      { name: 'Laccha Paratha', description: 'Layered flaky paratha', price: 70, isVeg: true, categoryId: categories[2]._id, tags: [], preparationTime: 5, image: 'https://images.unsplash.com/photo-1626074964002-df604db0340d?auto=format&fit=crop&w=800&q=80' },

      // Rice & Biryani
      { name: 'Chicken Biryani', description: 'Fragrant basmati rice layered with spiced chicken', price: 320, isVeg: false, categoryId: categories[3]._id, tags: ['bestseller'], preparationTime: 25, image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80' },
      { name: 'Veg Biryani', description: 'Mixed vegetables with aromatic basmati rice', price: 250, isVeg: true, categoryId: categories[3]._id, tags: [], preparationTime: 20, image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80' },
      { name: 'Mutton Biryani', description: 'Lucknowi-style mutton dum biryani', price: 380, isVeg: false, categoryId: categories[3]._id, tags: ['spicy'], preparationTime: 30, image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80' },
      { name: 'Jeera Rice', description: 'Cumin-tempered steamed rice', price: 150, isVeg: true, categoryId: categories[3]._id, tags: [], preparationTime: 10, image: 'https://images.unsplash.com/photo-1516684732162-798a0062be99?auto=format&fit=crop&w=800&q=80' },

      // Chinese
      { name: 'Veg Hakka Noodles', description: 'Stir-fried noodles with vegetables', price: 200, isVeg: true, categoryId: categories[4]._id, tags: [], preparationTime: 12, image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80' },
      { name: 'Chicken Fried Rice', description: 'Wok-tossed rice with chicken and eggs', price: 250, isVeg: false, categoryId: categories[4]._id, tags: [], preparationTime: 12, image: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80' },
      { name: 'Chilli Paneer', description: 'Crispy paneer tossed in spicy sauce', price: 260, isVeg: true, categoryId: categories[4]._id, tags: ['bestseller', 'spicy'], preparationTime: 15, image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },
      { name: 'Dragon Chicken', description: 'Spicy Indo-Chinese chicken with peppers', price: 300, isVeg: false, categoryId: categories[4]._id, tags: ['spicy'], preparationTime: 15, image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },
      { name: 'Manchurian Gravy', description: 'Vegetable balls in tangy Manchurian sauce', price: 220, isVeg: true, categoryId: categories[4]._id, tags: [], preparationTime: 12, image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80' },

      // Beverages
      { name: 'Masala Chai', description: 'Traditional Indian spiced tea', price: 50, isVeg: true, categoryId: categories[5]._id, tags: [], preparationTime: 5, image: 'https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?auto=format&fit=crop&w=800&q=80' },
      { name: 'Fresh Lime Soda', description: 'Sparkling lime with mint', price: 80, isVeg: true, categoryId: categories[5]._id, tags: [], preparationTime: 3, image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80' },
      { name: 'Mango Lassi', description: 'Thick yogurt smoothie with mango pulp', price: 120, isVeg: true, categoryId: categories[5]._id, tags: ['bestseller'], preparationTime: 5, image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80' },
      { name: 'Virgin Mojito', description: 'Refreshing mint and lime mocktail', price: 150, isVeg: true, categoryId: categories[5]._id, tags: [], preparationTime: 5, image: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80' },
      { name: 'Cold Coffee', description: 'Iced coffee with vanilla ice cream', price: 140, isVeg: true, categoryId: categories[5]._id, tags: ['new'], preparationTime: 5, image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80' },

      // Desserts
      { name: 'Gulab Jamun', description: 'Deep-fried milk dumplings in sugar syrup', price: 120, isVeg: true, categoryId: categories[6]._id, tags: ['bestseller'], preparationTime: 5, image: 'https://images.unsplash.com/photo-1582576163090-09d3b6f8a969?auto=format&fit=crop&w=800&q=80' },
      { name: 'Brownie with Ice Cream', description: 'Warm chocolate brownie with vanilla scoop', price: 180, isVeg: true, categoryId: categories[6]._id, tags: ['new'], preparationTime: 8, image: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=800&q=80' },
      { name: 'Rasmalai', description: 'Soft cheese patties in saffron milk', price: 150, isVeg: true, categoryId: categories[6]._id, tags: [], preparationTime: 5, image: 'https://images.unsplash.com/photo-1582576163090-09d3b6f8a969?auto=format&fit=crop&w=800&q=80' },
      { name: 'Kulfi', description: 'Traditional Indian ice cream — pista flavor', price: 100, isVeg: true, categoryId: categories[6]._id, tags: [], preparationTime: 3, image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=800&q=80' },
    ];

    for (const item of menuItems) {
      await MenuItem.create({ ...item, restaurantId: restaurant._id });
    }
    console.log(`🍽️  ${menuItems.length} Menu items created across all categories`);

    // ========== SUMMARY ==========
    console.log('\n' + '='.repeat(55));
    console.log('  🎉 DEMO DATA SEEDED SUCCESSFULLY!');
    console.log('='.repeat(55));
    console.log('\n  📌 Demo Login Credentials:');
    console.log('  ─────────────────────────────────────');
    console.log('  👑 Owner:   owner@demo.com  / 123456');

    console.log('  🧑‍🍳 Waiter:  waiter@demo.com / 123456');
    console.log('  🧑‍🍳 Waiter2: waiter2@demo.com/ 123456');
    console.log('  ─────────────────────────────────────');
    console.log(`  🏪 Restaurant: ${restaurant.name}`);
    console.log(`  📱 Menu Slug:  /menu/${restaurant.slug}`);
    console.log(`  🪑 Tables: 12 (Ground + First Floor)`);
    console.log(`  🍽️  Menu Items: ${menuItems.length}`);
    console.log('  ─────────────────────────────────────\n');

  } catch (error) {
    console.error('❌ Seed Error:', error.message);
  }
};

// Run if called directly
seedData();
