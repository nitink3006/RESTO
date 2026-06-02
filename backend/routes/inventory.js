const express = require('express');
const router = express.Router();
const { getInventory, addInventoryItem, updateInventoryItem, deleteInventoryItem, updateRecipe } = require('../controllers/inventoryController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.use(authorize('owner', 'manager')); // Only managers/owners can edit inventory

router.get('/:restaurantId', getInventory);
router.post('/:restaurantId', addInventoryItem);
router.put('/item/:itemId', updateInventoryItem);
router.delete('/item/:itemId', deleteInventoryItem);
router.post('/restock/:itemId', require('../controllers/inventoryController').restockInventoryItem);
router.put('/recipe/:menuItemId', updateRecipe);

module.exports = router;
