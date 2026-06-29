const Order = require('../models/Order');
const Customer = require('../models/Customer');
const MenuItem = require('../models/MenuItem');
const Expense = require('../models/Expense');

exports.getDashboardStats = async (req, res) => {
  try {
    const restaurantId = req.params.restaurantId;
    const today = new Date(); today.setHours(0,0,0,0);
    const todayEnd = new Date(); todayEnd.setHours(23,59,59,999);

    const [todayOrders, allOrders, customers, topItems, todayExpenses] = await Promise.all([
      Order.find({ restaurantId, createdAt: { $gte: today, $lte: todayEnd } }),
      Order.find({ restaurantId }).sort('-createdAt').limit(100),
      Customer.countDocuments({ restaurantId }),
      MenuItem.find({ restaurantId, isActive: true }).sort('-salesCount').limit(10),
      Expense.find({ restaurantId, date: { $gte: today, $lte: todayEnd } })
    ]);

    const todayRevenue = todayOrders.reduce((s, o) => s + o.total, 0);
    const todayCount = todayOrders.length;
    const avgOrderValue = todayCount > 0 ? todayRevenue / todayCount : 0;
    const totalExpenses = todayExpenses.reduce((s, e) => s + e.amount, 0);

    // Revenue by hour for today
    const hourlyRevenue = Array(24).fill(0);
    todayOrders.forEach(o => { hourlyRevenue[new Date(o.createdAt).getHours()] += o.total; });

    // Last 7 days revenue
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i); d.setHours(0,0,0,0);
      const dEnd = new Date(d); dEnd.setHours(23,59,59,999);
      const dayOrders = allOrders.filter(o => o.createdAt >= d && o.createdAt <= dEnd);
      last7Days.push({
        date: d.toISOString().slice(0,10),
        revenue: dayOrders.reduce((s, o) => s + o.total, 0),
        orders: dayOrders.length
      });
    }

    // Order type distribution
    const orderTypes = { 'dine-in': 0, takeaway: 0, delivery: 0 };
    todayOrders.forEach(o => { if (orderTypes[o.orderType] !== undefined) orderTypes[o.orderType]++; });

    // Payment status
    const pendingPayments = todayOrders.filter(o => o.paymentStatus === 'unpaid').length;
    const completedPayments = todayOrders.filter(o => o.paymentStatus === 'paid').length;

    res.json({
      success: true,
      data: {
        today: { revenue: todayRevenue, expenses: totalExpenses, netProfit: todayRevenue - totalExpenses, orders: todayCount, avgOrderValue, customers },
        hourlyRevenue, last7Days, orderTypes, topItems,
        payments: { pending: pendingPayments, completed: completedPayments },
        activeOrders: todayOrders.filter(o => !['completed','cancelled'].includes(o.status)).length
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCustomerAnalytics = async (req, res) => {
  try {
    let customers = await Customer.find({ restaurantId: req.params.restaurantId })
      .populate('preferences.favoriteItems', 'name price')
      .sort('-totalSpent').limit(50);
      
    const Restaurant = require('../models/Restaurant');
    const restaurant = await Restaurant.findById(req.params.restaurantId);
    const tiers = restaurant?.settings?.loyaltyTiers || { bronzeMax: 3000, silverMax: 8000, goldMax: 15000 };

    // Dynamically recalculate tier and RFM before returning to frontend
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
    
    const segments = { champion: 0, loyal: 0, potential: 0, new: 0, at_risk: 0, lost: 0 };
    customers.forEach(c => { if (segments[c.rfmSegment] !== undefined) segments[c.rfmSegment]++; });

    res.json({ success: true, data: { customers, segments, total: customers.length } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
