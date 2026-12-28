const mongoose = require('mongoose');
const Order = require('../models/Order');
const Table = require('../models/Table');
const Customer = require('../models/Customer');
const MenuItem = require('../models/MenuItem');
const Restaurant = require('../models/Restaurant');
const User = require('../models/User');
const { sendNotification } = require('../utils/notificationHelper');

const LoyaltyService = require('../services/LoyaltyService');
const StaffService = require('../services/StaffService');
const crypto = require('crypto');
const Razorpay = require('razorpay');

const razorpayMode = process.env.RAZORPAY_MODE || 'test';
const isRazorpayConfigured = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

const razorpay = isRazorpayConfigured
  ? new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET })
  : null;

const canAccessCustomerOrder = async (req, order) => {
  if (req.user) {
    if (req.user.role === 'superadmin') return true;
    const accessible = req.user.accessibleBranches?.map(id => id.toString()) || [];
    return req.user.restaurantId?.toString() === order.restaurantId.toString() || accessible.includes(order.restaurantId.toString());
  }

  const token = req.headers['x-session-token'];
  if (!token || !order.customerId) return false;
  const customer = await Customer.findById(order.customerId);
  return Boolean(customer?.matchSessionToken(token));
};

exports.createOnlinePayment = async (req, res, next) => {
  try {
    if (!razorpay) return res.status(503).json({ success: false, message: 'Online payments are not configured' });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    if (!(await canAccessCustomerOrder(req, order))) return res.status(403).json({ success: false, message: 'Not authorized to pay this order' });
    if (order.paymentStatus === 'paid') return res.status(400).json({ success: false, message: 'Order is already paid' });

    const paymentOrder = await razorpay.orders.create({
      amount: Math.round(order.total * 100),
      currency: 'INR',
      receipt: `resto_${order._id}`,
      notes: { restoOrderId: order._id.toString() }
    });
    order.paymentMethod = 'online';
    order.paymentProviderOrderId = paymentOrder.id;
    await order.save();
    res.json({ success: true, data: { orderId: paymentOrder.id, amount: paymentOrder.amount, currency: paymentOrder.currency, keyId: process.env.RAZORPAY_KEY_ID, mode: razorpayMode } });
  } catch (error) {
    next(error);
  }
};

exports.verifyOnlinePayment = async (req, res, next) => {
  try {
    const { razorpay_order_id: providerOrderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
    if (!razorpay || !providerOrderId || !paymentId || !signature) return res.status(400).json({ success: false, message: 'Incomplete payment verification data' });
    const order = await Order.findById(req.params.id);
    if (!order || order.paymentProviderOrderId !== providerOrderId) return res.status(400).json({ success: false, message: 'Payment order mismatch' });
    if (!(await canAccessCustomerOrder(req, order))) return res.status(403).json({ success: false, message: 'Not authorized to verify this payment' });

    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${providerOrderId}|${paymentId}`).digest('hex');
    const valid = expected.length === signature.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
    if (!valid) return res.status(400).json({ success: false, message: 'Invalid payment signature' });

    order.paymentProviderPaymentId = paymentId;
    await order.save();
    req.verifiedOnlinePayment = true;
    req.body = { paymentStatus: 'paid', paymentMethod: 'online' };
    return exports.updatePayment(req, res, next);
  } catch (error) {
    next(error);
  }
};

// @desc    Guest requests payment method (Cash / UPI / Card at table) without marking order paid
// @route   POST /api/orders/:id/payment/request
exports.requestPaymentMethod = async (req, res, next) => {
  try {
    const { paymentMethod } = req.body;
    if (!['cash', 'upi', 'card'].includes(paymentMethod)) {
      return res.status(400).json({ success: false, message: 'Invalid payment method request' });
    }
    const order = await Order.findById(req.params.id).populate('tableId', 'tableNumber');
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    if (!(await canAccessCustomerOrder(req, order))) {
      return res.status(403).json({ success: false, message: 'Not authorized to update this order' });
    }
    if (order.paymentStatus === 'paid') {
      return res.status(400).json({ success: false, message: 'Order is already paid' });
    }

    order.paymentMethod = paymentMethod;
    await order.save();

    const tableLabel = order.tableId?.tableNumber ? `Table ${order.tableId.tableNumber}` : 'Guest';
    sendNotification(order.restaurantId, req.io, {
      message: `${tableLabel} requested ${paymentMethod.toUpperCase()} payment for Order #${order.orderNumber} (₹${Number(order.total || 0).toFixed(2)})`,
      type: 'payment',
      targetRoles: ['owner', 'manager', 'staff', 'waiter'],
      link: `/orders?id=${order._id}`
    });

    if (req.io) {
      req.io.to(`restaurant_${order.restaurantId}`).emit('orderUpdate', {
        orderId: order._id,
        orderNumber: order.orderNumber,
        status: order.status,
        paymentMethod: order.paymentMethod
      });
    }

    res.json({ success: true, data: order });
  } catch (error) {
    next(error);
  }
};

