const MenuCategory = require('../models/MenuCategory');
const MenuItem = require('../models/MenuItem');
const Combo = require('../models/Combo');
const { emitToRestaurant, emitToPublic } = require('../utils/socketHelper');
const { createClient } = require('redis');
const { uploadImage } = require('../services/storageService');

// ====== DISTRIBUTED REDIS & IN-MEMORY HYBRID MENU CACHE ======
let redisClient = null;
if (process.env.REDIS_URL) {
  redisClient = createClient({ url: process.env.REDIS_URL });
  redisClient.connect().catch(err => console.error('Redis connection error in menuController:', err));
}

const memoryMenuCache = new Map();
const CACHE_TTL_SEC = 60; // 60s TTL

const getCachedMenu = async (restaurantId) => {
  if (!restaurantId) return null;
  const key = `menuCache:${restaurantId.toString()}`;
  if (redisClient && redisClient.isReady) {
    try {
      const data = await redisClient.get(key);
      if (data) return JSON.parse(data);
    } catch (err) {
      console.error('Redis menu cache read error:', err);
    }
  }
  const cached = memoryMenuCache.get(restaurantId.toString());
  if (cached && (Date.now() - cached.timestamp < CACHE_TTL_SEC * 1000)) {
    return cached.data;
  }
  return null;
};

const setCachedMenu = async (restaurantId, data) => {
  if (!restaurantId) return;
  const key = `menuCache:${restaurantId.toString()}`;
  if (redisClient && redisClient.isReady) {
    try {
      await redisClient.setEx(key, CACHE_TTL_SEC, JSON.stringify(data));
    } catch (err) {
      console.error('Redis menu cache write error:', err);
    }
  }
  memoryMenuCache.set(restaurantId.toString(), { timestamp: Date.now(), data });
};

const clearMenuCache = async (restaurantId) => {
  if (!restaurantId) return;
  const key = `menuCache:${restaurantId.toString()}`;
  if (redisClient && redisClient.isReady) {
    try {
      await redisClient.del(key);
    } catch (err) {
      console.error('Redis menu cache clear error:', err);
    }
  }
  memoryMenuCache.delete(restaurantId.toString());
};

// ====== CATEGORIES ======

