const Order = require('../models/Order');
const Table = require('../models/Table');
const Customer = require('../models/Customer');
const MenuItem = require('../models/MenuItem');
const Restaurant = require('../models/Restaurant');
const User = require('../models/User');
const { sendNotification } = require('../utils/notificationHelper');

const LoyaltyService = require('../services/LoyaltyService');
const StaffService = require('../services/StaffService');

exports.createOrder = async (req, res) => {
  try {
    const { restaurantId, tableId, items, orderType, customerInfo, waiterNotes, source } = req.body;
    let { status, paymentStatus, paymentMethod } = req.body;

    if (!req.user || !['owner', 'manager', 'staff', 'waiter', 'kitchen', 'superadmin'].includes(req.user.role)) {
      status = 'pending';
      paymentStatus = 'unpaid';
      paymentMethod = '';
    } else if (req.user.role !== 'superadmin') {
      const u = req.user;
      const hasAccess = 
        (u.restaurantId && u.restaurantId.toString() === restaurantId.toString()) || 
        (u.accessibleBranches && u.accessibleBranches.map(id => id.toString()).includes(restaurantId.toString()));
        
      if (!hasAccess) {
        return res.status(403).json({ success: false, message: 'Cross-tenant order creation is strictly prohibited.' });
      }
    }

    const restaurant = await Restaurant.findById(restaurantId);
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });

    let customer = null;
    if (customerInfo) {
      customer = await Customer.findOne({ restaurantId, phone: customerInfo.phone });
      if (customer) {
        customer.name = customerInfo.name;
        customer.tableId = tableId;
        customer.lastVisit = new Date();
        customer.totalOrders += 1;
        if (customerInfo.dob && !customer.dob) customer.dob = customerInfo.dob;
        if (customerInfo.anniversary && !customer.anniversary) customer.anniversary = customerInfo.anniversary;
        if (customerInfo.marketingOptIn !== undefined) customer.marketingOptIn = customerInfo.marketingOptIn;
        await customer.save();
      } else {
        const crypto = require('crypto');
        customer = await Customer.create({
          name: customerInfo.name, phone: customerInfo.phone,
          restaurantId, tableId,
          dob: customerInfo.dob,
          anniversary: customerInfo.anniversary,
          marketingOptIn: customerInfo.marketingOptIn !== undefined ? customerInfo.marketingOptIn : true,
          totalOrders: 1,
          sessionToken: crypto.randomBytes(32).toString('hex')
        });
      }
    }

    let subtotal = 0;
    const orderItems = [];
    const initialItemStatus = status === 'completed' ? 'served' : 'pending';
    let estimatedPrepTime = 0;
    
    for (const item of items) {
      if (!item.quantity || item.quantity <= 0 || !Number.isInteger(Number(item.quantity)) || item.quantity > 100) {
        return res.status(400).json({ success: false, message: 'Invalid item quantity (max 100)' });
      }
      const menuItem = await MenuItem.findById(item.menuItemId);
      if (!menuItem || !menuItem.isAvailable || menuItem.restaurantId.toString() !== restaurantId.toString()) continue;
      const itemPrice = menuItem.discountPrice > 0 ? menuItem.discountPrice : menuItem.price;
      let custTotal = 0;
      if (item.customizations) custTotal = item.customizations.reduce((s, c) => s + (c.price || 0), 0);
      subtotal += (itemPrice + custTotal) * item.quantity;
      
      if (menuItem.preparationTime > estimatedPrepTime) {
        estimatedPrepTime = menuItem.preparationTime;
      }
      
      orderItems.push({
        menuItemId: menuItem._id, name: menuItem.name, price: itemPrice,
        quantity: item.quantity, customizations: item.customizations || [],
        notes: item.notes || '', isVeg: menuItem.isVeg, status: initialItemStatus
      });
      await MenuItem.findByIdAndUpdate(menuItem._id, { $inc: { salesCount: item.quantity } });
    }

    const taxAmount = subtotal * (restaurant.settings.taxRate / 100);
    const serviceCharge = subtotal * (restaurant.settings.serviceCharge / 100);
    let discount = 0;

    // Apply Coupon if provided
    if (req.body.couponCode) {
      const Coupon = require('../models/Coupon');
      const coupon = await Coupon.findOne({ restaurantId, code: req.body.couponCode.toUpperCase(), isActive: true });
      if (coupon && (!coupon.expiryDate || new Date(coupon.expiryDate) >= new Date()) && subtotal >= coupon.minOrderValue && (coupon.usageLimit === 0 || coupon.usedCount < coupon.usageLimit)) {
        discount = coupon.discountType === 'flat' ? coupon.discountValue : subtotal * (coupon.discountValue / 100);
        if (coupon.discountType === 'percentage' && coupon.maxDiscount > 0 && discount > coupon.maxDiscount) discount = coupon.maxDiscount;
        await Coupon.findByIdAndUpdate(coupon._id, { $inc: { usedCount: 1 } });
      }
    }

    // Loyalty Points Redemption
    let redeemedPoints = 0;
    if (req.body.redeemPoints && customer) {
      const custDoc = await Customer.findById(customer._id);
      if (custDoc && custDoc.loyaltyPoints >= req.body.redeemPoints) {
        redeemedPoints = req.body.redeemPoints;
        discount += redeemedPoints; // 1 point = 1 Rupee discount
        custDoc.loyaltyPoints -= redeemedPoints;
        await custDoc.save();
      }
    }

    const total = Math.max(0, subtotal + taxAmount + serviceCharge - discount);

    // Smart auto-assign to best available kitchen member
    const assignedTo = await StaffService.findBestKitchenMember(restaurantId);

    // Auto-assign waiter from table if assigned
    let createdBy = source === 'qr-menu' ? null : (req.user?._id || null);
    if (tableId) {
      const table = await Table.findById(tableId);
      if (table && table.assignedWaiter) {
        createdBy = table.assignedWaiter;
      }
    }

    const order = await Order.create({
      restaurantId, 
      customerId: customer?._id, 
      customerInfo: customerInfo || { name: customer?.name, phone: customer?.phone },
      tableId, 
      items: orderItems,
      orderType: orderType || 'dine-in', 
      source: source || 'qr-menu',
      subtotal, taxAmount, serviceCharge, discount, total,
      status: status || 'pending',
      paymentStatus: paymentStatus || 'unpaid',
      paymentMethod: paymentMethod || '',
      waiterNotes: waiterNotes || '', 
      createdBy,
      estimatedPrepTime: estimatedPrepTime || 15,
      assignedTo: assignedTo,
      assignedAt: assignedTo ? new Date() : null,
      loyaltyPointsRedeemed: redeemedPoints || 0,
      loyaltyPointsEarned: Math.floor(total * ((restaurant.settings?.loyaltyRewardPercent || 10) / 100))
    });

    if (tableId) {
      const hasCustomer = customer?._id || (customerInfo && customerInfo.name);
      const finalTableStatus = (status === 'completed' || paymentStatus === 'paid') ? 'maintenance' : (hasCustomer ? 'occupied' : 'available');
      
      const updatedTable = await Table.findByIdAndUpdate(tableId, { 
        status: finalTableStatus, 
        currentOrderId: (finalTableStatus === 'occupied') ? order._id : null,
        customerName: (finalTableStatus === 'occupied') ? customer?.name : null,
        customerPhone: (finalTableStatus === 'occupied') ? customer?.phone : null
      }, { new: true });
      if (req.io) req.io.to(`restaurant_${restaurantId}`).emit('tableUpdate', updatedTable);
    }

    restaurant.stats.totalOrders += 1;
    restaurant.stats.totalRevenue += total;
    await restaurant.save();

    // Trigger RFM if paid immediately
    if (order.paymentStatus === 'paid' && order.customerId) {
      await LoyaltyService.updateCustomerRFM(order.customerId, order, restaurant.settings?.loyaltyRewardPercent || 10);
    }

    const populated = await Order.findById(order._id).populate('customerId', 'name phone').populate({ path: 'tableId', populate: { path: 'assignedWaiter', select: 'name' } }).populate('assignedTo', 'name').populate('createdBy', 'name');

    if (req.io) {
      req.io.to(`restaurant_${restaurantId}`).emit('newOrder', populated);
      // Notify specific kitchen member
      if (assignedTo) {
        req.io.to(`kitchen_${assignedTo}`).emit('kitchenOrderAssigned', populated);
      }
      
      // Trigger new order notification
      const custName = order.customerInfo?.name || 'Walk-in';
      const custPhone = order.customerInfo?.phone ? ` (${order.customerInfo.phone})` : '';
      
      sendNotification(restaurantId, req.io, {
        message: `New Order #${order.orderNumber} by ${custName}${custPhone} received for ₹${order.total}`,
        type: 'order',
        targetRoles: ['owner', 'manager', 'kitchen', 'staff', 'waiter'],
        link: '/orders'
      });
    }
    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getOrders = async (req, res) => {
  try {
    const filter = { restaurantId: req.params.restaurantId };
    if (req.query.status) {
      filter.status = Array.isArray(req.query.status) ? { $in: req.query.status } : req.query.status;
    }
    if (req.query.type) filter.orderType = req.query.type;
    if (req.query.date) {
      const s = new Date(req.query.date); s.setHours(0,0,0,0);
      const e = new Date(req.query.date); e.setHours(23,59,59,999);
      filter.createdAt = { $gte: s, $lte: e };
    }
    const orders = await Order.find(filter).populate('customerId', 'name phone')
      .populate({ path: 'tableId', populate: { path: 'assignedWaiter', select: 'name' } }).populate('createdBy', 'name role')
      .populate('assignedTo', 'name role')
      .sort('-createdAt').limit(parseInt(req.query.limit) || 50);
    res.json({ success: true, data: orders, count: orders.length });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateOrderStatus = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    order.status = req.body.status;
    if (req.body.status === 'completed' && order.tableId) {
      const updatedTable = await Table.findByIdAndUpdate(order.tableId, { status: 'maintenance', currentOrderId: null, customerName: null, customerPhone: null }, { new: true });
      if (req.io) req.io.to(`restaurant_${order.restaurantId}`).emit('tableUpdate', updatedTable);
    } else if (req.body.status === 'cancelled' && order.tableId) {
      const updatedTable = await Table.findByIdAndUpdate(order.tableId, { status: 'available', currentOrderId: null, customerName: null, customerPhone: null }, { new: true });
      if (req.io) req.io.to(`restaurant_${order.restaurantId}`).emit('tableUpdate', updatedTable);
    }
    await order.save();
    if (req.io) req.io.to(`restaurant_${order.restaurantId}`).emit('orderUpdate', { orderId: order._id, status: order.status });

    // When an order completes or is cancelled, auto-assign any unassigned orders
    // to the now-freed kitchen staff member
    if (['completed', 'cancelled', 'served'].includes(req.body.status)) {
      await StaffService.autoAssignUnassignedOrders(order.restaurantId, req.io);
    }
    
    // Notifications
    const custName = order.customerInfo?.name || 'Walk-in';
    const custPhone = order.customerInfo?.phone ? ` (${order.customerInfo.phone})` : '';

    if (req.body.status === 'ready') {
      sendNotification(order.restaurantId, req.io, {
        message: `Order #${order.orderNumber} by ${custName}${custPhone} is ready to serve!`,
        type: 'order',
        targetRoles: ['owner', 'manager', 'waiter'],
        link: '/orders'
      });
    } else if (req.body.status === 'cancelled') {
      sendNotification(order.restaurantId, req.io, {
        message: `Order #${order.orderNumber} by ${custName}${custPhone} has been cancelled!`,
        type: 'order',
        targetRoles: ['owner', 'manager', 'kitchen'],
        link: '/orders'
      });
    }

    res.json({ success: true, data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateItemStatus = async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    const item = order.items.id(req.params.itemId);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    item.status = req.body.status;
    if (req.body.status === 'preparing') item.prepStartedAt = new Date();
    if (req.body.status === 'ready') item.readyAt = new Date();
    if (req.body.status === 'served') item.servedAt = new Date();

    const allReady = order.items.every(i => ['ready','served'].includes(i.status));
    const allServed = order.items.every(i => i.status === 'served');
    const previousStatus = order.status;
    if (allServed) order.status = 'served';
    else if (allReady) order.status = 'ready';
    else if (order.items.some(i => i.status === 'preparing')) order.status = 'preparing';

    await order.save();
    if (req.io) req.io.to(`restaurant_${order.restaurantId}`).emit('orderUpdate', { orderId: order._id, status: order.status });

    // When order transitions to served/ready, try auto-assigning unassigned orders
    // since this staff member is about to free up
    if (['ready', 'served'].includes(order.status) && previousStatus !== order.status) {
      await StaffService.autoAssignUnassignedOrders(order.restaurantId, req.io);
    }

    res.json({ success: true, data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updatePayment = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    order.paymentStatus = req.body.paymentStatus;
    order.paymentMethod = req.body.paymentMethod || order.paymentMethod;
    if (req.body.splitPayments) {
      order.splitPayments = req.body.splitPayments;
    }
    if (req.body.paymentStatus === 'paid') {
      order.status = 'completed';
      if (order.tableId) {
        const updatedTable = await Table.findByIdAndUpdate(order.tableId, { status: 'maintenance', currentOrderId: null, customerName: null, customerPhone: null }, { new: true });
        if (req.io) req.io.to(`restaurant_${order.restaurantId}`).emit('tableUpdate', updatedTable);
      }
      if (order.customerId) {
        await LoyaltyService.updateCustomerRFM(order.customerId, order);
      }

      // Inventory Auto-Deduction Engine (Recipe Management)
      const MenuItem = require('../models/MenuItem');
      const InventoryItem = require('../models/InventoryItem');
      for (const item of order.items) {
        const menuItem = await MenuItem.findById(item.menuItemId);
        if (menuItem && menuItem.recipe && menuItem.recipe.length > 0) {
          for (const recipeItem of menuItem.recipe) {
            if (recipeItem.inventoryItemId) {
              const updatedInv = await InventoryItem.findByIdAndUpdate(recipeItem.inventoryItemId, {
                $inc: { currentStock: -(recipeItem.quantityRequired * item.quantity) }
              }, { new: true });
              if (updatedInv && updatedInv.currentStock <= updatedInv.lowStockAlert) {
                sendNotification(order.restaurantId, req.io, {
                  message: `Low Stock Alert: ${updatedInv.name} is running low (${updatedInv.currentStock} ${updatedInv.unit} left)`,
                  type: 'alert',
                  targetRoles: ['owner', 'manager'],
                  link: '/inventory'
                });
              }
            }
          }
        }
      }
    }
    await order.save();
    if (req.io) {
      req.io.to(`restaurant_${order.restaurantId}`).emit('orderUpdate', { orderId: order._id, status: order.status });
    }

    // When payment completes the order, auto-assign any unassigned orders
    if (req.body.paymentStatus === 'paid') {
      await StaffService.autoAssignUnassignedOrders(order.restaurantId, req.io);
      
      // Payment notification
      const custName = order.customerInfo?.name || 'Walk-in';
      const custPhone = order.customerInfo?.phone ? ` (${order.customerInfo.phone})` : '';
      sendNotification(order.restaurantId, req.io, {
        message: `Payment of ₹${order.total} received for Order #${order.orderNumber} by ${custName}${custPhone} via ${order.paymentMethod || 'cash'}`,
        type: 'payment',
        targetRoles: ['owner', 'manager', 'staff', 'waiter'],
        link: '/orders'
      });
    }

    res.json({ success: true, data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const { maskPII } = require('../utils/piiHelper');

exports.getOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('customerId', 'name phone')
      .populate({ path: 'tableId', populate: { path: 'assignedWaiter', select: 'name' } })
      .populate('createdBy', 'name')
      .populate('assignedTo', 'name')
      .lean();
      
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    
    // Authorization Check
    if (req.user) {
      if (req.user.role !== 'superadmin') {
        const userRestId = req.user.restaurantId?.toString();
        const accessible = req.user.accessibleBranches?.map(b => b.toString()) || [];
        const orderRestId = order.restaurantId.toString();
        if (userRestId !== orderRestId && !accessible.includes(orderRestId)) {
          return res.status(403).json({ success: false, message: 'Not authorized to view orders from another restaurant' });
        }
      }
    } else {
      // Unauthenticated customer request: verify sessionToken
      const token = req.headers['x-session-token'] || req.query.sessionToken;
      let authorizedCustomer = false;
      if (order.customerId) {
        const customer = await Customer.findById(order.customerId);
        if (customer && customer.sessionToken && token && customer.matchSessionToken(token)) {
          authorizedCustomer = true;
        }
      }
      if (!authorizedCustomer) {
        return res.status(403).json({ success: false, message: 'Not authorized: Valid customer session token required to view order details' });
      }

      // Protect PII for public customer view
      if (order.customerInfo) {
        order.customerInfo.name = maskPII(order.customerInfo.name, 'name');
        order.customerInfo.phone = maskPII(order.customerInfo.phone, 'phone');
      }
      if (order.customerId) {
        order.customerId.name = maskPII(order.customerId.name, 'name');
        order.customerId.phone = maskPII(order.customerId.phone, 'phone');
      }
    }
    
    res.json({ success: true, data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.addItemsToOrder = async (req, res) => {
  try {
    const { items } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    
    if (order.status === 'completed' || order.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Cannot add items to a completed or cancelled order' });
    }

    const restaurant = await Restaurant.findById(order.restaurantId);
    
    let additionalSubtotal = 0;
    const newItems = [];
    
    for (const item of items) {
      if (!item.quantity || item.quantity <= 0 || !Number.isInteger(Number(item.quantity)) || item.quantity > 100) {
        return res.status(400).json({ success: false, message: 'Invalid item quantity (max 100)' });
      }
      const menuItem = await MenuItem.findById(item.menuItemId);
      if (!menuItem || !menuItem.isAvailable || menuItem.restaurantId.toString() !== order.restaurantId.toString()) continue;
      
      const itemPrice = menuItem.discountPrice > 0 ? menuItem.discountPrice : menuItem.price;
      additionalSubtotal += itemPrice * item.quantity;
      
      newItems.push({
        menuItemId: menuItem._id, 
        name: menuItem.name, 
        price: itemPrice,
        quantity: item.quantity, 
        notes: item.notes || '', 
        isVeg: menuItem.isVeg, 
        status: 'pending'
      });
      
      menuItem.salesCount += item.quantity;
      await menuItem.save();
    }
    
    if (newItems.length === 0) {
      return res.status(400).json({ success: false, message: 'No valid items to add' });
    }

    order.items.push(...newItems);
    order.subtotal += additionalSubtotal;
    order.taxAmount = order.subtotal * (restaurant.settings.taxRate / 100);
    order.serviceCharge = order.subtotal * (restaurant.settings.serviceCharge / 100);
    order.total = order.subtotal + order.taxAmount + order.serviceCharge - (order.discount || 0);
    
    // If order was ready/served, move it back to preparing since new items were added
    if (['ready', 'served'].includes(order.status)) {
      order.status = 'preparing';
    }

    await order.save();
    
    // Update restaurant stats
    restaurant.stats.totalRevenue += additionalSubtotal + (additionalSubtotal * (restaurant.settings.taxRate / 100)) + (additionalSubtotal * (restaurant.settings.serviceCharge / 100));
    await restaurant.save();

    if (req.io) {
      req.io.to(`restaurant_${order.restaurantId}`).emit('orderUpdate', { orderId: order._id, status: order.status });
      req.io.to(`restaurant_${order.restaurantId}`).emit('newOrder', await Order.findById(order._id).populate('customerId', 'name phone').populate('tableId', 'tableNumber')); // trigger KDS update
    }
    
    res.json({ success: true, data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get analytics for a restaurant
// @route   GET /api/orders/:restaurantId/analytics
exports.getAnalytics = async (req, res) => {
  try {
    const { restaurantId } = req.params;
    let { startDate, endDate } = req.query;
    
    if (!startDate || !endDate) {
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - 30);
      startDate = start.toISOString();
      endDate = end.toISOString();
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    
    const MAX_DAYS = 92;
    const diffTime = Math.abs(end - start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays > MAX_DAYS) {
      return res.status(400).json({ success: false, message: `Analytics range cannot exceed ${MAX_DAYS} days to maintain system performance.` });
    }

    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    
    const mongoose = require('mongoose');
    const restId = new mongoose.Types.ObjectId(restaurantId);

    // 1. Overall stats and status/type/payment breakdowns
    const overallAgg = await Order.aggregate([
      { $match: { restaurantId: restId, createdAt: { $gte: start, $lte: end } } },
      { $group: { 
          _id: null, 
          totalOrders: { $sum: 1 },
          completedOrders: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          totalRevenue: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, '$total', 0] } },
          
          pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
          preparing: { $sum: { $cond: [{ $eq: ['$status', 'preparing'] }, 1, 0] } },
          ready: { $sum: { $cond: [{ $eq: ['$status', 'ready'] }, 1, 0] } },
          served: { $sum: { $cond: [{ $eq: ['$status', 'served'] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },

          cash: { $sum: { $cond: [{ $and: [{ $eq: ['$status', 'completed'] }, { $eq: ['$paymentMethod', 'cash'] }] }, 1, 0] } },
          card: { $sum: { $cond: [{ $and: [{ $eq: ['$status', 'completed'] }, { $eq: ['$paymentMethod', 'card'] }] }, 1, 0] } },
          upi: { $sum: { $cond: [{ $and: [{ $eq: ['$status', 'completed'] }, { $eq: ['$paymentMethod', 'upi'] }] }, 1, 0] } },

          dineIn: { $sum: { $cond: [{ $eq: ['$orderType', 'dine-in'] }, 1, 0] } },
          takeaway: { $sum: { $cond: [{ $eq: ['$orderType', 'takeaway'] }, 1, 0] } },
          delivery: { $sum: { $cond: [{ $eq: ['$orderType', 'delivery'] }, 1, 0] } }
        } 
      }
    ]);

    const stats = overallAgg[0] || { 
      totalOrders: 0, completedOrders: 0, totalRevenue: 0, 
      pending: 0, preparing: 0, ready: 0, served: 0, cancelled: 0,
      cash: 0, card: 0, upi: 0, dineIn: 0, takeaway: 0, delivery: 0 
    };

    // 2. Revenue by day
    const dailyAgg = await Order.aggregate([
      { $match: { restaurantId: restId, createdAt: { $gte: start, $lte: end }, status: 'completed' } },
      { $group: { 
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "+05:30" } }, 
          revenue: { $sum: "$total" },
          count: { $sum: 1 }
        } 
      },
      { $sort: { _id: 1 } }
    ]);

    const revenueByDay = dailyAgg.map(d => ({
      date: new Date(d._id).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' }),
      revenue: d.revenue,
      count: d.count
    }));

    // 3. Top selling items
    const topItemsAgg = await Order.aggregate([
      { $match: { restaurantId: restId, createdAt: { $gte: start, $lte: end } } },
      { $unwind: "$items" },
      { $group: { 
          _id: "$items.name", 
          qty: { $sum: "$items.quantity" },
          revenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } }
        } 
      },
      { $sort: { qty: -1 } },
      { $limit: 5 },
      { $project: { name: "$_id", qty: 1, revenue: 1, _id: 0 } }
    ]);
    const topItems = topItemsAgg;

    // 4. Popular hours
    const hoursAgg = await Order.aggregate([
      { $match: { restaurantId: restId, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: { $hour: { date: "$createdAt", timezone: "+05:30" } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);
    
    const hours = {};
    for (let i = 0; i < 24; i++) hours[i] = 0;
    hoursAgg.forEach(h => { hours[h._id] = h.count; });
    const popularHours = Object.entries(hours).map(([hour, count]) => ({ hour: parseInt(hour), count }));

    const statusBreakdown = {
      pending: stats.pending, preparing: stats.preparing, ready: stats.ready, 
      served: stats.served, completed: stats.completedOrders, cancelled: stats.cancelled
    };
    
    const paymentBreakdown = { cash: stats.cash, card: stats.card, upi: stats.upi };
    const typeBreakdown = { 'dine-in': stats.dineIn, takeaway: stats.takeaway, delivery: stats.delivery };

    res.json({
      success: true,
      data: {
        summary: { totalRevenue: stats.totalRevenue, totalOrders: stats.totalOrders, completedOrders: stats.completedOrders, avgOrderValue: stats.completedOrders ? stats.totalRevenue / stats.completedOrders : 0 },
        revenueByDay,
        topItems,
        statusBreakdown,
        paymentBreakdown,
        popularHours,
        typeBreakdown
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get kitchen member's own assigned orders
// @route   GET /api/orders/:restaurantId/kitchen/my
exports.getKitchenOrders = async (req, res) => {
  try {
    const orders = await Order.find({
      restaurantId: req.params.restaurantId,
      assignedTo: req.user._id,
      status: { $nin: ['completed', 'cancelled'] }
    })
      .populate('customerId', 'name phone')
      .populate('tableId', 'tableNumber')
      .populate('assignedTo', 'name')
      .sort('-createdAt');
    res.json({ success: true, data: orders, count: orders.length });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get kitchen board — all active orders grouped by kitchen member (owner view)
// @route   GET /api/orders/:restaurantId/kitchen/board
exports.getKitchenBoard = async (req, res) => {
  try {
    const { restaurantId } = req.params;

    // Get all kitchen members
    const kitchenMembers = await User.find({ restaurantId, role: 'kitchen', isActive: true })
      .select('name email phone avatar');

    // Get all active orders with assignments
    const activeOrders = await Order.find({
      restaurantId,
      status: { $nin: ['completed', 'cancelled'] }
    })
      .populate('customerId', 'name phone')
      .populate('tableId', 'tableNumber')
      .populate('assignedTo', 'name')
      .sort('-createdAt');

    // Group orders by kitchen member
    const board = kitchenMembers.map(member => {
      const memberOrders = activeOrders.filter(
        o => o.assignedTo && o.assignedTo._id.toString() === member._id.toString()
      );
      return {
        member: { _id: member._id, name: member.name, email: member.email, phone: member.phone },
        orders: memberOrders,
        stats: {
          total: memberOrders.length,
          pending: memberOrders.filter(o => o.status === 'pending').length,
          preparing: memberOrders.filter(o => ['confirmed', 'preparing'].includes(o.status)).length,
          ready: memberOrders.filter(o => o.status === 'ready').length,
          served: memberOrders.filter(o => o.status === 'served').length,
        }
      };
    });

    // Unassigned orders
    const unassigned = activeOrders.filter(o => !o.assignedTo);

    res.json({ success: true, data: { board, unassigned, totalActive: activeOrders.length } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Reassign order to a different kitchen member
// @route   PATCH /api/orders/:id/assign
exports.reassignOrder = async (req, res) => {
  try {
    const { kitchenMemberId } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    const previousAssignee = order.assignedTo;

    // Verify the target kitchen member exists
    const kitchenMember = await User.findOne({ _id: kitchenMemberId, role: 'kitchen', isActive: true });
    if (!kitchenMember) return res.status(404).json({ success: false, message: 'Kitchen member not found' });

    order.assignedTo = kitchenMemberId;
    order.assignedAt = new Date();
    await order.save();

    const populated = await Order.findById(order._id)
      .populate('customerId', 'name phone')
      .populate('tableId', 'tableNumber')
      .populate('assignedTo', 'name');

    if (req.io) {
      // Notify new assignee
      req.io.to(`kitchen_${kitchenMemberId}`).emit('kitchenOrderAssigned', populated);
      // Notify previous assignee to remove from their view
      if (previousAssignee) {
        req.io.to(`kitchen_${previousAssignee}`).emit('kitchenOrderRemoved', { orderId: order._id });
      }
      // Notify restaurant for board update
      req.io.to(`restaurant_${order.restaurantId}`).emit('orderReassigned', populated);
    }

    res.json({ success: true, data: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Submit feedback/review for an order and its items
// @route   POST /api/orders/:id/review
// @access  Public (QR menu) or Private
exports.submitReview = async (req, res) => {
  try {
    const { rating, comment, itemRatings, sessionToken } = req.body;
    
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    
    if (order.feedback && order.feedback.rating) {
      return res.status(400).json({ success: false, message: 'Review already submitted' });
    }

    // Verify Session or Authenticated User
    if (!req.user) {
      const tokenHeader = req.headers['x-session-token'] || sessionToken;
      if (order.customerId) {
        const customer = await Customer.findById(order.customerId);
        if (customer && customer.sessionToken) {
          if (!tokenHeader || !customer.matchSessionToken(tokenHeader)) {
            return res.status(403).json({ success: false, message: 'Unauthorized review attempt: Invalid session token' });
          }
        }
      }
    }

    order.feedback = {
      rating,
      comment,
      submittedAt: new Date()
    };
    await order.save();

    // Update item ratings
    if (itemRatings && Array.isArray(itemRatings)) {
      const MenuItem = require('../models/MenuItem');
      for (const ir of itemRatings) {
        if (ir.menuItemId && ir.rating) {
          const item = await MenuItem.findById(ir.menuItemId);
          if (item) {
            const currentTotal = item.rating * item.ratingCount;
            item.ratingCount += 1;
            item.rating = (currentTotal + ir.rating) / item.ratingCount;
            await item.save();
          }
        }
      }
    }

    res.json({ success: true, message: 'Review submitted', data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
