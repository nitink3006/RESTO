const Table = require('../models/Table');

// @desc    Create table
exports.createTable = async (req, res) => {
  try {
    const table = await Table.create({ ...req.body, restaurantId: req.params.restaurantId });
    res.status(201).json({ success: true, data: table });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Table number already exists' });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all tables
exports.getTables = async (req, res) => {
  try {
    let tables = await Table.find({ restaurantId: req.params.restaurantId, isActive: true })
      .populate('currentOrderId')
      .populate('assignedWaiter', 'name email role')
      .sort('tableNumber');
    
    // Sync logic: Ensure tables with active orders and customer data are marked occupied
    const Order = require('../models/Order');
    const updatedTables = await Promise.all(tables.map(async (table) => {
      const activeOrder = await Order.findOne({ 
        tableId: table._id, 
        status: { $nin: ['completed', 'cancelled'] } 
      });

      if (activeOrder) {
        const hasCustomer = activeOrder.customerId || (activeOrder.customerInfo && activeOrder.customerInfo.name);
        const expectedStatus = hasCustomer ? 'occupied' : 'available';
        
        if (table.status !== expectedStatus && table.status !== 'maintenance') {
          table.status = expectedStatus;
          table.currentOrderId = activeOrder._id;
          await table.save();
        }
      } else if (table.status === 'occupied') {
        // No active order but marked occupied? Reset to available or maintenance
        table.status = 'available';
        table.currentOrderId = null;
        await table.save();
      }
      return table;
    }));

    res.json({ success: true, data: updatedTables });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update table
exports.updateTable = async (req, res) => {
  try {
    const table = await Table.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });
    res.json({ success: true, data: table });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update table status
exports.updateTableStatus = async (req, res) => {
  try {
    const table = await Table.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status, currentOrderId: req.body.orderId || null },
      { new: true }
    );
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });

    // Emit socket event
    if (req.io) {
      req.io.to(`restaurant_${table.restaurantId}`).emit('tableUpdate', table);
    }
    res.json({ success: true, data: table });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete table
exports.deleteTable = async (req, res) => {
  try {
    await Table.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ success: true, message: 'Table removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Occupy table (public)
exports.occupyTable = async (req, res) => {
  try {
    const table = await Table.findByIdAndUpdate(
      req.params.id,
      { status: 'occupied' },
      { new: true }
    );
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });
    
    // Emit socket event to notify owner/staff/waiter
    if (req.io) {
      req.io.to(`restaurant_${table.restaurantId}`).emit('tableUpdate', table);
    }
    res.json({ success: true, data: table });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get available tables (public)
exports.getAvailableTables = async (req, res) => {
  try {
    const Order = require('../models/Order');
    // Find all active orders for this restaurant
    const activeOrders = await Order.find({
      restaurantId: req.params.restaurantId,
      status: { $nin: ['completed', 'cancelled'] }
    }).select('tableId');
    
    const occupiedTableIds = activeOrders.map(o => o.tableId).filter(Boolean);

    const tables = await Table.find({
      restaurantId: req.params.restaurantId,
      isActive: true,
      _id: { $nin: occupiedTableIds } // Filter out tables with active orders
    }).select('tableNumber capacity floor section status assignedWaiter')
      .populate('assignedWaiter', 'name');
      
    res.json({ success: true, data: tables });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get public table details
exports.getPublicTable = async (req, res) => {
  try {
    const table = await Table.findById(req.params.id)
      .select('tableNumber capacity status assignedWaiter')
      .populate('assignedWaiter', 'name');
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });
    res.json({ success: true, data: table });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
