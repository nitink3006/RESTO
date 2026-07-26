const CustomerService = require('../services/CustomerService');

exports.getCustomerByPhone = async (req, res, next) => {
  try {
    const { restaurantId, phone } = req.params;
    const customer = await CustomerService.getCustomerByPhone(restaurantId, phone);
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });
    
    let safeData = customer;
    if (!req.user || (req.user.role !== 'superadmin' && req.user.restaurantId?.toString() !== restaurantId)) {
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
        preferences: customer.preferences,
        loyaltyPoints: customer.loyaltyPoints,
        loyaltyTier: customer.loyaltyTier,
        dob: customer.dob,
        anniversary: customer.anniversary,
        totalSpent: customer.totalSpent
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
    const orders = await CustomerService.getCustomerOrders(customerId, req.user.restaurantId);
    res.json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
};
