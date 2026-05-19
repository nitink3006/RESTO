const express = require('express');
const router = express.Router();
const { createTable, getTables, updateTable, updateTableStatus, deleteTable, getAvailableTables, occupyTable, getPublicTable } = require('../controllers/tableController');
const { protect, authorize } = require('../middleware/auth');

router.post('/:restaurantId', protect, authorize('owner', 'superadmin'), createTable);
router.get('/:restaurantId', protect, authorize('owner', 'staff', 'waiter', 'superadmin'), getTables);
router.get('/:restaurantId/available', getAvailableTables);
router.get('/public/:id', getPublicTable);
router.patch('/:id/occupy', occupyTable);
router.put('/:id', protect, authorize('owner', 'superadmin'), updateTable);
router.patch('/:id/status', protect, authorize('owner', 'staff', 'waiter', 'superadmin'), updateTableStatus);
router.delete('/:id', protect, authorize('owner', 'superadmin'), deleteTable);

module.exports = router;