const deductOrderInventory = async (order, session, sessionOpts, io) => {
  const MenuItem = require('../models/MenuItem');
  const InventoryItem = require('../models/InventoryItem');
  for (const item of order.items || []) {
    const menuItem = await MenuItem.findById(item.menuItemId).session(session);
    if (menuItem && menuItem.recipe && menuItem.recipe.length > 0) {
      for (const recipeItem of menuItem.recipe) {
        if (!recipeItem.inventoryItemId) continue;
        const reqQty = recipeItem.quantityRequired * item.quantity;
        let updatedInv = await InventoryItem.findOneAndUpdate(
          { _id: recipeItem.inventoryItemId, currentStock: { $gte: reqQty } },
          { $inc: { currentStock: -reqQty } },
          { new: true, ...sessionOpts }
        );

        if (!updatedInv) {
          const prevInv = await InventoryItem.findById(recipeItem.inventoryItemId).session(session);
          const availableQty = prevInv ? prevInv.currentStock : 0;
          const deficitQty = reqQty - availableQty;

          updatedInv = await InventoryItem.findByIdAndUpdate(
            recipeItem.inventoryItemId,
            { $set: { currentStock: 0 } },
            { new: true, ...sessionOpts }
          );

          sendNotification(order.restaurantId, io, {
            message: `Stock Deficit Warning: ${prevInv?.name || 'Inventory item'} stock depleted (short by ${deficitQty} ${prevInv?.unit || ''}) during Order ${order.orderNumber || order._id}`,
            type: 'alert',
            targetRoles: ['owner', 'manager'],
            link: '/inventory'
          });
        }

        if (updatedInv && updatedInv.currentStock <= updatedInv.lowStockAlert) {
          sendNotification(order.restaurantId, io, {
            message: `Low Stock Alert: ${updatedInv.name} is running low (${updatedInv.currentStock} ${updatedInv.unit} left)`,
            type: 'alert',
            targetRoles: ['owner', 'manager'],
            link: '/inventory'
          });
        }
      }
    }
  }
};

