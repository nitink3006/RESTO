const Restaurant = require('../models/Restaurant');
const User = require('../models/User');
const QRCode = require('qrcode');
const path = require('path');
const fs = require('fs');

// @desc    Create restaurant
// @route   POST /api/restaurants
exports.createRestaurant = async (req, res, next) => {
  try {
    const existing = await Restaurant.findOne({ ownerId: req.user._id });
    if (existing && req.user.role !== 'superadmin') {
      return res.status(400).json({ success: false, message: 'You already have a restaurant. Upgrade to Enterprise for multi-outlet.' });
    }
    const { name, slug, description, logo, coverImage, cuisine, address, contact, gstNumber, fssaiNumber, operatingHours, settings, subscription } = req.body;

    // Auto-generate a unique slug when omitted during onboarding
    const slugify = require('slugify');
    let finalSlug = slug || slugify(name, { lower: true, strict: true }) || `outlet-${Date.now()}`;
    const slugConflict = await Restaurant.findOne({ slug: finalSlug });
    if (slugConflict) {
      finalSlug = `${finalSlug}-${Math.random().toString(36).slice(2, 6)}`;
    }

    // Save selected onboarding plan (paid plans start with a 14-day trial window)
    const allowedPlans = ['basic', 'pro', 'enterprise'];
    const selectedPlan = allowedPlans.includes(subscription?.plan) ? subscription.plan : 'basic';
    const subData = {
      plan: selectedPlan,
      isActive: true,
      ...(selectedPlan !== 'basic' ? { expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) } : {})
    };

    const restaurantData = {
      name, slug: finalSlug, description, logo, coverImage, cuisine, address,
      contact, gstNumber, fssaiNumber, operatingHours, settings,
      subscription: subData,
      ownerId: req.user._id
    };
    Object.keys(restaurantData).forEach(key => restaurantData[key] === undefined && delete restaurantData[key]);
    
    const restaurant = await Restaurant.create(restaurantData);

    // Generate QR Code
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const menuUrl = `${frontendUrl}/menu/${restaurant.slug}`;
    const qrDataUrl = await QRCode.toDataURL(menuUrl, { width: 500, margin: 2, color: { dark: '#1a1a2e', light: '#ffffff' } });
    restaurant.qrCodeUrl = qrDataUrl;
    await restaurant.save();

    // Link user to restaurant
    await User.findByIdAndUpdate(req.user._id, { restaurantId: restaurant._id });

    res.status(201).json({ success: true, data: restaurant });
  } catch (error) {
    next(error);
  }
};

// @desc    Get restaurant by ID
// @route   GET /api/restaurants/:id
exports.getRestaurant = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    const hasBranchAccess = req.user.accessibleBranches?.some(
      branchId => branchId.toString() === restaurant._id.toString()
    );
    const canAccess = req.user.role === 'superadmin' ||
      restaurant.ownerId?.toString() === req.user._id.toString() ||
      req.user.restaurantId?.toString() === restaurant._id.toString() ||
      hasBranchAccess;
    if (!canAccess) return res.status(403).json({ success: false, message: 'Not authorized to view this restaurant' });
    const data = restaurant.toObject();
    delete data.ownerId;
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// @desc    Get restaurant by slug (public menu)
// @route   GET /api/restaurants/slug/:slug
exports.getRestaurantBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const restaurant = await Restaurant.findOne({ slug: slug, isActive: true }).select('-ownerId -subscription');
    if (!restaurant) {
      console.log(`❌ Restaurant not found for slug: ${slug}`);
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }
    res.json({ success: true, data: restaurant });
  } catch (error) {
    next(error);
  }
};

