const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const { createTable, getTables, updateTable, updateTableStatus, deleteTable, getAvailableTables, occupyTable, getPublicTable } = require('../controllers/tableController');
const { protect, authorize, tenantCheck } = require('../middleware/auth');
const Table = require('../models/Table');

const publicLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 120, // Safe for dozens of guests sharing one restaurant Wi-Fi IP
  message: { success: false, message: 'Too many requests, please try again later.' }
});

const occupyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10, // Keyed per table + IP so 1 busy dinner rush never locks out other tables
  keyGenerator: (req) => `occupy:${req.params?.id || 'unknown'}:${req.ip}`,
  message: { success: false, message: 'Too many occupy attempts for this table. Please wait.' }
});

const validateRequest = require('../middleware/validateRequest');
const { occupyTableSchema, publicOccupyTableSchema, createTableSchema, updateTableSchema } = require('../validations/table.validation');

router.post('/:restaurantId', protect, authorize('owner', 'manager', 'superadmin'), tenantCheck(), validateRequest(createTableSchema), createTable);
router.get('/:restaurantId', protect, authorize('owner', 'manager', 'staff', 'waiter', 'superadmin'), tenantCheck(), getTables);
router.get('/:restaurantId/available', publicLimiter, getAvailableTables);
router.get('/public/:id', publicLimiter, getPublicTable);
router.patch('/public/:id/occupy', occupyLimiter, validateRequest(publicOccupyTableSchema), occupyTable);
router.patch('/:id/occupy', protect, authorize('owner', 'manager', 'staff', 'waiter', 'superadmin'), tenantCheck(Table), validateRequest(occupyTableSchema), occupyTable);
router.put('/:id', protect, authorize('owner', 'manager', 'superadmin'), tenantCheck(Table), validateRequest(updateTableSchema), updateTable);
router.patch('/:id/status', protect, authorize('owner', 'manager', 'staff', 'waiter', 'superadmin'), tenantCheck(Table), updateTableStatus);
router.delete('/:id', protect, authorize('owner', 'manager', 'superadmin'), tenantCheck(Table), deleteTable);

module.exports = router;
