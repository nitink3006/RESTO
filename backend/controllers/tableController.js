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
      const Customer = require('../models/Customer');
      await Customer.updateMany({ tableId: req.params.id }, { $unset: { tableId: "" } });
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

// @desc    Occupy table (public / authenticated)
exports.occupyTable = async (req, res, next) => {
  try {
    const Order = require('../models/Order');
    const Customer = require('../models/Customer');
    const crypto = require('crypto');

    let table = await Table.findById(req.params.id);
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });

    const sanitizeStr = (str) => str ? String(str).substring(0, 100).replace(/[<>]/g, '') : null;
    const custName = sanitizeStr(req.body.name);
    const custPhone = sanitizeStr(req.body.phone);

    // 1. Unauthenticated public request validation
    if (!req.user) {
      if (!custName || !custPhone) {
        return res.status(400).json({ success: false, message: 'Name and valid phone number are required for table occupation.' });
      }
    }

    // 2. State verification: Reject occupied / maintenance / reserved tables for unauthorized users
    if (!req.user && ['maintenance', 'reserved'].includes(table.status)) {
      return res.status(400).json({ success: false, message: `Table is currently unavailable (Status: ${table.status})` });
    }

    if (table.status === 'occupied') {
      // If public request, verify if it's the same customer re-scanning/re-occupying
      if (!req.user && table.customerPhone && custPhone && table.customerPhone !== custPhone) {
        return res.status(400).json({ success: false, message: 'Table is already occupied by another guest.' });
      }
    }

    // 3. Active order check on table
    const activeOrder = await Order.findOne({
      tableId: table._id,
      status: { $nin: ['completed', 'cancelled'] }
    });

    if (activeOrder && !req.user) {
      const activeOrderCustPhone = activeOrder.customerInfo?.phone;
      if (activeOrderCustPhone && custPhone && activeOrderCustPhone !== custPhone) {
        return res.status(400).json({ success: false, message: 'Table has an active order in progress for another guest.' });
      }
    }

    // 4. Customer & Session Token generation
    let sessionToken = null;
    if (custPhone) {
      // Unlink previous customer's tableId if a different guest occupies this table
      await Customer.updateMany({ restaurantId: table.restaurantId, tableId: table._id, phone: { $ne: custPhone } }, { $unset: { tableId: "" } });

      let customer = await Customer.findOne({ restaurantId: table.restaurantId, phone: custPhone });
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

      if (customer) {
        customer.name = custName || customer.name;
        customer.tableId = table._id;
        customer.sessionToken = rawToken;
        customer.sessionTokenExpiresAt = tokenExpires;
        await customer.save();
      } else if (custName) {
        customer = await Customer.create({
          name: custName,
          phone: custPhone,
          restaurantId: table.restaurantId,
          tableId: table._id,
          sessionToken: rawToken,
          sessionTokenExpiresAt: tokenExpires
        });
      }
      sessionToken = rawToken;
    }

    // 5. Update table allocation
    table.status = 'occupied';
    if (custName) table.customerName = custName;
    if (custPhone) table.customerPhone = custPhone;
    if (activeOrder) table.currentOrderId = activeOrder._id;
    await table.save();

    // 6. Real-time updates via Socket.IO
    if (req.io) {
      emitToRestaurant(req.io, table.restaurantId, 'tableUpdate', table);
      emitToPublic(req.io, table.restaurantId, 'tableUpdate', { _id: table._id, status: table.status, tableNumber: table.tableNumber });
    }

    res.json({
      success: true,
      data: table,
      sessionToken: sessionToken
    });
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