// @desc    Update restaurant
// @route   PUT /api/restaurants/:id
exports.updateRestaurant = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    const isSuperAdmin = req.user.role === 'superadmin';
    const isOwner = restaurant.ownerId.toString() === req.user._id.toString();
    const isBranchManager = req.user.restaurantId?.toString() === restaurant._id.toString();
    
    if (!isSuperAdmin && !isOwner && !isBranchManager) {
      return res.status(403).json({ success: false, message: 'Not authorized to modify this restaurant' });
    }
    const isSlugModified = req.body.slug && req.body.slug !== restaurant.slug;
    
    if (isSlugModified) {
      const existing = await Restaurant.findOne({ slug: req.body.slug });
      if (existing && existing._id.toString() !== restaurant._id.toString()) {
        return res.status(400).json({ success: false, message: 'This slug is already taken by another restaurant.' });
      }
    }
    
    const { name, slug, description, logo, coverImage, cuisine, address, contact, gstNumber, fssaiNumber, operatingHours, settings, mealOfDay, isActive } = req.body;
    
    if (name !== undefined) restaurant.name = name;
    if (slug !== undefined) restaurant.slug = slug;
    if (description !== undefined) restaurant.description = description;
    if (logo !== undefined) restaurant.logo = logo;
    if (coverImage !== undefined) restaurant.coverImage = coverImage;
    if (cuisine !== undefined) restaurant.cuisine = cuisine;
    if (address !== undefined) restaurant.address = address;
    if (contact !== undefined) restaurant.contact = contact;
    if (gstNumber !== undefined) restaurant.gstNumber = gstNumber;
    if (fssaiNumber !== undefined) restaurant.fssaiNumber = fssaiNumber;
    if (operatingHours !== undefined) restaurant.operatingHours = operatingHours;
    if (settings !== undefined) restaurant.settings = settings;
    if (mealOfDay !== undefined) restaurant.mealOfDay = mealOfDay;
    if (isActive !== undefined) restaurant.isActive = isActive;
    
    if (isSlugModified) {
      const QRCode = require('qrcode');
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
      const menuUrl = `${frontendUrl}/menu/${restaurant.slug}`;
      const qrDataUrl = await QRCode.toDataURL(menuUrl, { width: 500, margin: 2, color: { dark: '#1a1a2e', light: '#ffffff' } });
      restaurant.qrCodeUrl = qrDataUrl;
    }

    await restaurant.save();
    if (req.io) {
      req.io.to(`restaurant_${restaurant._id}`).emit('restaurantUpdate');
      req.io.to(`restaurant_${restaurant._id}_public`).emit('restaurantUpdate');
    }
    res.json({ success: true, data: restaurant });
  } catch (error) {
    next(error);
  }
};

// @desc    Get my restaurant
// @route   GET /api/restaurants/my/restaurant
exports.getMyRestaurant = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ ownerId: req.user._id });
    if (!restaurant) {
      // Check if staff/waiter
      if (req.user.restaurantId) {
        const r = await Restaurant.findById(req.user.restaurantId);
        return res.json({ success: true, data: r });
      }
      return res.status(404).json({ success: false, message: 'No restaurant found' });
    }
    res.json({ success: true, data: restaurant });
  } catch (error) {
    next(error);
  }
};

// @desc    Regenerate QR code
// @route   POST /api/restaurants/:id/qr
exports.regenerateQR = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    
    const isSuperAdmin = req.user.role === 'superadmin';
    const isOwner = restaurant.ownerId.toString() === req.user._id.toString();
    const isBranchManager = req.user.restaurantId?.toString() === restaurant._id.toString();
    
    if (!isSuperAdmin && !isOwner && !isBranchManager) {
      return res.status(403).json({ success: false, message: 'Not authorized to modify this restaurant' });
    }

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const menuUrl = `${frontendUrl}/menu/${restaurant.slug}`;
    const qrDataUrl = await QRCode.toDataURL(menuUrl, { width: 500, margin: 2, color: { dark: '#1a1a2e', light: '#ffffff' } });
    restaurant.qrCodeUrl = qrDataUrl;
    await restaurant.save();

    if (req.io) {
      req.io.to(`restaurant_${restaurant._id}`).emit('restaurantUpdate');
      req.io.to(`restaurant_${restaurant._id}_public`).emit('restaurantUpdate');
    }

    res.json({ success: true, data: { qrCodeUrl: restaurant.qrCodeUrl, menuUrl } });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all restaurants (Super Admin only)
// @route   GET /api/restaurants/all
exports.getAllRestaurants = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 50;
    const startIndex = (page - 1) * limit;

    const total = await Restaurant.countDocuments();
    const restaurants = await Restaurant.find()
      .skip(startIndex)
      .limit(limit)
      .populate('ownerId', 'name email phone')
      .sort('-createdAt');

    const pagination = {
      total,
      page,
      limit,
      pages: Math.ceil(total / limit)
    };

    res.json({ success: true, data: restaurants, pagination });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a branch
