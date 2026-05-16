const MenuCategory = require('../models/MenuCategory');
const MenuItem = require('../models/MenuItem');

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
    const categories = await MenuCategory.find({
      restaurantId: req.params.restaurantId,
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
    const filter = { restaurantId: req.params.restaurantId, isActive: true };
    if (req.query.category) filter.categoryId = req.query.category;
    if (req.query.available === 'true') filter.isAvailable = true;
    if (req.query.veg === 'true') filter.isVeg = true;

    const items = await MenuItem.find(filter)
      .populate('categoryId', 'name')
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
    const categories = await MenuCategory.find({
      restaurantId: req.params.restaurantId,
      isActive: true
    }).sort('displayOrder').lean();

    const items = await MenuItem.find({
      restaurantId: req.params.restaurantId,
      isActive: true,
      isAvailable: true
    }).sort('displayOrder').lean();

    const menu = categories.map(cat => ({
      ...cat,
      items: items.filter(item => item.categoryId.toString() === cat._id.toString())
    }));

    res.json({ success: true, data: menu });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
