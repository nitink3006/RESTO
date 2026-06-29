const Customer = require('../models/Customer');
const Campaign = require('../models/Campaign');

exports.getMarketingStats = async (req, res) => {
  try {
    const { restaurantId } = req.params;
    let customers = await Customer.find({ restaurantId });

    const Restaurant = require('../models/Restaurant');
    const restaurant = await Restaurant.findById(restaurantId);
    const tiers = restaurant?.settings?.loyaltyTiers || { bronzeMax: 3000, silverMax: 8000, goldMax: 15000 };

    customers = await Promise.all(customers.map(async (c) => {
      let changed = false;
      let newTier = 'Platinum';
      if (c.totalSpent <= tiers.bronzeMax) newTier = 'Bronze';
      else if (c.totalSpent <= tiers.silverMax) newTier = 'Silver';
      else if (c.totalSpent <= tiers.goldMax) newTier = 'Gold';
      
      if (c.loyaltyTier !== newTier) { c.loyaltyTier = newTier; changed = true; }
      
      let newRfm = 'new';
      const daysSinceLast = c.lastVisit ? Math.floor((new Date() - c.lastVisit) / (1000 * 60 * 60 * 24)) : 0;
      if (c.totalOrders >= 10 && c.totalSpent >= 10000) newRfm = 'champion';
      else if (c.totalOrders >= 4) newRfm = 'loyal';
      else if (daysSinceLast > 30 && c.totalOrders > 2) newRfm = 'at_risk';
      else if (daysSinceLast > 60) newRfm = 'lost';
      
      if (c.rfmSegment !== newRfm) { c.rfmSegment = newRfm; changed = true; }
      if (changed) await c.save();
      return c;
    }));

    const stats = {
      totalCustomers: customers.length,
      optedIn: customers.filter(c => c.marketingOptIn).length,
      segments: {
        champion: 0, loyal: 0, potential: 0, new: 0, at_risk: 0, lost: 0, unknown: 0
      },
      tiers: {
        Bronze: 0, Silver: 0, Gold: 0, Platinum: 0
      }
    };

    customers.forEach(c => {
      if (stats.segments[c.rfmSegment] !== undefined) stats.segments[c.rfmSegment]++;
      if (stats.tiers[c.loyaltyTier] !== undefined) stats.tiers[c.loyaltyTier]++;
    });

    res.json({ success: true, data: stats });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.sendCampaign = async (req, res) => {
  try {
    const { restaurantId, targetSegment, message, offerCode } = req.body;
    
    let filter = { restaurantId, marketingOptIn: true };
    if (targetSegment !== 'all') {
      filter.rfmSegment = targetSegment;
    }

    const targetCustomers = await Customer.find(filter);
    
    // MOCK BROADCAST: In a real scenario, integrate Twilio / Meta WhatsApp API here
    // For now, we simulate success and return how many users were targeted.
    
    // Simulate delay for API call
    await new Promise(resolve => setTimeout(resolve, 1500));

    // Save campaign history
    const campaign = await Campaign.create({
      restaurantId,
      targetSegment,
      message,
      offerCode,
      targetedCount: targetCustomers.length,
      status: 'sent'
    });

    res.json({ 
      success: true, 
      message: `Campaign successfully launched to ${targetCustomers.length} customers!`,
      targetedCount: targetCustomers.length,
      campaign
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCampaigns = async (req, res) => {
  try {
    const campaigns = await Campaign.find({ restaurantId: req.params.restaurantId }).sort({ sentAt: -1 }).limit(20);
    res.json({ success: true, data: campaigns });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
