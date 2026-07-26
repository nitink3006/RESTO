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
    const restId = new mongoose.Types.ObjectId(restaurantId);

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
      { $group: { _id: { $hour: "$createdAt" }, total: { $sum: "$total" } } }
    ]);
    const hourlyRevenue = Array(24).fill(0);
    hourlyAgg.forEach(h => { hourlyRevenue[h._id] = h.total; });

    // Last 7 days revenue using Aggregation
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0,0,0,0);
    
    const dailyAgg = await Order.aggregate([
      { $match: { restaurantId: restId, createdAt: { $gte: sevenDaysAgo, $lte: todayEnd } } },
      { $group: { 
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, 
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
    let customers = await Customer.find({ restaurantId: req.params.restaurantId })
      .populate('preferences.favoriteItems', 'name price')
      .sort('-totalSpent').limit(50);
      
    const Restaurant = require('../models/Restaurant');
    const restaurant = await Restaurant.findById(req.params.restaurantId);
    const tiers = restaurant?.settings?.loyaltyTiers || { bronzeMax: 3000, silverMax: 8000, goldMax: 15000 };

    // Dynamically calculate tier and RFM in-memory without saving to DB (DB updates handled by cron job)
    customers = customers.map((c) => {
      const custObj = c.toObject();
      let newTier = 'Platinum';
      if (custObj.totalSpent <= tiers.bronzeMax) newTier = 'Bronze';
      else if (custObj.totalSpent <= tiers.silverMax) newTier = 'Silver';
      else if (custObj.totalSpent <= tiers.goldMax) newTier = 'Gold';
      
      custObj.loyaltyTier = newTier;
      
      let newRfm = 'new';
      const daysSinceLast = custObj.lastVisit ? Math.floor((new Date() - custObj.lastVisit) / (1000 * 60 * 60 * 24)) : 0;
      if (custObj.totalOrders >= 10 && custObj.totalSpent >= 10000) newRfm = 'champion';
      else if (custObj.totalOrders >= 4) newRfm = 'loyal';
      else if (daysSinceLast > 30 && custObj.totalOrders > 2) newRfm = 'at_risk';
      else if (daysSinceLast > 60) newRfm = 'lost';
      
      custObj.rfmSegment = newRfm;
      return custObj;
    });
    
    const segments = { champion: 0, loyal: 0, potential: 0, new: 0, at_risk: 0, lost: 0 };
    customers.forEach(c => { if (segments[c.rfmSegment] !== undefined) segments[c.rfmSegment]++; });

    res.json({ success: true, data: { customers, segments, total: customers.length } });
  } catch (error) {
    next(error);
  }
};
