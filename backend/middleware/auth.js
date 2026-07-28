const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  let token = req.cookies.token;
  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized, no token' });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id).select('-password');
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }
    if (!req.user.isActive) {
      return res.status(403).json({ success: false, message: 'Account deactivated' });
    }
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Not authorized, token failed' });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: `Role '${req.user.role}' not authorized` });
    }
    next();
  };
};

const optionalProtect = async (req, res, next) => {
  let token = req.cookies.token;
  if (!token) {
    return next();
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id).select('-password');
  } catch (error) {
    // ignore
  }
  next();
};

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });
};

const tenantCheck = (Model = null) => {
  return async (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, message: 'Not authenticated' });
    if (req.user.role === 'superadmin') return next();

    let targetRestaurantId = null;

    if (Model) {
      const id = req.params.id || req.params.orderId || req.params.customerId || 
                 req.params.itemId || req.params.staffId || req.params.menuItemId || 
                 req.params.categoryId || req.params.comboId || req.params.couponId || req.query.id;
      if (id) {
        try {
          const doc = await Model.findById(id).select('restaurantId');
          if (doc && doc.restaurantId) {
            targetRestaurantId = doc.restaurantId.toString();
          } else if (!doc) {
            return res.status(404).json({ success: false, message: 'Resource not found' });
          }
        } catch (e) {
          return res.status(400).json({ success: false, message: 'Invalid ID' });
        }
      }
    }

    if (!targetRestaurantId && req.params.restaurantId) {
      targetRestaurantId = req.params.restaurantId.toString();
    }

    if (!targetRestaurantId && req.query && req.query.restaurantId) {
      targetRestaurantId = req.query.restaurantId.toString();
    }

    if (req.body && (req.body.restaurantId || req.body.branchId)) {
      const bodyRestId = (req.body.restaurantId || req.body.branchId).toString();
      if (!targetRestaurantId) {
        targetRestaurantId = bodyRestId;
      } else if (targetRestaurantId.toString() !== bodyRestId) {
        return res.status(403).json({ success: false, message: 'Tenant ID mismatch: Body payload does not match resource tenant' });
      }
    }

    if (!targetRestaurantId && req.user.restaurantId) {
      targetRestaurantId = req.user.restaurantId.toString();
    }

    if (!targetRestaurantId) {
      return res.status(400).json({ success: false, message: 'Tenant context could not be verified' });
    }

    const hasAccess = 
      (req.user.restaurantId && req.user.restaurantId.toString() === targetRestaurantId) || 
      (req.user.accessibleBranches && req.user.accessibleBranches.map(id => id.toString()).includes(targetRestaurantId));

    if (!hasAccess) {
      return res.status(403).json({ success: false, message: 'Access denied: Tenant isolation enforced.' });
    }

    next();
  };
};

const CONSTANTS = require('../config/constants');

const preventRoleEscalation = (req, res, next) => {
  if (req.body.role) {
    const requesterLevel = CONSTANTS.ROLE_HIERARCHY[req.user.role] || 0;
    const targetLevel = CONSTANTS.ROLE_HIERARCHY[req.body.role] || 0;
    
    if (req.user.role !== 'superadmin' && targetLevel >= requesterLevel) {
      return res.status(403).json({ success: false, message: 'Cannot elevate privileges to or above your own level' });
    }
  }
  next();
};

module.exports = { protect, optionalProtect, authorize, generateToken, tenantCheck, preventRoleEscalation };
