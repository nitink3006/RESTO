const InventoryItem = require('../models/InventoryItem');
const MenuItem = require('../models/MenuItem');

exports.getInventory = async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const inventory = await InventoryItem.find({ restaurantId }).sort({ category: 1, name: 1 });
    res.json({ success: true, data: inventory });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.addInventoryItem = async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const { name, category, unit, currentStock, lowStockAlert, costPerUnit } = req.body;
    
    const newItem = await InventoryItem.create({
      restaurantId, name, category, unit, currentStock, lowStockAlert, costPerUnit, lastRestockedAt: new Date()
    });
    
    res.json({ success: true, data: newItem });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateInventoryItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const { currentStock } = req.body;
    
    if (currentStock !== undefined) {
      req.body.lastRestockedAt = new Date();
    }
    
    const updated = await InventoryItem.findByIdAndUpdate(itemId, req.body, { new: true });
    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteInventoryItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    await InventoryItem.findByIdAndDelete(itemId);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateRecipe = async (req, res) => {
  try {
    const { menuItemId } = req.params;
    const { recipe } = req.body; // array of { inventoryItemId, quantityRequired }
    
    const menuItem = await MenuItem.findByIdAndUpdate(menuItemId, { recipe }, { new: true });
    res.json({ success: true, data: menuItem });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.restockInventoryItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const { quantityAdded, totalCost, remarks } = req.body;

    const item = await InventoryItem.findById(itemId);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    // Update Stock
    item.currentStock += Number(quantityAdded);
    item.lastRestockedAt = new Date();
    await item.save();

    // Create Expense automatically
    const Expense = require('../models/Expense');
    await Expense.create({
      restaurantId: item.restaurantId,
      amount: Number(totalCost),
      category: 'inventory',
      description: `Restocked ${quantityAdded} ${item.unit} of ${item.name}${remarks ? ` (${remarks})` : ''}`,
      date: new Date()
    });

    res.json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
