const cron = require('node-cron');
const Customer = require('../models/Customer');
const Restaurant = require('../models/Restaurant');

// Run every night at midnight (0 0 * * *)
const initCronJobs = () => {
  cron.schedule('0 0 * * *', async () => {
    console.log('Cron Job: Starting midnight customer RFM and Loyalty Tier recalculation...');
    try {
      const restaurants = await Restaurant.find().select('_id settings');
      
      for (const restaurant of restaurants) {
        const tiers = restaurant.settings?.loyaltyTiers || { bronzeMax: 3000, silverMax: 8000, goldMax: 15000 };
        
        const customers = await Customer.find({ restaurantId: restaurant._id });
        
        const bulkOps = [];
        
        for (const c of customers) {
          let changed = false;
          let newTier = 'Platinum';
          if (c.totalSpent <= tiers.bronzeMax) newTier = 'Bronze';
          else if (c.totalSpent <= tiers.silverMax) newTier = 'Silver';
          else if (c.totalSpent <= tiers.goldMax) newTier = 'Gold';
          
          let newRfm = 'new';
          const daysSinceLast = c.lastVisit ? Math.floor((new Date() - c.lastVisit) / (1000 * 60 * 60 * 24)) : 0;
          if (c.totalOrders >= 10 && c.totalSpent >= 10000) newRfm = 'champion';
          else if (c.totalOrders >= 4) newRfm = 'loyal';
          else if (daysSinceLast > 30 && c.totalOrders > 2) newRfm = 'at_risk';
          else if (daysSinceLast > 60) newRfm = 'lost';
          
          if (c.loyaltyTier !== newTier || c.rfmSegment !== newRfm) {
            bulkOps.push({
              updateOne: {
                filter: { _id: c._id },
                update: { $set: { loyaltyTier: newTier, rfmSegment: newRfm } }
              }
            });
          }
        }
        
        if (bulkOps.length > 0) {
          await Customer.bulkWrite(bulkOps);
          console.log(`Cron Job: Updated ${bulkOps.length} customers for restaurant ${restaurant._id}`);
        }
      }
      console.log('Cron Job: Completed customer RFM updates successfully.');
    } catch (error) {
      console.error('Cron Job: Error updating customer RFM:', error);
    }
  });
};

module.exports = { initCronJobs };
