const CustomerService = require('../services/CustomerService');

exports.getCustomerByPhone = async (req, res, next) => {
  try {
    const { restaurantId, phone } = req.params;
    const customer = await CustomerService.getCustomerByPhone(restaurantId, phone);
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });
    
    const hasBranchAccess = req.user?.accessibleBranches?.some(
      branchId => branchId.toString() === restaurantId
    );
    const hasStaffAccess = req.user && (
      req.user.role === 'superadmin' ||
      req.user.restaurantId?.toString() === restaurantId ||
      hasBranchAccess
    );

    let safeData = customer;
    if (!hasStaffAccess) {
      // PII Masking
      const maskEmail = (email) => {
        if (!email) return email;
        const [name, domain] = email.split('@');
        return `${name[0]}***${name[name.length - 1]}@${domain}`;
      };
      
      const maskPhone = (phone) => {
        if (!phone) return phone;
        return `******${phone.slice(-4)}`;
      };

      safeData = {
        _id: customer._id,
        name: customer.name.split(' ')[0], // only return first name
        phone: maskPhone(customer.phone),
        email: maskEmail(customer.email),
        preferences: customer.preferences
      };
    }

    res.json({ success: true, data: safeData });
  } catch (error) {
    next(error);
  }
};

exports.getCustomerOrders = async (req, res, next) => {
  try {
    const { customerId } = req.params;
    const Customer = require('../models/Customer');
    const customer = await Customer.findById(customerId).select('restaurantId');
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const targetRestaurantId = req.query.restaurantId || customer.restaurantId;
    const orders = await CustomerService.getCustomerOrders(customerId, targetRestaurantId);
    res.json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
};
