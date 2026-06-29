const Customer = require('../models/Customer');

exports.getCustomerByPhone = async (req, res) => {
  try {
    const { restaurantId, phone } = req.params;
    let customer = await Customer.findOne({ restaurantId, phone }).populate('preferences.favoriteItems', 'name');
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }
    
    const Restaurant = require('../models/Restaurant');
    const restaurant = await Restaurant.findById(restaurantId);
    const tiers = restaurant?.settings?.loyaltyTiers || { bronzeMax: 3000, silverMax: 8000, goldMax: 15000 };

    let changed = false;
    let newTier = 'Platinum';
    if (customer.totalSpent <= tiers.bronzeMax) newTier = 'Bronze';
    else if (customer.totalSpent <= tiers.silverMax) newTier = 'Silver';
    else if (customer.totalSpent <= tiers.goldMax) newTier = 'Gold';
    
    if (customer.loyaltyTier !== newTier) { customer.loyaltyTier = newTier; changed = true; }
    
    let newRfm = 'new';
    const daysSinceLast = customer.lastVisit ? Math.floor((new Date() - customer.lastVisit) / (1000 * 60 * 60 * 24)) : 0;
    if (customer.totalOrders >= 10 && customer.totalSpent >= 10000) newRfm = 'champion';
    else if (customer.totalOrders >= 4) newRfm = 'loyal';
    else if (daysSinceLast > 30 && customer.totalOrders > 2) newRfm = 'at_risk';
    else if (daysSinceLast > 60) newRfm = 'lost';
    
    if (customer.rfmSegment !== newRfm) { customer.rfmSegment = newRfm; changed = true; }
    if (changed) { await customer.save(); }

    res.json({ success: true, data: customer });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCustomerOrders = async (req, res) => {
  try {
    const Order = require('../models/Order');
    const { customerId } = req.params;
    const orders = await Order.find({ customerId })
      .sort('-createdAt')
      .limit(10);
    console.log(`getCustomerOrders for ${customerId} found ${orders.length} orders`);
    res.json({ success: true, data: orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
