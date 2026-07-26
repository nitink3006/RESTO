const Customer = require('../models/Customer');
const Campaign = require('../models/Campaign');
const mongoose = require('mongoose');
const { createClient } = require('redis');

let redisClient = null;
if (process.env.REDIS_URL) {
  redisClient = createClient({ url: process.env.REDIS_URL });
  redisClient.connect().catch(err => console.error('Redis connection failed:', err));
}

const CACHE_TTL_SEC = 60 * 60; // 1 hour caching in seconds

class MarketingService {
  /**
   * Calculate overall marketing statistics using MongoDB Aggregation
   */
  static async getMarketingStats(restaurantId) {
    const cacheKey = `marketingStats:${restaurantId}`;
    if (redisClient && redisClient.isReady) {
      try {
        const cached = await redisClient.get(cacheKey);
        if (cached) return JSON.parse(cached);
      } catch (err) {
        console.error('Redis GET error:', err);
      }
    }

    const aggregationResult = await Customer.aggregate([
      { $match: { restaurantId: new mongoose.Types.ObjectId(restaurantId) } },
      {
        $facet: {
          totalStats: [
            {
              $group: {
                _id: null,
                totalCustomers: { $sum: 1 },
                optedIn: { $sum: { $cond: ["$marketingOptIn", 1, 0] } }
              }
            }
          ],
          segmentStats: [
            {
              $group: {
                _id: "$rfmSegment",
                count: { $sum: 1 }
              }
            }
          ],
          tierStats: [
            {
              $group: {
                _id: "$loyaltyTier",
                count: { $sum: 1 }
              }
            }
          ]
        }
      }
    ]);

    const result = aggregationResult[0];
    const totalStats = result.totalStats[0] || { totalCustomers: 0, optedIn: 0 };
    
    const stats = {
      totalCustomers: totalStats.totalCustomers,
      optedIn: totalStats.optedIn,
      segments: { champion: 0, loyal: 0, potential: 0, new: 0, at_risk: 0, lost: 0, unknown: 0 },
      tiers: { Bronze: 0, Silver: 0, Gold: 0, Platinum: 0 }
    };

    result.segmentStats.forEach(seg => {
      if (seg._id && stats.segments[seg._id] !== undefined) {
        stats.segments[seg._id] = seg.count;
      }
    });

    result.tierStats.forEach(tier => {
      if (tier._id && stats.tiers[tier._id] !== undefined) {
        stats.tiers[tier._id] = tier.count;
      }
    });

    if (redisClient && redisClient.isReady) {
      try {
        await redisClient.setEx(cacheKey, CACHE_TTL_SEC, JSON.stringify(stats));
      } catch (err) {
        console.error('Redis SET error:', err);
      }
    }
    
    return stats;
  }

  /**
   * Queue a marketing campaign for background processing
   */
  static async enqueueCampaign(restaurantId, targetSegment, message, offerCode) {
    // Save campaign in pending status immediately
    const campaign = await Campaign.create({
      restaurantId,
      targetSegment,
      message,
      offerCode,
      targetedCount: 0,
      status: 'pending'
    });

    // Fire and forget background process
    this.processCampaign(campaign._id).catch(err => console.error('Campaign background process failed:', err));

    return { jobId: campaign._id };
  }

  /**
   * Background worker to process the campaign
   */
  static async processCampaign(campaignId) {
    const campaign = await Campaign.findById(campaignId);
    if (!campaign) return;

    campaign.status = 'processing';
    await campaign.save();

    let filter = { restaurantId: campaign.restaurantId, marketingOptIn: true };
    if (campaign.targetSegment !== 'all') {
      filter.rfmSegment = campaign.targetSegment;
    }

    const targetCustomers = await Customer.find(filter);
    
    // MOCK BROADCAST: Simulate chunked processing of bulk SMS/WhatsApp API
    for (let i = 0; i < targetCustomers.length; i += 50) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    campaign.targetedCount = targetCustomers.length;
    campaign.status = 'sent';
    campaign.sentAt = new Date();
    await campaign.save();
  }

  /**
   * Get historical campaigns
   */
  static async getCampaigns(restaurantId, limit = 20) {
    return await Campaign.find({ restaurantId }).sort({ sentAt: -1 }).limit(limit);
  }
}

module.exports = MarketingService;