exports.createOrder = async (req, res, next) => {
  let session = null;
  try {
    try {
      session = await mongoose.startSession();
      session.startTransaction();
    } catch (e) {
      session = null;
    }
    const sessionOpts = session ? { session } : {};

    const { restaurantId, tableId, items, orderType, customerInfo, waiterNotes, source } = req.body;
    let { status } = req.body;
    let paymentStatus = 'unpaid';
    let paymentMethod = '';
    let splitPayments = [];

    const isStaffUser = Boolean(req.user && ['owner', 'manager', 'staff', 'waiter', 'kitchen', 'superadmin'].includes(req.user.role));
    if (isStaffUser && req.body.paymentStatus) {
      if (['unpaid', 'partial', 'paid'].includes(req.body.paymentStatus)) {
        paymentStatus = req.body.paymentStatus;
      }
    }
    if (isStaffUser && req.body.paymentMethod) {
      if (['cash', 'upi', 'card', 'wallet', 'split', ''].includes(req.body.paymentMethod)) {
        paymentMethod = req.body.paymentMethod;
      } else if (req.body.paymentMethod === 'online' && paymentStatus !== 'paid') {
        paymentMethod = 'online';
      }
    }
    if (isStaffUser && paymentMethod === 'split' && Array.isArray(req.body.splitPayments)) {
      splitPayments = req.body.splitPayments.map(sp => ({
        customerName: sp.customerName || '',
        method: sp.method,
        amount: Number(sp.amount || 0),
        isPaid: paymentStatus === 'paid' ? true : Boolean(sp.isPaid)
      }));
    }

    if (!req.user || !['owner', 'manager', 'staff', 'waiter', 'kitchen', 'superadmin'].includes(req.user.role)) {
      status = 'pending';
    } else if (req.user.role !== 'superadmin') {
      const u = req.user;
      const hasAccess = 
        (u.restaurantId && u.restaurantId.toString() === restaurantId.toString()) || 
        (u.accessibleBranches && u.accessibleBranches.map(id => id.toString()).includes(restaurantId.toString()));
        
      if (!hasAccess) {
        if (session) await session.abortTransaction();
        return res.status(403).json({ success: false, message: 'Cross-tenant order creation is strictly prohibited.' });
      }
    }

    const restaurant = await Restaurant.findById(restaurantId).session(session);
    if (!restaurant) {
      if (session) await session.abortTransaction();
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    let customer = null;
    let issuedSessionToken = null;
    if (customerInfo?.phone) {
      customer = await Customer.findOne({ restaurantId, phone: customerInfo.phone }).session(session);
      if (customer) {
        customer.name = customerInfo.name || customer.name;
        customer.tableId = tableId;
        customer.lastVisit = new Date();
        customer.totalOrders += 1;
        if (customerInfo.dob && !customer.dob) customer.dob = customerInfo.dob;
        if (customerInfo.anniversary && !customer.anniversary) customer.anniversary = customerInfo.anniversary;
        if (customerInfo.marketingOptIn !== undefined) customer.marketingOptIn = customerInfo.marketingOptIn;
        customer.sessionTokenExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        await customer.save(sessionOpts);
      } else {
        const crypto = require('crypto');
        const rawToken = crypto.randomBytes(32).toString('hex');
        const [newCust] = await Customer.create([{
          name: customerInfo.name || 'Guest', phone: customerInfo.phone,
          restaurantId, tableId,
          dob: customerInfo.dob,
          anniversary: customerInfo.anniversary,
          marketingOptIn: customerInfo.marketingOptIn !== undefined ? customerInfo.marketingOptIn : true,
          totalOrders: 1,
          sessionToken: rawToken,
          sessionTokenExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
        }], sessionOpts);
        customer = newCust;
        issuedSessionToken = rawToken;
      }
    }

    let subtotal = 0;
    const orderItems = [];
    const initialItemStatus = status === 'completed' ? 'served' : 'pending';
    let estimatedPrepTime = 0;
    
    for (const item of items) {
      if (!item.quantity || item.quantity <= 0 || !Number.isInteger(Number(item.quantity)) || item.quantity > 100) {
        if (session) await session.abortTransaction();
        return res.status(400).json({ success: false, message: 'Invalid item quantity (max 100)' });
      }
      const menuItem = await MenuItem.findById(item.menuItemId).session(session);
      if (!menuItem || !menuItem.isAvailable || menuItem.restaurantId.toString() !== restaurantId.toString()) continue;
      const itemPrice = menuItem.discountPrice > 0 ? menuItem.discountPrice : menuItem.price;
      let custTotal = 0;
      const safeCustomizations = [];

      if (Array.isArray(item.customizations)) {
        for (const c of item.customizations) {
          const cPrice = Math.max(0, Number(c.price) || 0);
          custTotal += cPrice;
          safeCustomizations.push({
            name: String(c.name || '').substring(0, 100),
            price: cPrice
          });
        }
      }

      subtotal += (itemPrice + custTotal) * item.quantity;
      
      if (menuItem.preparationTime > estimatedPrepTime) {
        estimatedPrepTime = menuItem.preparationTime;
      }
      
      orderItems.push({
        menuItemId: menuItem._id, name: menuItem.name, price: itemPrice + custTotal,
        quantity: item.quantity, customizations: safeCustomizations,
        notes: item.notes ? String(item.notes).substring(0, 200) : '', isVeg: menuItem.isVeg, status: initialItemStatus
      });
      await MenuItem.findByIdAndUpdate(menuItem._id, { $inc: { salesCount: item.quantity } }, sessionOpts);
    }

    const taxAmount = subtotal * ((restaurant.settings?.taxRate || 0) / 100);
    const serviceCharge = subtotal * ((restaurant.settings?.serviceCharge || 0) / 100);
    let discount = 0;

    // Apply Coupon if provided
    if (req.body.couponCode) {
      const Coupon = require('../models/Coupon');
      const coupon = await Coupon.findOne({ restaurantId, code: req.body.couponCode.toUpperCase(), isActive: true }).session(session);
      if (coupon && (!coupon.expiryDate || new Date(coupon.expiryDate) >= new Date()) && subtotal >= coupon.minOrderValue && (coupon.usageLimit === 0 || coupon.usedCount < coupon.usageLimit)) {
        discount = coupon.discountType === 'flat' ? coupon.discountValue : subtotal * (coupon.discountValue / 100);
        if (coupon.discountType === 'percentage' && coupon.maxDiscount > 0 && discount > coupon.maxDiscount) discount = coupon.maxDiscount;
        await Coupon.findByIdAndUpdate(coupon._id, { $inc: { usedCount: 1 } }, sessionOpts);
      }
    }

    // Loyalty Points Redemption
    let redeemedPoints = 0;
    if (req.body.redeemPoints && customer) {
      const custDoc = await Customer.findById(customer._id).session(session);
      if (custDoc && custDoc.loyaltyPoints >= req.body.redeemPoints) {
        redeemedPoints = req.body.redeemPoints;
        discount += redeemedPoints; // 1 point = 1 Rupee discount
        custDoc.loyaltyPoints -= redeemedPoints;
        await custDoc.save(sessionOpts);
      }
    }

    const total = Math.max(0, subtotal + taxAmount + serviceCharge - discount);

    if (paymentMethod === 'split') {
      if (splitPayments.length === 0) {
        if (session) await session.abortTransaction();
        return res.status(400).json({ success: false, message: 'Please provide split payment rows.' });
      }
      const splitSum = splitPayments.reduce((s, sp) => s + Number(sp.amount || 0), 0);
      if (Math.abs(splitSum - total) > 0.5) {
        if (session) await session.abortTransaction();
        return res.status(400).json({ success: false, message: `Split total (₹${splitSum.toFixed(2)}) must match order total (₹${total.toFixed(2)}).` });
      }
    }

    // Smart auto-assign to best available kitchen member
    const assignedTo = await StaffService.findBestKitchenMember(restaurantId);

    // Auto-assign waiter from table if assigned
    let createdBy = source === 'qr-menu' ? null : (req.user?._id || null);
    if (tableId) {
      const table = await Table.findById(tableId).session(session);
      if (table && table.assignedWaiter) {
        createdBy = table.assignedWaiter;
      }
    }

    const [order] = await Order.create([{
      restaurantId, 
      customerId: customer?._id, 
      customerInfo: customerInfo || { name: customer?.name, phone: customer?.phone },
      tableId, 
      items: orderItems,
      orderType: orderType || 'dine-in', 
      source: source || 'qr-menu',
      subtotal, taxAmount, serviceCharge, discount, total,
      status: status || 'pending',
      paymentStatus,
      paymentMethod,
      splitPayments,
      waiterNotes: waiterNotes || '', 
      createdBy,
      estimatedPrepTime: estimatedPrepTime || 15,
      assignedTo: assignedTo,
      assignedAt: assignedTo ? new Date() : null,
      loyaltyPointsRedeemed: redeemedPoints || 0,
      loyaltyPointsEarned: Math.floor(total * ((restaurant.settings?.loyaltyRewardPercent || 10) / 100))
    }], sessionOpts);

    if (tableId) {
      const hasCustomer = customer?._id || (customerInfo && customerInfo.name);
      const finalTableStatus = (status === 'completed' || paymentStatus === 'paid') ? 'maintenance' : (hasCustomer ? 'occupied' : 'available');
      
      const updatedTable = await Table.findByIdAndUpdate(tableId, { 
        status: finalTableStatus, 
        currentOrderId: (finalTableStatus === 'occupied') ? order._id : null,
        customerName: (finalTableStatus === 'occupied') ? customer?.name : null,
        customerPhone: (finalTableStatus === 'occupied') ? customer?.phone : null
      }, { new: true, ...sessionOpts });
      if (req.io) req.io.to(`restaurant_${restaurantId}`).emit('tableUpdate', updatedTable);
    }

    restaurant.stats.totalOrders += 1;
    if (paymentStatus === 'paid') {
      restaurant.stats.totalRevenue += total;
      await deductOrderInventory(order, session, sessionOpts, req.io);
    }
    await restaurant.save(sessionOpts);

    if (session) {
      await session.commitTransaction();
    }

    // Trigger RFM & payment notification if paid immediately (POS Direct Billing)
    if (order.paymentStatus === 'paid') {
      if (order.customerId) {
        await LoyaltyService.updateCustomerRFM(order.customerId, order, restaurant.settings?.loyaltyRewardPercent || 10);
      }
      const custName = order.customerInfo?.name || 'Walk-in';
      sendNotification(order.restaurantId, req.io, {
        message: `Payment of ₹${Math.round(order.total || 0)} received for Order #${order.orderNumber} by ${custName} via ${order.paymentMethod || 'cash'}`,
        type: 'payment',
        targetRoles: ['owner', 'manager'],
        link: `/orders?id=${order._id}`
      });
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
    res.status(201).json({
      success: true,
      data: populated,
      ...(issuedSessionToken ? { sessionToken: issuedSessionToken } : {})
    });
  } catch (error) {
    if (session) {
      await session.abortTransaction();
    }
    next(error);
  } finally {
    if (session) {
      session.endSession();
    }
  }
};

exports.getOrders = async (req, res, next) => {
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
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(Math.max(1, parseInt(req.query.limit, 10) || 50), 100);
    const skip = (page - 1) * limit;

    const total = await Order.countDocuments(filter);
    const orders = await Order.find(filter)
      .populate('customerId', 'name phone')
      .populate({ path: 'tableId', populate: { path: 'assignedWaiter', select: 'name' } })
      .populate('createdBy', 'name role')
      .populate('assignedTo', 'name role')
      .sort('-createdAt')
      .skip(skip)
      .limit(limit);

    res.json({
      success: true,
      data: orders,
      count: orders.length,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    next(error);
  }
};

exports.updateOrderStatus = async (req, res, next) => {
  let session = null;
  try {
    try {
      session = await mongoose.startSession();
      session.startTransaction();
    } catch (e) {
      session = null;
    }
    const sessionOpts = session ? { session } : {};

    const order = await Order.findById(req.params.id).session(session);
    if (!order) {
      if (session) await session.abortTransaction();
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    order.status = req.body.status;
    let updatedTable = null;

    if (req.body.status === 'completed' && order.tableId) {
      updatedTable = await Table.findByIdAndUpdate(
        order.tableId,
        { status: 'maintenance', currentOrderId: null, customerName: null, customerPhone: null },
        { new: true, ...sessionOpts }
      );
    } else if (req.body.status === 'cancelled' && order.tableId) {
      updatedTable = await Table.findByIdAndUpdate(
        order.tableId,
        { status: 'available', currentOrderId: null, customerName: null, customerPhone: null },
        { new: true, ...sessionOpts }
      );
    }

    await order.save(sessionOpts);

    if (session) {
      await session.commitTransaction();
    }

    if (updatedTable && req.io) {
      req.io.to(`restaurant_${order.restaurantId}`).emit('tableUpdate', updatedTable);
    }
    if (req.io) {
      req.io.to(`restaurant_${order.restaurantId}`).emit('orderUpdate', {
        orderId: order._id,
        orderNumber: order.orderNumber,
        status: order.status,
        customerInfo: order.customerInfo
      });
    }

    // When an order completes or is cancelled, auto-assign any unassigned orders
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
    if (session) await session.abortTransaction();
    next(error);
  } finally {
    if (session) session.endSession();
  }
};

exports.updateItemStatus = async (req, res, next) => {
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
    if (['ready', 'served'].includes(order.status) && previousStatus !== order.status) {
      await StaffService.autoAssignUnassignedOrders(order.restaurantId, req.io);
    }

    res.json({ success: true, data: order });
  } catch (error) {
    next(error);
  }
};

exports.updatePayment = async (req, res, next) => {
  let session = null;
  try {
    if (req.body.paymentStatus === 'paid' && req.body.paymentMethod === 'online' && !req.verifiedOnlinePayment) {
      return res.status(400).json({
        success: false,
        message: 'Online payments require verified payment-provider webhook integration.'
      });
    }
    try {
      session = await mongoose.startSession();
      session.startTransaction();
    } catch (e) {
      session = null;
    }
    const sessionOpts = session ? { session } : {};

    const order = await Order.findById(req.params.id).session(session);
    if (!order) {
      if (session) await session.abortTransaction();
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    
    const previousPaymentStatus = order.paymentStatus;
    if (req.body.paymentStatus !== undefined) {
      if (!['unpaid', 'partial', 'paid', 'refunded'].includes(req.body.paymentStatus)) {
        if (session) await session.abortTransaction();
        return res.status(400).json({ success: false, message: 'Invalid payment status' });
      }
      order.paymentStatus = req.body.paymentStatus;
    }
    if (req.body.paymentMethod !== undefined) {
      if (!['cash', 'upi', 'card', 'wallet', 'online', 'split', ''].includes(req.body.paymentMethod)) {
        if (session) await session.abortTransaction();
        return res.status(400).json({ success: false, message: 'Invalid payment method' });
      }
      order.paymentMethod = req.body.paymentMethod;
    }
    if (req.body.splitPayments) {
      const normalizedSplits = req.body.splitPayments.map(sp => ({
        customerName: sp.customerName || '',
        method: sp.method,
        amount: Number(sp.amount || 0),
        isPaid: order.paymentStatus === 'paid' ? true : Boolean(sp.isPaid)
      }));
      if (order.paymentMethod === 'split') {
        const splitSum = normalizedSplits.reduce((s, sp) => s + sp.amount, 0);
        if (Math.abs(splitSum - Number(order.total || 0)) > 0.5) {
          if (session) await session.abortTransaction();
          return res.status(400).json({ success: false, message: 'Split payment total must match order total.' });
        }
      }
      order.splitPayments = normalizedSplits;
    }
    
    let updatedTable = null;

    // Process completion and inventory deduction ONLY when transitioning to 'paid' for the first time
    if (order.paymentStatus === 'paid' && previousPaymentStatus !== 'paid') {
      order.status = 'completed';
      if (order.tableId) {
        updatedTable = await Table.findByIdAndUpdate(
          order.tableId,
          { status: 'maintenance', currentOrderId: null, customerName: null, customerPhone: null },
          { new: true, ...sessionOpts }
        );
      }
      if (order.customerId) {
        await LoyaltyService.updateCustomerRFM(order.customerId, order);
      }

      // Atomic Inventory Auto-Deduction Engine (Recipe Management)
      await deductOrderInventory(order, session, sessionOpts, req.io);
    }
    await order.save(sessionOpts);

    if (session) {
      await session.commitTransaction();
    }

    if (updatedTable && req.io) {
      req.io.to(`restaurant_${order.restaurantId}`).emit('tableUpdate', updatedTable);
    }
    if (req.io) {
      req.io.to(`restaurant_${order.restaurantId}`).emit('orderUpdate', {
        orderId: order._id,
        orderNumber: order.orderNumber,
        status: order.status,
        customerInfo: order.customerInfo
      });
    }

    // When payment completes the order, auto-assign any unassigned orders
    if (order.paymentStatus === 'paid' && previousPaymentStatus !== 'paid') {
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
    if (session) await session.abortTransaction();
    next(error);
  } finally {
    if (session) session.endSession();
  }
};

const { maskPII } = require('../utils/piiHelper');

exports.getOrder = async (req, res, next) => {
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
      // Unauthenticated customer request: STRICT sessionToken verification required
      const token = req.headers['x-session-token'] || req.query.sessionToken || req.query.token;
      let authorizedCustomer = false;

      if (token) {
        const isNotExpired = (cust) => cust && cust.sessionTokenExpiresAt && new Date(cust.sessionTokenExpiresAt) > new Date();

        if (order.customerId) {
          const customer = await Customer.findById(order.customerId);
          if (customer && customer.sessionToken && customer.matchSessionToken(token) && isNotExpired(customer)) {
            authorizedCustomer = true;
          }
        }

        if (!authorizedCustomer && order.customerInfo?.phone) {
          const customer = await Customer.findOne({ restaurantId: order.restaurantId, phone: order.customerInfo.phone });
          if (customer && customer.sessionToken && customer.matchSessionToken(token) && isNotExpired(customer)) {
            authorizedCustomer = true;
          }
        }

        if (!authorizedCustomer && order.tableId) {
          // Verify tableId session token ONLY if table has this active order and customer matches order details
          const table = await Table.findById(order.tableId);
          if (table && table.currentOrderId && table.currentOrderId.toString() === order._id.toString()) {
            const customer = await Customer.findOne({ restaurantId: order.restaurantId, tableId: order.tableId });
            if (customer && customer.sessionToken && customer.matchSessionToken(token) && isNotExpired(customer)) {
              if (!order.customerInfo?.phone || customer.phone === order.customerInfo.phone) {
                authorizedCustomer = true;
              }
            }
          }
        }
      }

      if (!authorizedCustomer) {
        return res.status(403).json({ success: false, message: 'Not authorized: Valid active customer session token required to view order details' });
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
    next(error);
  }
};

exports.addItemsToOrder = async (req, res, next) => {
  let session = null;
  try {
    session = await mongoose.startSession();
    session.startTransaction();
    const sessionOpts = { session };

    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      if (session) await session.abortTransaction();
      return res.status(400).json({ success: false, message: 'Items array is required' });
    }

    const order = await Order.findById(req.params.id).session(session);
    if (!order) {
      if (session) await session.abortTransaction();
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    
    if (order.status === 'completed' || order.status === 'cancelled') {
      if (session) await session.abortTransaction();
      return res.status(400).json({ success: false, message: 'Cannot add items to a completed or cancelled order' });
    }

    const restaurant = await Restaurant.findById(order.restaurantId).session(session);
    if (!restaurant) {
      if (session) await session.abortTransaction();
      return res.status(404).json({ success: false, message: 'Associated restaurant not found' });
    }
    
    let additionalSubtotal = 0;
    const newItems = [];
    
    for (const item of items) {
      if (!item.quantity || item.quantity <= 0 || !Number.isInteger(Number(item.quantity)) || item.quantity > 100) {
        if (session) await session.abortTransaction();
        return res.status(400).json({ success: false, message: 'Invalid item quantity (must be between 1 and 100)' });
      }

      const menuItem = await MenuItem.findById(item.menuItemId).session(session);
      if (!menuItem || !menuItem.isAvailable || menuItem.restaurantId.toString() !== order.restaurantId.toString()) {
        continue;
      }
      
      let itemPrice = menuItem.discountPrice > 0 ? menuItem.discountPrice : menuItem.price;
      let customizationTotal = 0;
      const safeCustomizations = [];

      if (Array.isArray(item.customizations)) {
        for (const c of item.customizations) {
          const cPrice = Math.max(0, Number(c.price) || 0);
          customizationTotal += cPrice;
          safeCustomizations.push({
            name: String(c.name || '').substring(0, 100),
            price: cPrice
          });
        }
      }

      const unitTotal = itemPrice + customizationTotal;
      additionalSubtotal += unitTotal * item.quantity;
      
      newItems.push({
        menuItemId: menuItem._id, 
        name: menuItem.name, 
        price: unitTotal,
        quantity: item.quantity, 
        notes: item.notes ? String(item.notes).substring(0, 200) : '', 
        isVeg: menuItem.isVeg, 
        customizations: safeCustomizations,
        status: 'pending'
      });
      
      menuItem.salesCount += item.quantity;
      await menuItem.save(sessionOpts);
    }
    
    if (newItems.length === 0) {
      if (session) await session.abortTransaction();
      return res.status(400).json({ success: false, message: 'No valid available items to add' });
    }

    order.items.push(...newItems);
    order.subtotal += additionalSubtotal;

    const taxRate = restaurant.settings?.taxRate || 0;
    const serviceRate = restaurant.settings?.serviceCharge || 0;

    order.taxAmount = order.subtotal * (taxRate / 100);
    order.serviceCharge = order.subtotal * (serviceRate / 100);
    order.total = order.subtotal + order.taxAmount + order.serviceCharge - (order.discount || 0);

    // Adding items after payment requires the additional balance to be settled.
    if (order.paymentStatus === 'paid') {
      order.paymentStatus = 'partial';
    }
    
    // If order was ready/served, move it back to preparing since new items were added
    if (['ready', 'served'].includes(order.status)) {
      order.status = 'preparing';
    }

    await order.save(sessionOpts);
    
    // Update restaurant revenue stats atomically
    const taxAdd = additionalSubtotal * (taxRate / 100);
    const serviceAdd = additionalSubtotal * (serviceRate / 100);
    if (order.paymentStatus === 'paid') {
      restaurant.stats.totalRevenue += (additionalSubtotal + taxAdd + serviceAdd);
    }
    await restaurant.save(sessionOpts);

    await session.commitTransaction();

    if (req.io) {
      req.io.to(`restaurant_${order.restaurantId}`).emit('orderUpdate', {
        orderId: order._id,
        orderNumber: order.orderNumber,
        status: order.status,
        customerInfo: order.customerInfo,
        itemsAdded: true
      });
    }
    
    res.json({ success: true, data: order });
  } catch (error) {
    if (session) {
      await session.abortTransaction();
    }
    next(error);
  } finally {
    if (session) {
      session.endSession();
    }
  }
};

// @desc    Get analytics for a restaurant
// @route   GET /api/orders/:restaurantId/analytics
exports.getAnalytics = async (req, res, next) => {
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
    
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid startDate or endDate provided.' });
    }

    if (start > end) {
      return res.status(400).json({ success: false, message: 'startDate cannot be after endDate.' });
    }
    
    const MAX_DAYS = 90;
    const diffTime = Math.abs(end - start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays > MAX_DAYS) {
      return res.status(400).json({ success: false, message: `Analytics range cannot exceed ${MAX_DAYS} days to maintain system performance.` });
    }

    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    
    const mongoose = require('mongoose');
    const Restaurant = require('../models/Restaurant');
    const restId = new mongoose.Types.ObjectId(restaurantId);

    const restaurant = await Restaurant.findById(restaurantId).select('settings.timezone').lean();
    const tz = restaurant?.settings?.timezone || 'Asia/Kolkata';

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
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: tz } },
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
      { $group: { _id: { $hour: { date: "$createdAt", timezone: tz } }, count: { $sum: 1 } } },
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
    next(error);
  }
};

// @desc    Get kitchen member's own assigned orders
// @route   GET /api/orders/:restaurantId/kitchen/my
exports.getKitchenOrders = async (req, res, next) => {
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
    next(error);
  }
};

