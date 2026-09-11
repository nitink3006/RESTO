const Order = require('../models/Order');
const Customer = require('../models/Customer');
const MenuItem = require('../models/MenuItem');
const Expense = require('../models/Expense');

exports.getDashboardStats = async (req, res, next) => {
  try {
    const restaurantId = req.params.restaurantId;
    const today = new Date(); today.setHours(0,0,0,0);
    const todayEnd = new Date(); todayEnd.setHours(23,59,59,999);

    const mongoose = require('mongoose');
    const Restaurant = require('../models/Restaurant');
    const restId = new mongoose.Types.ObjectId(restaurantId);

    const restaurantDoc = await Restaurant.findById(restaurantId).select('settings.timezone').lean();
    const tz = restaurantDoc?.settings?.timezone || 'Asia/Kolkata';

    const [todayAgg, activeOrders, customers, topItems, todayExpenses] = await Promise.all([
      Order.aggregate([
        { $match: { restaurantId: restId, createdAt: { $gte: today, $lte: todayEnd } } },
        { 
          $group: { 
            _id: null, 
            revenue: { $sum: '$total' }, 
            count: { $sum: 1 },
            pendingPayments: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'unpaid'] }, 1, 0] } },
            completedPayments: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, 1, 0] } },
            dineIn: { $sum: { $cond: [{ $eq: ['$orderType', 'dine-in'] }, 1, 0] } },
            takeaway: { $sum: { $cond: [{ $eq: ['$orderType', 'takeaway'] }, 1, 0] } },
            delivery: { $sum: { $cond: [{ $eq: ['$orderType', 'delivery'] }, 1, 0] } }
          } 
        }
      ]),
      Order.countDocuments({ restaurantId, createdAt: { $gte: today, $lte: todayEnd }, status: { $nin: ['completed','cancelled'] } }),
      Customer.countDocuments({ restaurantId }),
      MenuItem.find({ restaurantId, isActive: true }).sort('-salesCount').limit(10),
      Expense.aggregate([
        { $match: { restaurantId: restId, date: { $gte: today, $lte: todayEnd } } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ])
    ]);

    const todayStats = todayAgg[0] || { revenue: 0, count: 0, pendingPayments: 0, completedPayments: 0, dineIn: 0, takeaway: 0, delivery: 0 };
    const totalExpenses = todayExpenses[0]?.total || 0;
    const avgOrderValue = todayStats.count > 0 ? todayStats.revenue / todayStats.count : 0;

    // Hourly Revenue using Aggregation
    const hourlyAgg = await Order.aggregate([
      { $match: { restaurantId: restId, createdAt: { $gte: today, $lte: todayEnd } } },
      { $group: { _id: { $hour: { date: "$createdAt", timezone: tz } }, total: { $sum: "$total" } } }
    ]);
    const hourlyRevenue = Array(24).fill(0);
    hourlyAgg.forEach(h => { if (h._id !== null && h._id !== undefined) hourlyRevenue[h._id] = h.total; });

    // Last 7 days revenue using Aggregation
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0,0,0,0);
    
    const dailyAgg = await Order.aggregate([
      { $match: { restaurantId: restId, createdAt: { $gte: sevenDaysAgo, $lte: todayEnd } } },
      { $group: { 
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: tz } },
          revenue: { $sum: "$total" },
          orders: { $sum: 1 }
        } 
      },
      { $sort: { _id: 1 } }
    ]);

    // Fill missing days
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const found = dailyAgg.find(a => a._id === dateStr);
      last7Days.push({
        date: dateStr,
        revenue: found ? found.revenue : 0,
        orders: found ? found.orders : 0
      });
    }

    res.json({
      success: true,
      data: {
        today: { revenue: todayStats.revenue, expenses: totalExpenses, netProfit: todayStats.revenue - totalExpenses, orders: todayStats.count, avgOrderValue, customers },
        hourlyRevenue, last7Days, 
        orderTypes: { 'dine-in': todayStats.dineIn, takeaway: todayStats.takeaway, delivery: todayStats.delivery }, 
        topItems,
        payments: { pending: todayStats.pendingPayments, completed: todayStats.completedPayments },
        activeOrders
      }
    });
  } catch (error) {
    next(error);
  }
};

exports.getCustomerAnalytics = async (req, res, next) => {
  try {
    const mongoose = require('mongoose');
    const restId = new mongoose.Types.ObjectId(req.params.restaurantId);

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(Math.max(1, parseInt(req.query.limit, 10) || 50), 100);
    const skip = (page - 1) * limit;

    const [facetResults, segmentCounts, total] = await Promise.all([
      Customer.find({ restaurantId: req.params.restaurantId })
        .populate('preferences.favoriteItems', 'name price')
        .sort('-totalSpent')
        .skip(skip)
        .limit(limit),
      Customer.aggregate([
        { $match: { restaurantId: restId } },
        { $group: { _id: '$rfmSegment', count: { $sum: 1 } } }
      ]),
      Customer.countDocuments({ restaurantId: req.params.restaurantId })
    ]);

    const Restaurant = require('../models/Restaurant');
    const restaurant = await Restaurant.findById(req.params.restaurantId);
    const tiers = restaurant?.settings?.loyaltyTiers || { bronzeMax: 3000, silverMax: 8000, goldMax: 15000 };

    const customers = facetResults.map((c) => {
      const custObj = c.toObject();
      let newTier = 'Platinum';
      if (custObj.totalSpent <= tiers.bronzeMax) newTier = 'Bronze';
      else if (custObj.totalSpent <= tiers.silverMax) newTier = 'Silver';
      else if (custObj.totalSpent <= tiers.goldMax) newTier = 'Gold';
      custObj.loyaltyTier = newTier;
      return custObj;
    });

    const segments = { champion: 0, loyal: 0, potential: 0, new: 0, at_risk: 0, lost: 0 };
    segmentCounts.forEach(s => {
      if (s._id && segments[s._id] !== undefined) {
        segments[s._id] = s.count;
      }
    });

    res.json({
      success: true,
      data: {
        customers,
        segments,
        pagination: { total, page, limit, pages: Math.ceil(total / limit) }
      }
    });
  } catch (error) {
    next(error);
  }
};
