const Restaurant = require('../models/Restaurant');
const User = require('../models/User');
const QRCode = require('qrcode');
const path = require('path');
const fs = require('fs');

// @desc    Create restaurant
// @route   POST /api/restaurants
exports.createRestaurant = async (req, res) => {
  try {
    const existing = await Restaurant.findOne({ ownerId: req.user._id });
    if (existing && req.user.role !== 'superadmin') {
      return res.status(400).json({ success: false, message: 'You already have a restaurant. Upgrade to Enterprise for multi-outlet.' });
    }
    const restaurant = await Restaurant.create({ ...req.body, ownerId: req.user._id });

    // Generate QR Code
    const frontendUrl = process.env.FRONTEND_URL || 'https://resto-sigma-three.vercel.app';
    const menuUrl = `${frontendUrl}/menu/${restaurant.slug}`;
    const qrDataUrl = await QRCode.toDataURL(menuUrl, { width: 500, margin: 2, color: { dark: '#1a1a2e', light: '#ffffff' } });
    restaurant.qrCodeUrl = qrDataUrl;
    await restaurant.save();

    // Link user to restaurant
    await User.findByIdAndUpdate(req.user._id, { restaurantId: restaurant._id });

    res.status(201).json({ success: true, data: restaurant });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get restaurant by ID
// @route   GET /api/restaurants/:id
exports.getRestaurant = async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id).populate('ownerId', 'name email');
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    res.json({ success: true, data: restaurant });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get restaurant by slug (public menu)
// @route   GET /api/restaurants/slug/:slug
exports.getRestaurantBySlug = async (req, res) => {
  try {
    const { slug } = req.params;
    const restaurant = await Restaurant.findOne({ slug: slug, isActive: true });
    if (!restaurant) {
      console.log(`❌ Restaurant not found for slug: ${slug}`);
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }
    res.json({ success: true, data: restaurant });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update restaurant
// @route   PUT /api/restaurants/:id
exports.updateRestaurant = async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });
    if (restaurant.ownerId.toString() !== req.user._id.toString() && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    const isSlugModified = req.body.slug && req.body.slug !== restaurant.slug;
    
    Object.assign(restaurant, req.body);
    
    if (isSlugModified) {
      const QRCode = require('qrcode');
      const frontendUrl = process.env.FRONTEND_URL || 'https://resto-sigma-three.vercel.app';
      const menuUrl = `${frontendUrl}/menu/${restaurant.slug}`;
      const qrDataUrl = await QRCode.toDataURL(menuUrl, { width: 500, margin: 2, color: { dark: '#1a1a2e', light: '#ffffff' } });
      restaurant.qrCodeUrl = qrDataUrl;
    }

    await restaurant.save();
    if (req.io) req.io.to(`restaurant_${restaurant._id}`).emit('restaurantUpdate');
    res.json({ success: true, data: restaurant });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get my restaurant
// @route   GET /api/restaurants/my/restaurant
exports.getMyRestaurant = async (req, res) => {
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
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Regenerate QR code
// @route   POST /api/restaurants/:id/qr
exports.regenerateQR = async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });

    const frontendUrl = process.env.FRONTEND_URL || 'https://resto-sigma-three.vercel.app';
    const menuUrl = `${frontendUrl}/menu/${restaurant.slug}`;
    const qrDataUrl = await QRCode.toDataURL(menuUrl, { width: 500, margin: 2, color: { dark: '#1a1a2e', light: '#ffffff' } });
    restaurant.qrCodeUrl = qrDataUrl;
    await restaurant.save();

    if (req.io) req.io.to(`restaurant_${restaurant._id}`).emit('restaurantUpdate');

    res.json({ success: true, data: { qrCodeUrl: restaurant.qrCodeUrl, menuUrl } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all restaurants (Super Admin only)
// @route   GET /api/restaurants/all
exports.getAllRestaurants = async (req, res) => {
  try {
    const restaurants = await Restaurant.find()
      .populate('ownerId', 'name email phone')
      .sort('-createdAt');
    res.json({ success: true, data: restaurants });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
