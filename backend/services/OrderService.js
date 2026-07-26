const mongoose = require('mongoose');
const Order = require('../models/Order');
const Table = require('../models/Table');
const Customer = require('../models/Customer');
const MenuItem = require('../models/MenuItem');
const Restaurant = require('../models/Restaurant');
const User = require('../models/User');
const InventoryItem = require('../models/InventoryItem');
const { sendNotification } = require('../utils/notificationHelper');

class OrderService {
  static async updateCustomerRFM(customerId, order, rewardPercent = 10, session = null) {
    const cust = await Customer.findById(customerId).session(session);
    if (!cust) return;
    
    cust.loyaltyPoints += Math.floor(order.total * (rewardPercent / 100));
    cust.totalSpent += order.total; 
    cust.totalOrders += 1;
    cust.lastVisit = new Date();
    
    const restaurant = await Restaurant.findById(order.restaurantId);
    const tiers = restaurant?.settings?.loyaltyTiers || { bronzeMax: 3000, silverMax: 8000, goldMax: 15000 };

    if (cust.totalSpent <= tiers.bronzeMax) cust.loyaltyTier = 'Bronze';
    else if (cust.totalSpent <= tiers.silverMax) cust.loyaltyTier = 'Silver';
    else if (cust.totalSpent <= tiers.goldMax) cust.loyaltyTier = 'Gold';
    else cust.loyaltyTier = 'Platinum';

    const daysSinceLast = cust.lastVisit ? Math.floor((new Date() - cust.lastVisit) / (1000 * 60 * 60 * 24)) : 0;
    if (cust.totalOrders >= 10 && cust.totalSpent >= 10000) cust.rfmSegment = 'champion';
    else if (cust.totalOrders >= 4) cust.rfmSegment = 'loyal';
    else if (daysSinceLast > 30 && cust.totalOrders > 2) cust.rfmSegment = 'at_risk';
    else if (daysSinceLast > 60) cust.rfmSegment = 'lost';
    else cust.rfmSegment = 'new';
    
    order.items.forEach(item => {
      if (!cust.preferences.favoriteItems.includes(item.menuItemId)) {
        cust.preferences.favoriteItems.push(item.menuItemId);
      }
    });

    await cust.save({ session });
  }

  static async findBestKitchenMember(restaurantId) {
    const kitchenMembers = await User.find({ restaurantId, role: 'kitchen', isActive: true });
    if (kitchenMembers.length === 0) return null;

    const memberScores = await Promise.all(
      kitchenMembers.map(async (member) => {
        const activeOrders = await Order.find({
          restaurantId,
          assignedTo: member._id,
          status: { $nin: ['completed', 'cancelled'] }
        }).select('status');

        const total = activeOrders.length;
        const readyCount = activeOrders.filter(o => ['ready', 'served'].includes(o.status)).length;
        const preparingCount = activeOrders.filter(o => o.status === 'preparing').length;

        const completionScore = total === 0 ? Infinity : (readyCount * 3 + preparingCount * 1) / total;
        return { memberId: member._id, total, completionScore };
      })
    );

    memberScores.sort((a, b) => {
      if (b.completionScore !== a.completionScore) return b.completionScore - a.completionScore;
      return a.total - b.total;
    });

    return memberScores[0].memberId;
  }

  static async autoAssignUnassignedOrders(restaurantId, io) {
    const kitchenMembers = await User.find({ restaurantId, role: 'kitchen', isActive: true });
    if (kitchenMembers.length === 0) return;

    const unassigned = await Order.find({ restaurantId, assignedTo: null, status: { $nin: ['completed', 'cancelled'] } }).sort('createdAt');

    for (const order of unassigned) {
      const bestMemberId = await this.findBestKitchenMember(restaurantId);
      if (bestMemberId) {
        order.assignedTo = bestMemberId;
        await order.save();
        if (io) {
          io.to(`restaurant_${restaurantId}`).emit('orderAssigned', { orderId: order._id, assignedTo: bestMemberId });
          const orderPopulated = await Order.findById(order._id).populate('customerId', 'name phone').populate('tableId', 'tableNumber');
          io.to(`user_${bestMemberId}`).emit('newAssignedOrder', orderPopulated);
        }
      }
    }
  }

  static async processPayment(orderId, paymentData, io) {
    const session = await mongoose.startSession();
    session.startTransaction();
    let order, updatedTable;

    try {
      order = await Order.findById(orderId).session(session);
      if (!order) {
        await session.abortTransaction();
        session.endSession();
        throw new Error('Order not found');
      }

      order.paymentStatus = paymentData.paymentStatus;
      order.paymentMethod = paymentData.paymentMethod || order.paymentMethod;
      if (paymentData.splitPayments) order.splitPayments = paymentData.splitPayments;

      if (paymentData.paymentStatus === 'paid') {
        order.status = 'completed';
        
        if (order.tableId) {
          updatedTable = await Table.findByIdAndUpdate(order.tableId, { status: 'maintenance', currentOrderId: null, customerName: null, customerPhone: null }, { new: true, session });
        }
        if (order.customerId) await this.updateCustomerRFM(order.customerId, order, 10, session);

        for (const item of order.items) {
          const menuItem = await MenuItem.findById(item.menuItemId).session(session);
          if (menuItem && menuItem.recipe && menuItem.recipe.length > 0) {
            for (const recipeItem of menuItem.recipe) {
              if (recipeItem.inventoryItemId) {
                const updatedInv = await InventoryItem.findByIdAndUpdate(recipeItem.inventoryItemId, {
                  $inc: { currentStock: -(recipeItem.quantityRequired * item.quantity) }
                }, { new: true, session });
                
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
        }
      }
      
      await order.save({ session });
      await session.commitTransaction();
      session.endSession();
    } catch (error) {
      await session.abortTransaction();
      session.endSession();
      throw error;
    }

    if (updatedTable && io) {
      io.to(`restaurant_${order.restaurantId}`).emit('tableUpdate', updatedTable);
      io.to(`restaurant_${order.restaurantId}_public`).emit('tableUpdate', { _id: updatedTable._id, status: updatedTable.status, tableNumber: updatedTable.tableNumber });
    }
    
    if (io) {
      io.to(`restaurant_${order.restaurantId}`).emit('orderUpdate', { orderId: order._id, status: order.status });
      io.to(`restaurant_${order.restaurantId}_public`).emit('orderUpdate', { orderId: order._id, status: order.status });
    }

    if (paymentData.paymentStatus === 'paid') {
      await this.autoAssignUnassignedOrders(order.restaurantId, io);
      const custName = order.customerInfo?.name || 'Walk-in';
      const custPhone = order.customerInfo?.phone ? ` (${order.customerInfo.phone})` : '';
      sendNotification(order.restaurantId, io, {
        message: `Payment of ₹${order.total} received for Order #${order.orderNumber} by ${custName}${custPhone} via ${order.paymentMethod || 'cash'}`,
        type: 'payment',
        targetRoles: ['owner', 'manager', 'staff', 'waiter'],
        link: '/orders'
      });
    }

    return order;
  }
}

module.exports = OrderService;
