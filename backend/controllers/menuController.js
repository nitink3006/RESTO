const MenuCategory = require('../models/MenuCategory');
const MenuItem = require('../models/MenuItem');
const Combo = require('../models/Combo');

// ====== CATEGORIES ======

// @desc    Create category
exports.createCategory = async (req, res) => {
  try {
    const count = await MenuCategory.countDocuments({ restaurantId: req.params.restaurantId });
    const category = await MenuCategory.create({
      ...req.body,
      restaurantId: req.params.restaurantId,
      displayOrder: req.body.displayOrder || count
    });
    if (req.io) req.io.to(`restaurant_${req.params.restaurantId}`).emit('menuUpdate');
    res.status(201).json({ success: true, data: category });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all categories for a restaurant
exports.getCategories = async (req, res) => {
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
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update category
exports.updateCategory = async (req, res) => {
  try {
    const category = await MenuCategory.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    if (req.io) req.io.to(`restaurant_${category.restaurantId}`).emit('menuUpdate');
    res.json({ success: true, data: category });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete category
exports.deleteCategory = async (req, res) => {
  try {
    const category = await MenuCategory.findByIdAndUpdate(req.params.id, { isActive: false });
    if (req.io && category) req.io.to(`restaurant_${category.restaurantId}`).emit('menuUpdate');
    res.json({ success: true, message: 'Category removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ====== MENU ITEMS ======

// @desc    Create menu item
exports.createMenuItem = async (req, res) => {
  try {
    const item = await MenuItem.create({
      ...req.body,
      restaurantId: req.params.restaurantId,
      image: req.file ? `/uploads/${req.file.filename}` : req.body.image || ''
    });
    if (req.io) req.io.to(`restaurant_${req.params.restaurantId}`).emit('menuUpdate');
    res.status(201).json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all menu items for a restaurant
exports.getMenuItems = async (req, res) => {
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
      .sort('displayOrder');
    res.json({ success: true, data: items });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update menu item
exports.updateMenuItem = async (req, res) => {
  try {
    if (req.file) req.body.image = `/uploads/${req.file.filename}`;
    const item = await MenuItem.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    if (req.io) req.io.to(`restaurant_${item.restaurantId}`).emit('menuUpdate');
    res.json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Toggle availability
exports.toggleAvailability = async (req, res) => {
  try {
    const item = await MenuItem.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    item.isAvailable = !item.isAvailable;
    await item.save();
    if (req.io) req.io.to(`restaurant_${item.restaurantId}`).emit('menuUpdate');
    res.json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Toggle Meal of the Day
exports.toggleMealOfDay = async (req, res) => {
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
    if (req.io) req.io.to(`restaurant_${item.restaurantId}`).emit('menuUpdate');
    res.json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete menu item
exports.deleteMenuItem = async (req, res) => {
  try {
    const item = await MenuItem.findByIdAndUpdate(req.params.id, { isActive: false });
    if (req.io && item) req.io.to(`restaurant_${item.restaurantId}`).emit('menuUpdate');
    res.json({ success: true, message: 'Item removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get full menu (categories with items) - Public
exports.getFullMenu = async (req, res) => {
  try {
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

    // Get active coupons for the branch
    const Coupon = require('../models/Coupon');
    const coupons = await Coupon.find({
      restaurantId: branch._id,
      isActive: true,
      $or: [
        { expiryDate: { $gte: new Date() } },
        { expiryDate: null }
      ]
    }).lean();

    // Get meal of the day items
    const mealOfDayItems = enrichedItems.filter(item => item.isMealOfDay);

    res.json({ 
      success: true, 
      data: menu,
      combos: combos,
      coupons: coupons,
      mealOfDay: mealOfDayItems
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update branch override for a menu item
exports.updateBranchOverride = async (req, res) => {
  try {
    const { branchId, price, isAvailable, isMealOfDay } = req.body;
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
    
    if (req.io) req.io.to(`restaurant_${branchId}`).emit('menuUpdate');
    res.json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


// ====== COMBOS ======

// @desc    Create combo
exports.createCombo = async (req, res) => {
  try {
    // Calculate original price from items
    const itemIds = req.body.items.map(i => i.menuItemId);
    const menuItems = await MenuItem.find({ _id: { $in: itemIds } });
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
    if (req.io) req.io.to(`restaurant_${req.params.restaurantId}`).emit('menuUpdate');
    res.status(201).json({ success: true, data: combo });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get combos for a restaurant
exports.getCombos = async (req, res) => {
  try {
    const combos = await Combo.find({
      restaurantId: req.params.restaurantId,
      isActive: true
    }).populate('items.menuItemId', 'name price image isVeg discountPrice').sort('displayOrder');
    res.json({ success: true, data: combos });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update combo
exports.updateCombo = async (req, res) => {
  try {
    // Recalculate original price if items changed
    if (req.body.items) {
      const itemIds = req.body.items.map(i => i.menuItemId);
      const menuItems = await MenuItem.find({ _id: { $in: itemIds } });
      req.body.originalPrice = req.body.items.reduce((sum, comboItem) => {
        const mi = menuItems.find(m => m._id.toString() === comboItem.menuItemId);
        return sum + (mi ? (mi.discountPrice > 0 ? mi.discountPrice : mi.price) * (comboItem.quantity || 1) : 0);
      }, 0);
      req.body.isVeg = menuItems.every(m => m.isVeg);
    }
    const combo = await Combo.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!combo) return res.status(404).json({ success: false, message: 'Combo not found' });
    if (req.io) req.io.to(`restaurant_${combo.restaurantId}`).emit('menuUpdate');
    res.json({ success: true, data: combo });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete combo
exports.deleteCombo = async (req, res) => {
  try {
    const combo = await Combo.findByIdAndUpdate(req.params.id, { isActive: false });
    if (req.io && combo) req.io.to(`restaurant_${combo.restaurantId}`).emit('menuUpdate');
    res.json({ success: true, message: 'Combo removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