// @desc    Create category
exports.createCategory = async (req, res, next) => {
  try {
    const count = await MenuCategory.countDocuments({ restaurantId: req.params.restaurantId });
    const category = await MenuCategory.create({
      ...req.body,
      restaurantId: req.params.restaurantId,
      displayOrder: req.body.displayOrder || count
    });
    await clearMenuCache(req.params.restaurantId);
    if (req.io) { emitToRestaurant(req.io, req.params.restaurantId, 'menuUpdate'); }
    res.status(201).json({ success: true, data: category });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all categories for a restaurant
exports.getCategories = async (req, res, next) => {
  try {
    const Restaurant = require('../models/Restaurant');
    const restaurant = await Restaurant.findById(req.params.restaurantId);
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    
    const queryIds = [restaurant._id];
    if (restaurant.hqId) queryIds.push(restaurant.hqId);

    const categories = await MenuCategory.find({
      restaurantId: { $in: queryIds },
      isActive: true
    }).sort('displayOrder');
    res.json({ success: true, data: categories });
  } catch (error) {
    next(error);
  }
};

// @desc    Update category
exports.updateCategory = async (req, res, next) => {
  try {
    const category = await MenuCategory.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    await clearMenuCache(category.restaurantId);
    if (req.io) { emitToRestaurant(req.io, category.restaurantId, 'menuUpdate'); }
    res.json({ success: true, data: category });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete category
exports.deleteCategory = async (req, res, next) => {
  try {
    const category = await MenuCategory.findByIdAndUpdate(req.params.id, { isActive: false });
    if (category) await clearMenuCache(category.restaurantId);
    if (req.io && category) { emitToRestaurant(req.io, category.restaurantId, 'menuUpdate'); }
    res.json({ success: true, message: 'Category removed' });
  } catch (error) {
    next(error);
  }
};

// ====== MENU ITEMS ======

// @desc    Create menu item
exports.createMenuItem = async (req, res, next) => {
  try {
    const image = req.file
      ? await uploadImage(req.file.buffer, `restoos/${req.params.restaurantId}`)
      : req.body.image || '';
    const item = await MenuItem.create({
      ...req.body,
      restaurantId: req.params.restaurantId,
      image
    });
    await clearMenuCache(req.params.restaurantId);
    if (req.io) { emitToRestaurant(req.io, req.params.restaurantId, 'menuUpdate'); }
    res.status(201).json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all menu items for a restaurant
exports.getMenuItems = async (req, res, next) => {
  try {
    const Restaurant = require('../models/Restaurant');
    const restaurant = await Restaurant.findById(req.params.restaurantId);
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    
    const queryIds = [restaurant._id];
    if (restaurant.hqId) queryIds.push(restaurant.hqId);

    const filter = { restaurantId: { $in: queryIds }, isActive: true };
    if (req.query.category) filter.categoryId = req.query.category;
    if (req.query.available === 'true') filter.isAvailable = true;
    if (req.query.veg === 'true') filter.isVeg = true;

    const items = await MenuItem.find(filter)
      .populate('categoryId', 'name')
      .populate('pairsWith', 'name price image isVeg')
      .sort('displayOrder').lean();
    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
};

// @desc    Update menu item
exports.updateMenuItem = async (req, res, next) => {
  try {
    if (req.file) req.body.image = await uploadImage(req.file.buffer, 'restoos/menu');
    const item = await MenuItem.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    await clearMenuCache(item.restaurantId);
    if (req.io) { emitToRestaurant(req.io, item.restaurantId, 'menuUpdate'); }
    res.json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle availability
exports.toggleAvailability = async (req, res, next) => {
  try {
    const item = await MenuItem.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    item.isAvailable = !item.isAvailable;
    await item.save();
    await clearMenuCache(item.restaurantId);
    if (req.io) { emitToRestaurant(req.io, item.restaurantId, 'menuUpdate'); }
    res.json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle Meal of the Day
exports.toggleMealOfDay = async (req, res, next) => {
  try {
    const item = await MenuItem.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    if (item.isMealOfDay) {
      // Turn off meal of day
      item.isMealOfDay = false;
      item.mealOfDayDate = null;
    } else {
      // Turn on meal of day
      item.isMealOfDay = true;
      item.mealOfDayDate = today;
    }
    await item.save();
    await clearMenuCache(item.restaurantId);
    if (req.io) { emitToRestaurant(req.io, item.restaurantId, 'menuUpdate'); }
    res.json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete menu item
exports.deleteMenuItem = async (req, res, next) => {
  try {
    const item = await MenuItem.findByIdAndUpdate(req.params.id, { isActive: false });
    if (item) await clearMenuCache(item.restaurantId);
    if (req.io && item) { emitToRestaurant(req.io, item.restaurantId, 'menuUpdate'); emitToPublic(req.io, item.restaurantId, 'menuUpdate'); }
    res.json({ success: true, message: 'Item removed' });
  } catch (error) {
    next(error);
  }
};

// @desc    Get full menu (categories with items) - Public
exports.getFullMenu = async (req, res, next) => {
  try {
    const cachedData = await getCachedMenu(req.params.restaurantId);
    if (cachedData) {
      res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=30');
      return res.json(cachedData);
    }

    const Restaurant = require('../models/Restaurant');
    const branch = await Restaurant.findById(req.params.restaurantId).lean();
    if (!branch) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    
    const queryIds = [branch._id];
    if (branch.hqId) queryIds.push(branch.hqId);

    const categories = await MenuCategory.find({
      restaurantId: { $in: queryIds },
      isActive: true
    }).sort('displayOrder').lean();

    let items = await MenuItem.find({
      restaurantId: { $in: queryIds },
      isActive: true
    }).populate('pairsWith', 'name price image isVeg _id').sort('displayOrder').lean();

    // Apply branch overrides and meal of the day
    items = items.map(item => {
      let isMealOfDay = false;
      if (branch.mealOfDay && branch.mealOfDay.some(mId => mId.toString() === item._id.toString())) {
        isMealOfDay = true;
      } else if (!branch.hqId && item.isMealOfDay) { // fallback for legacy HQ
        isMealOfDay = true;
      }

      const override = item.branchOverrides?.find(o => o.branchId.toString() === branch._id.toString());
      return {
        ...item,
        price: override && override.price !== undefined ? override.price : item.price,
        isAvailable: override && override.isAvailable !== undefined ? override.isAvailable : item.isAvailable,
        isMealOfDay
      };
    }).filter(i => i.isAvailable); // filter out items made unavailable

    // Compute bestseller threshold (top 20% by salesCount)
    const salesCounts = items.map(i => i.salesCount || 0).sort((a, b) => b - a);
    const bestsellerThreshold = salesCounts[Math.floor(salesCounts.length * 0.2)] || 5;

    // Add computed tags
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const enrichedItems = items.map(item => ({
      ...item,
      isBestseller: (item.salesCount || 0) >= bestsellerThreshold && bestsellerThreshold > 0,
      isNew: new Date(item.createdAt) > sevenDaysAgo
    }));

    const menu = categories.map(cat => ({
      ...cat,
      items: enrichedItems.filter(item => item.categoryId.toString() === cat._id.toString())
    }));

    // Get combos (specific to the branch!)
    const combos = await Combo.find({
      restaurantId: branch._id,
      isActive: true,
      isAvailable: true
    }).populate('items.menuItemId', 'name price image isVeg').sort('displayOrder').lean();

    // Get meal of the day items
    const mealOfDayItems = enrichedItems.filter(item => item.isMealOfDay);

    const payload = { 
      success: true, 
      data: menu,
      combos: combos,
      mealOfDay: mealOfDayItems
    };

    await setCachedMenu(req.params.restaurantId, payload);
    res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=30');
    res.json(payload);
  } catch (error) {
    next(error);
  }
};

// @desc    Update branch override for a menu item
exports.updateBranchOverride = async (req, res, next) => {
  try {
    const { branchId, price, isAvailable, isMealOfDay } = req.body;
    
    if (req.user.role !== 'superadmin') {
      const allowedRestaurants = [req.user.restaurantId?.toString(), ...(req.user.accessibleBranches?.map(b => b.toString()) || [])].filter(Boolean);
      if (!allowedRestaurants.includes(branchId.toString())) {
        return res.status(403).json({ success: false, message: 'Not authorized to modify this branch' });
      }
    }
    
    // Explicit Validation to prevent Negative Price Injection
    if (price !== undefined) {
      const parsedPrice = Number(price);
      if (isNaN(parsedPrice) || parsedPrice < 0) {
        return res.status(400).json({ success: false, message: 'Price override must be a positive number' });
      }
    }

    const item = await MenuItem.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    
    // Update branch overrides for price and availability
    const overrideIndex = item.branchOverrides.findIndex(o => o.branchId.toString() === branchId);
    if (overrideIndex > -1) {
      if (price !== undefined) item.branchOverrides[overrideIndex].price = price;
      if (isAvailable !== undefined) item.branchOverrides[overrideIndex].isAvailable = isAvailable;
    } else {
      item.branchOverrides.push({ branchId, price, isAvailable });
    }
    await item.save();

    // Handle Meal of the Day in the Restaurant document
    if (isMealOfDay !== undefined) {
      const Restaurant = require('../models/Restaurant');
      const branch = await Restaurant.findById(branchId);
      if (branch) {
        const mealIndex = branch.mealOfDay.indexOf(item._id);
        if (isMealOfDay && mealIndex === -1) {
          branch.mealOfDay.push(item._id);
        } else if (!isMealOfDay && mealIndex > -1) {
          branch.mealOfDay.splice(mealIndex, 1);
        }
        await branch.save();
      }
    }
    
    await clearMenuCache(branchId);
    if (req.io) { emitToRestaurant(req.io, branchId, 'menuUpdate'); emitToPublic(req.io, branchId, 'menuUpdate'); }
    res.json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};


// ====== COMBOS ======

// @desc    Create combo
exports.createCombo = async (req, res, next) => {
  try {
    // Calculate original price from items
    const itemIds = req.body.items.map(i => i.menuItemId);
    const menuItems = await MenuItem.find({ _id: { $in: itemIds }, restaurantId: req.params.restaurantId });
    const originalPrice = req.body.items.reduce((sum, comboItem) => {
      const mi = menuItems.find(m => m._id.toString() === comboItem.menuItemId);
      return sum + (mi ? (mi.discountPrice > 0 ? mi.discountPrice : mi.price) * (comboItem.quantity || 1) : 0);
    }, 0);

    // Auto-detect veg: combo is veg only if ALL items are veg
    const isVeg = menuItems.every(m => m.isVeg);

    const combo = await Combo.create({
      ...req.body,
      restaurantId: req.params.restaurantId,
      originalPrice,
      isVeg
    });
    await clearMenuCache(req.params.restaurantId);
    if (req.io) { emitToRestaurant(req.io, req.params.restaurantId, 'menuUpdate'); emitToPublic(req.io, req.params.restaurantId, 'menuUpdate'); }
    res.status(201).json({ success: true, data: combo });
  } catch (error) {
    next(error);
  }
};

// @desc    Get combos for a restaurant
exports.getCombos = async (req, res, next) => {
  try {
    const combos = await Combo.find({
      restaurantId: req.params.restaurantId,
      isActive: true
    }).populate('items.menuItemId', 'name price image isVeg discountPrice').sort('displayOrder');
    res.json({ success: true, data: combos });
  } catch (error) {
    next(error);
  }
};

// @desc    Update combo
exports.updateCombo = async (req, res, next) => {
  try {
    // Recalculate original price if items changed
    if (req.body.items) {
      const itemIds = req.body.items.map(i => i.menuItemId);
      const menuItems = await MenuItem.find({ _id: { $in: itemIds }, restaurantId: req.params.restaurantId });
      req.body.originalPrice = req.body.items.reduce((sum, comboItem) => {
        const mi = menuItems.find(m => m._id.toString() === comboItem.menuItemId);
        return sum + (mi ? (mi.discountPrice > 0 ? mi.discountPrice : mi.price) * (comboItem.quantity || 1) : 0);
      }, 0);
      req.body.isVeg = menuItems.every(m => m.isVeg);
    }
    const combo = await Combo.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!combo) return res.status(404).json({ success: false, message: 'Combo not found' });
    await clearMenuCache(combo.restaurantId);
    if (req.io) { emitToRestaurant(req.io, combo.restaurantId, 'menuUpdate'); emitToPublic(req.io, combo.restaurantId, 'menuUpdate'); }
    res.json({ success: true, data: combo });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete combo
exports.deleteCombo = async (req, res, next) => {
  try {
    const combo = await Combo.findByIdAndUpdate(req.params.id, { isActive: false });
    if (combo) await clearMenuCache(combo.restaurantId);
    if (req.io && combo) { emitToRestaurant(req.io, combo.restaurantId, 'menuUpdate'); emitToPublic(req.io, combo.restaurantId, 'menuUpdate'); }
    res.json({ success: true, message: 'Combo removed' });
  } catch (error) {
    next(error);
  }
};
