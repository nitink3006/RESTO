const Table = require('../models/Table');
const User = require('../models/User');
const { emitToRestaurant, emitToPublic } = require('../utils/socketHelper');

// @desc    Create table
exports.createTable = async (req, res, next) => {
  try {
    const { tableNumber, capacity, floor, section, assignedWaiter, status } = req.body;
    const tableData = { tableNumber, capacity, floor, section, assignedWaiter, status, restaurantId: req.params.restaurantId };
    
    // Remove undefined values
    Object.keys(tableData).forEach(key => tableData[key] === undefined && delete tableData[key]);

    const table = await Table.create(tableData);
    res.status(201).json({ success: true, data: table });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all tables
exports.getTables = async (req, res, next) => {
  try {
    let tables = await Table.find({ restaurantId: req.params.restaurantId, isActive: true })
      .populate('currentOrderId')
      .populate('assignedWaiter', 'name email role')
      .sort('tableNumber').lean();
    
    // Removed O(N) synchronous database writes. 
    // Table statuses are updated in the OrderController during order creation/completion.
    res.json({ success: true, data: tables });
  } catch (error) {
    next(error);
  }
};

// @desc    Update table
exports.updateTable = async (req, res, next) => {
  try {
    const { tableNumber, capacity, floor, section, assignedWaiter, status } = req.body;
    const updateData = {};
    if (tableNumber !== undefined) updateData.tableNumber = tableNumber;
    if (capacity !== undefined) updateData.capacity = capacity;
    if (floor !== undefined) updateData.floor = floor;
    if (section !== undefined) updateData.section = section;
    if (assignedWaiter !== undefined) updateData.assignedWaiter = assignedWaiter;
    if (status !== undefined) updateData.status = status;

    const table = await Table.findByIdAndUpdate(req.params.id, updateData, { new: true });
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });
    res.json({ success: true, data: table });
  } catch (error) {
    next(error);
  }
};

// @desc    Update table status
exports.updateTableStatus = async (req, res, next) => {
  try {
    const updateData = { status: req.body.status };
    if (req.body.orderId !== undefined) updateData.currentOrderId = req.body.orderId;
    if (req.body.customerName !== undefined) updateData.customerName = req.body.customerName;
    if (req.body.customerPhone !== undefined) updateData.customerPhone = req.body.customerPhone;
    
    if (req.body.status === 'available') {
      updateData.currentOrderId = null;
      updateData.customerName = null;
      updateData.customerPhone = null;
    }
    const table = await Table.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true }
    );
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });

    // Emit socket event
    if (req.io) {
      emitToRestaurant(req.io, table.restaurantId, 'tableUpdate', table);
      emitToPublic(req.io, table.restaurantId, 'tableUpdate', { _id: table._id, status: table.status, tableNumber: table.tableNumber });
    }
    res.json({ success: true, data: table });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete table
exports.deleteTable = async (req, res, next) => {
  try {
    await Table.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ success: true, message: 'Table removed' });
  } catch (error) {
    next(error);
  }
};

// @desc    Occupy table (public)
exports.occupyTable = async (req, res, next) => {
  try {
    let table = await Table.findById(req.params.id);
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });
    if (table.status === 'occupied') {
      return res.status(400).json({ success: false, message: 'Table is already occupied' });
    }

    table.status = 'occupied';
    
    const sanitizeStr = (str) => str ? String(str).substring(0, 100).replace(/[<>]/g, '') : null;
    table.customerName = sanitizeStr(req.body.name);
    table.customerPhone = sanitizeStr(req.body.phone);
    await table.save();
    
    // Emit socket event to notify owner/staff/waiter
    if (req.io) {
      emitToRestaurant(req.io, table.restaurantId, 'tableUpdate', table);
      emitToPublic(req.io, table.restaurantId, 'tableUpdate', { _id: table._id, status: table.status, tableNumber: table.tableNumber });
    }
    res.json({ success: true, data: table });
  } catch (error) {
    next(error);
  }
};

// @desc    Get available tables (public)
exports.getAvailableTables = async (req, res, next) => {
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
    next(error);
  }
};

// @desc    Get public table details
exports.getPublicTable = async (req, res, next) => {
  try {
    const table = await Table.findById(req.params.id)
      .select('tableNumber capacity status assignedWaiter')
      .populate('assignedWaiter', 'name');
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });
    res.json({ success: true, data: table });
  } catch (error) {
    next(error);
  }
};