// @route   POST /api/restaurants/:id/branches
exports.createBranch = async (req, res, next) => {
  try {
    const hq = await Restaurant.findById(req.params.id);
    if (!hq) return res.status(404).json({ success: false, message: 'HQ Restaurant not found' });
    
    // Authorization Check
    if (hq.ownerId.toString() !== req.user._id.toString() && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Not authorized to create branch' });
    }

    // Subscription Check
    if (hq.subscription.plan === 'basic') {
      return res.status(400).json({ success: false, message: 'Multi-branch feature requires Pro or Enterprise subscription.' });
    }
    
    // Check limit if Pro
    if (hq.subscription.plan === 'pro') {
      const branchCount = await Restaurant.countDocuments({ hqId: hq._id });
      if (branchCount >= 2) {
        return res.status(400).json({ success: false, message: 'Pro plan limited to 2 branches. Upgrade to Enterprise.' });
      }
    }

    const { name, slug, description, logo, coverImage, cuisine, address, contact, gstNumber, fssaiNumber, operatingHours, settings: bodySettings } = req.body;
    const branchData = { 
      name, slug, description, logo, coverImage, cuisine, address, contact, gstNumber, fssaiNumber, operatingHours,
      ownerId: hq.ownerId,
      hqId: hq._id,
      settings: bodySettings || hq.settings, // copy settings or use provided
      subscription: hq.subscription // inherit subscription
    };
    Object.keys(branchData).forEach(key => branchData[key] === undefined && delete branchData[key]);

    const branch = await Restaurant.create(branchData);

    // Generate QR Code for branch
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const menuUrl = `${frontendUrl}/menu/${branch.slug}`;
    const qrDataUrl = await QRCode.toDataURL(menuUrl, { width: 500, margin: 2, color: { dark: '#1a1a2e', light: '#ffffff' } });
    branch.qrCodeUrl = qrDataUrl;
    await branch.save();

    // Add branch to owner's accessible branches
    const user = await User.findById(hq.ownerId);
    if (user && user.accessibleBranches) {
      if (!user.accessibleBranches.includes(branch._id)) {
        user.accessibleBranches.push(branch._id);
        await user.save();
      }
    }

    res.status(201).json({ success: true, data: branch });
  } catch (error) {
    next(error);
  }
};

// @desc    Get branches for a restaurant HQ
// @route   GET /api/restaurants/:id/branches
exports.getBranches = async (req, res, next) => {
  try {
    const hq = await Restaurant.findById(req.params.id).select('ownerId');
    if (!hq) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    const hasBranchAccess = req.user.accessibleBranches?.some(
      branchId => branchId.toString() === req.params.id
    );
    const canAccess = req.user.role === 'superadmin' ||
      hq.ownerId?.toString() === req.user._id.toString() ||
      req.user.restaurantId?.toString() === req.params.id ||
      hasBranchAccess;
    if (!canAccess) return res.status(403).json({ success: false, message: 'Not authorized to view branches' });
    const branches = await Restaurant.find({ hqId: req.params.id }).sort('-createdAt');
    res.json({ success: true, data: branches });
  } catch (error) {
    next(error);
  }
};

// @desc    Get public branches for customer menu
// @route   GET /api/restaurants/:id/public-branches
exports.getPublicBranches = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    
    const hqId = restaurant.hqId ? restaurant.hqId : restaurant._id;
    
    const branches = await Restaurant.find({ 
      $or: [{ _id: hqId }, { hqId: hqId }],
      isActive: true 
    }).select('name slug hqId');
    
    res.json({ success: true, data: branches });
  } catch (error) {
    next(error);
  }
};

