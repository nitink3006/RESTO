const Customer = require('../models/Customer');
const Restaurant = require('../models/Restaurant');

class LoyaltyService {
  /**
   * Updates Customer RFM and Loyalty Points based on a new order
   */
  static async updateCustomerRFM(customerId, order, rewardPercent = 10) {
    const cust = await Customer.findById(customerId);
    if (!cust) return;
    
    cust.loyaltyPoints += Math.floor(order.total * (rewardPercent / 100));
    cust.totalSpent += order.total; 
    cust.totalOrders += 1;
    cust.lastVisit = new Date();
    
    const restaurant = await Restaurant.findById(order.restaurantId);
    const tiers = restaurant?.settings?.loyaltyTiers || { bronzeMax: 3000, silverMax: 8000, goldMax: 15000 };

    // Tier Gamification
    if (cust.totalSpent <= tiers.bronzeMax) cust.loyaltyTier = 'Bronze';
    else if (cust.totalSpent <= tiers.silverMax) cust.loyaltyTier = 'Silver';
    else if (cust.totalSpent <= tiers.goldMax) cust.loyaltyTier = 'Gold';
    else cust.loyaltyTier = 'Platinum';

    // RFM Segmentation Engine
    const daysSinceLast = cust.lastVisit ? Math.floor((new Date() - cust.lastVisit) / (1000 * 60 * 60 * 24)) : 0;
    if (cust.totalOrders >= 10 && cust.totalSpent >= 10000) cust.rfmSegment = 'champion';
    else if (cust.totalOrders >= 4) cust.rfmSegment = 'loyal';
    else if (daysSinceLast > 30 && cust.totalOrders > 2) cust.rfmSegment = 'at_risk';
    else if (daysSinceLast > 60) cust.rfmSegment = 'lost';
    else cust.rfmSegment = 'new';
    
    // Update Favorites
    order.items.forEach(item => {
      if (!cust.preferences.favoriteItems.includes(item.menuItemId)) {
        cust.preferences.favoriteItems.push(item.menuItemId);
      }
    });

    await cust.save();
  }
}

module.exports = LoyaltyService;
