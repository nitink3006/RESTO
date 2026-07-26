const User = require('../models/User');
const Order = require('../models/Order');

class StaffService {
  /**
   * Smart auto-assignment helper.
   * Finds the best kitchen staff member for a new order based on:
   *  1. Staff with 0 active orders (top priority)
   *  2. If all busy, pick the one whose orders are closest to completion
   *     (highest ratio of ready/preparing orders)
   *  3. Tiebreak: fewest total active orders
   */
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

        // Completion proximity score: higher = closer to finishing current work
        // Staff with 0 orders get Infinity score (top priority)
        const completionScore = total === 0
          ? Infinity
          : (readyCount * 3 + preparingCount * 1) / total;

        return { memberId: member._id, total, completionScore };
      })
    );

    // Sort: highest completionScore first, then fewest total orders
    memberScores.sort((a, b) => {
      if (b.completionScore !== a.completionScore) return b.completionScore - a.completionScore;
      return a.total - b.total;
    });

    return memberScores[0].memberId;
  }

  /**
   * Auto-assign all unassigned active orders in a restaurant.
   * Called after order creation and after order completion/cancellation.
   */
  static async autoAssignUnassignedOrders(restaurantId, io) {
    const kitchenMembers = await User.find({ restaurantId, role: 'kitchen', isActive: true });
    if (kitchenMembers.length === 0) return;

    const unassigned = await Order.find({
      restaurantId,
      assignedTo: null,
      status: { $nin: ['completed', 'cancelled'] }
    }).sort('createdAt');

    for (const order of unassigned) {
      const bestMember = await this.findBestKitchenMember(restaurantId);
      if (!bestMember) break;

      order.assignedTo = bestMember;
      order.assignedAt = new Date();
      await order.save();

      if (io) {
        const populated = await Order.findById(order._id)
          .populate('customerId', 'name phone')
          .populate('tableId', 'tableNumber')
          .populate('assignedTo', 'name');
        io.to(`kitchen_${bestMember}`).emit('kitchenOrderAssigned', populated);
        io.to(`restaurant_${restaurantId}`).emit('orderReassigned', populated);
      }
    }
  }
}

module.exports = StaffService;