exports.seedDemo = async (req, res, next) => {
  try {
    const MenuCategory = require('../models/MenuCategory');
    const MenuItem = require('../models/MenuItem');
    const Combo = require('../models/Combo');
    const Coupon = require('../models/Coupon');
    const User = require('../models/User');

    const restaurant = await Restaurant.findOne({ name: 'The Spice Kitchen' });
    if (!restaurant) return res.status(404).json({ success: false, message: 'Demo restaurant not found' });

    const restId = restaurant._id;
    const owner = await User.findOne({ email: 'owner@demo.com' });
    console.log('SeedDemo - Owner found:', !!owner);

    let branch = await Restaurant.findOne({ slug: 'spice-kitchen-downtown' });
    console.log('SeedDemo - Existing Branch found:', !!branch);
    if (!branch && owner) {
      console.log('SeedDemo - Creating branch...');
      try {
        branch = await Restaurant.create({
          name: 'The Spice Kitchen - Downtown',
          slug: 'spice-kitchen-downtown',
          hqId: restId,
          ownerId: owner._id,
          description: 'Our new downtown outlet with an exclusive vibe.',
          contact: restaurant.contact,
          address: { ...restaurant.address, street: 'Downtown Avenue' },
          settings: restaurant.settings,
          subscription: restaurant.subscription,
          mealOfDay: []
        });
        console.log('SeedDemo - Branch created successfully with ID:', branch._id);
      } catch (e) {
        console.error('SeedDemo - Error creating branch:', e);
        return next(e);
      }
      
      const QRCode = require('qrcode');
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
      const menuUrl = `${frontendUrl}/menu/${branch.slug}`;
      const qrDataUrl = await QRCode.toDataURL(menuUrl, { width: 500, margin: 2, color: { dark: '#1a1a2e', light: '#ffffff' } });
      branch.qrCodeUrl = qrDataUrl;
      await branch.save();
    }

    if (owner && branch) {
      if (!owner.accessibleBranches) owner.accessibleBranches = [];
      if (!owner.accessibleBranches.some(id => id.toString() === branch._id.toString())) {
        owner.accessibleBranches.push(branch._id);
        await owner.save();
      }
      console.log('Owner accessible branches:', owner.accessibleBranches);
    }

    const butterChicken = await MenuItem.findOne({ name: 'Butter Chicken', restaurantId: restId });
    if (branch && butterChicken) {
      const branchOverride = { branchId: branch._id, price: 350, isAvailable: true };
      const itemToUpdate = await MenuItem.findById(butterChicken._id);
      const existingOverrideIndex = itemToUpdate.branchOverrides.findIndex(o => o.branchId.toString() === branch._id.toString());
      if (existingOverrideIndex > -1) {
        itemToUpdate.branchOverrides.set(existingOverrideIndex, branchOverride);
      } else {
        itemToUpdate.branchOverrides.push(branchOverride);
      }
      itemToUpdate.markModified('branchOverrides');
      await itemToUpdate.save();

      branch.mealOfDay = [butterChicken._id];
      await branch.save();
    }

    if (branch && butterChicken) {
      await Combo.deleteMany({ restaurantId: branch._id });
      await Combo.create({
        restaurantId: branch._id,
        name: 'Downtown Special Combo',
        description: 'Exclusive to our Downtown outlet.',
        items: [{ menuItemId: butterChicken._id }],
        comboPrice: 400,
        originalPrice: 450,
        isAvailable: true,
        isVeg: false
      });
      
      // Add a couple of dummy orders for the Downtown branch so Dashboard shows data
      const Order = require('../models/Order');
      await Order.deleteMany({ restaurantId: branch._id });
      
      await Order.create({
        restaurantId: branch._id,
        orderNumber: 'DT-1001',
        customerInfo: { name: 'Alice Downtown', phone: '9876543210' },
        items: [
          { menuItemId: butterChicken._id, name: 'Butter Chicken', quantity: 2, price: 350, selectedOptions: [] }
        ],
        subtotal: 700,
        tax: 35,
        total: 735,
        status: 'completed',
        orderType: 'dine-in',
        paymentStatus: 'paid',
        paymentMethod: 'card'
      });
      
      await Order.create({
        restaurantId: branch._id,
        orderNumber: 'DT-1002',
        customerInfo: { name: 'Bob City', phone: '9876543211' },
        items: [
          { menuItemId: butterChicken._id, name: 'Butter Chicken', quantity: 1, price: 350, selectedOptions: [] }
        ],
        subtotal: 350,
        tax: 17.5,
        total: 367.5,
        status: 'preparing',
        orderType: 'takeaway',
        paymentStatus: 'unpaid'
      });
    }

    res.json({ success: true, message: 'Demo branch seeded' });
  } catch (error) {
    next(error);
  }
};
