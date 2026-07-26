const User = require('../models/User');

exports.addStaff = async (req, res, next) => {
  try {
    const { name, email, phone, password, role } = req.body;
    
    // Tenant Authorization and Escalation Check is handled by middleware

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
    next(error);
  }
};

exports.getStaff = async (req, res, next) => {
  try {
    const staff = await User.find({ restaurantId: req.params.restaurantId, role: { $in: ['manager', 'staff', 'waiter', 'kitchen'] } })
      .select('-password').sort('-createdAt');
    res.json({ success: true, data: staff });
  } catch (error) {
    next(error);
  }
};

exports.updateStaff = async (req, res, next) => {
  try {
    const staffToUpdate = await User.findById(req.params.id);
    if (!staffToUpdate) return res.status(404).json({ success: false, message: 'Staff not found' });
    
    // IDOR Check is handled by tenantCheck middleware

    // Mass Assignment Protection
    const { name, email, phone, role, isActive, permissions } = req.body;
    
    // Privilege Escalation Protection is now handled by preventRoleEscalation middleware for the 'role' field itself.
    // However, we MUST prevent lower-level users from modifying higher-level users' profiles (like email, password, isActive)
    // even if they omit the 'role' field in the payload.
    const CONSTANTS = require('../config/constants');

    const requesterLevel = CONSTANTS.ROLE_HIERARCHY[req.user.role] || 0;
    const targetUserLevel = CONSTANTS.ROLE_HIERARCHY[staffToUpdate.role] || 0;

    if (req.user.role !== 'superadmin' && targetUserLevel >= requesterLevel && req.user._id.toString() !== staffToUpdate._id.toString()) {
        return res.status(403).json({ success: false, message: 'You cannot modify the profile of a user with equal or higher privileges.' });
    }

    let newRole = staffToUpdate.role;
    if (role) {
      newRole = role;
    }

    staffToUpdate.name = name || staffToUpdate.name;
    staffToUpdate.email = email || staffToUpdate.email;
    staffToUpdate.phone = phone || staffToUpdate.phone;
    staffToUpdate.role = newRole;
    if (isActive !== undefined) staffToUpdate.isActive = isActive;
    if (permissions && (req.user.role === 'superadmin' || req.user.role === 'owner')) {
      staffToUpdate.permissions = { ...staffToUpdate.permissions, ...permissions };
    }

    await staffToUpdate.save();
    
    // exclude password
    const staff = await User.findById(staffToUpdate._id).select('-password');
    res.json({ success: true, data: staff });
  } catch (error) {
    next(error);
  }
};

exports.deleteStaff = async (req, res, next) => {
  try {
    const staffToDelete = await User.findById(req.params.id);
    if (!staffToDelete) return res.status(404).json({ success: false, message: 'Staff not found' });
    
    // Prevent self-deletion
    if (staffToDelete._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own account' });
    }

    // Prevent deleting a superadmin
    if (staffToDelete.role === 'superadmin') {
      return res.status(403).json({ success: false, message: 'Superadmin accounts cannot be deleted' });
    }
    
    // Privilege Escalation Protection (Role Hierarchy Check)
    const CONSTANTS = require('../config/constants');
    const requesterLevel = CONSTANTS.ROLE_HIERARCHY[req.user.role] || 0;
    const targetUserLevel = CONSTANTS.ROLE_HIERARCHY[staffToDelete.role] || 0;

    if (req.user.role !== 'superadmin' && targetUserLevel >= requesterLevel) {
        return res.status(403).json({ success: false, message: 'You cannot delete a user with equal or higher privileges.' });
    }
    
    // IDOR Check
    if (req.user.role !== 'superadmin' && staffToDelete.restaurantId?.toString() !== req.user.restaurantId?.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this user' });
    }

    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Staff deleted permanently' });
  } catch (error) {
    next(error);
  }
};

exports.getKitchenStaff = async (req, res, next) => {
  try {
    const kitchen = await User.find({ restaurantId: req.params.restaurantId, role: 'kitchen', isActive: true })
      .select('name email phone avatar');
    res.json({ success: true, data: kitchen });
  } catch (error) {
    next(error);
  }
};