// @desc    Get kitchen board — all active orders grouped by kitchen member (owner view)
// @route   GET /api/orders/:restaurantId/kitchen/board
exports.getKitchenBoard = async (req, res, next) => {
  try {
    const { restaurantId } = req.params;

    const [kitchenMembers, activeOrders] = await Promise.all([
      User.find({ restaurantId, role: 'kitchen', isActive: true })
        .select('name email phone avatar')
        .lean(),
      Order.find({
        restaurantId,
        status: { $nin: ['completed', 'cancelled'] }
      })
        .populate('customerId', 'name phone')
        .populate('tableId', 'tableNumber')
        .populate('assignedTo', 'name')
        .sort('-createdAt')
        .lean()
    ]);

    // Fast indexed Map lookup for O(N) single-pass assignment and stats calculation
    const memberOrdersMap = new Map();
    kitchenMembers.forEach(member => {
      memberOrdersMap.set(member._id.toString(), {
        member: { _id: member._id, name: member.name, email: member.email, phone: member.phone },
        orders: [],
        stats: { total: 0, pending: 0, preparing: 0, ready: 0, served: 0 }
      });
    });

    const unassigned = [];

    for (let i = 0; i < activeOrders.length; i++) {
      const order = activeOrders[i];
      const assignedId = order.assignedTo?._id?.toString() || order.assignedTo?.toString();

      if (assignedId && memberOrdersMap.has(assignedId)) {
        const target = memberOrdersMap.get(assignedId);
        target.orders.push(order);
        target.stats.total++;
        if (order.status === 'pending') target.stats.pending++;
        else if (['confirmed', 'preparing'].includes(order.status)) target.stats.preparing++;
        else if (order.status === 'ready') target.stats.ready++;
        else if (order.status === 'served') target.stats.served++;
      } else {
        unassigned.push(order);
      }
    }

    const board = Array.from(memberOrdersMap.values());

    res.json({
      success: true,
      data: {
        board,
        unassigned,
        totalActive: activeOrders.length
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reassign order to a different kitchen member
// @route   PATCH /api/orders/:id/assign
exports.reassignOrder = async (req, res, next) => {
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
    next(error);
  }
};

// @desc    Submit feedback/review for an order and its items
// @route   POST /api/orders/:id/review
// @access  Public (QR menu) or Private
exports.submitReview = async (req, res, next) => {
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
    next(error);
  }
};
