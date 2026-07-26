const express = require('express');
const router = express.Router();
const { getInventory, addInventoryItem, updateInventoryItem, deleteInventoryItem, updateRecipe } = require('../controllers/inventoryController');
const { protect, authorize, tenantCheck } = require('../middleware/auth');
const InventoryItem = require('../models/InventoryItem');
const MenuItem = require('../models/MenuItem');
const validateRequest = require('../middleware/validateRequest');
const { createInventoryItemSchema, updateInventoryItemSchema, restockSchema } = require('../validations/inventory.validation');

router.use(protect);
router.use(authorize('owner', 'manager')); // Only managers/owners can edit inventory

router.get('/:restaurantId', tenantCheck(), getInventory);
router.post('/:restaurantId', tenantCheck(), validateRequest(createInventoryItemSchema), addInventoryItem);
router.put('/item/:itemId', tenantCheck(InventoryItem), validateRequest(updateInventoryItemSchema), updateInventoryItem);
router.delete('/item/:itemId', tenantCheck(InventoryItem), deleteInventoryItem);
router.post('/restock/:itemId', tenantCheck(InventoryItem), validateRequest(restockSchema), require('../controllers/inventoryController').restockInventoryItem);
router.put('/recipe/:menuItemId', tenantCheck(MenuItem), updateRecipe);

module.exports = router;
