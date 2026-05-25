const User = require('../models/User');

exports.addStaff = async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body;
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ success: false, message: 'Email already exists' });

    const staff = await User.create({
      name, email, phone, password,
      role: role || 'staff',
      restaurantId: req.params.restaurantId,
      permissions: {
        canManageMenu: ['staff', 'manager'].includes(role),
        canManageOrders: true,
        canManageStaff: role === 'manager',
        canViewAnalytics: ['staff', 'manager'].includes(role),
        canManageInventory: ['staff', 'manager'].includes(role)
      }
    });
    res.status(201).json({ success: true, data: staff });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getStaff = async (req, res) => {
  try {
    const staff = await User.find({ restaurantId: req.params.restaurantId, role: { $in: ['manager', 'staff', 'waiter', 'kitchen'] } })
      .select('-password').sort('-createdAt');
    res.json({ success: true, data: staff });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateStaff = async (req, res) => {
  try {
    const staff = await User.findByIdAndUpdate(req.params.id, req.body, { new: true }).select('-password');
    if (!staff) return res.status(404).json({ success: false, message: 'Staff not found' });
    res.json({ success: true, data: staff });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteStaff = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ success: true, message: 'Staff deactivated' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getKitchenStaff = async (req, res) => {
  try {
    const kitchen = await User.find({ restaurantId: req.params.restaurantId, role: 'kitchen', isActive: true })
      .select('name email phone avatar');
    res.json({ success: true, data: kitchen });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
