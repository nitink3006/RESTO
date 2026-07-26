const InventoryItem = require('../models/InventoryItem');
const MenuItem = require('../models/MenuItem');

exports.getInventory = async (req, res, next) => {
  try {
    const { restaurantId } = req.params;
    const inventory = await InventoryItem.find({ restaurantId }).sort({ category: 1, name: 1 });
    res.json({ success: true, data: inventory });
  } catch (error) {
    next(error);
  }
};

exports.addInventoryItem = async (req, res, next) => {
  try {
    const { restaurantId } = req.params;
    const { name, category, unit, currentStock, lowStockAlert, costPerUnit } = req.body;
    
    const newItem = await InventoryItem.create({
      restaurantId, name, category, unit, currentStock, lowStockAlert, costPerUnit, lastRestockedAt: new Date()
    });
    
    res.json({ success: true, data: newItem });
  } catch (error) {
    next(error);
  }
};

exports.updateInventoryItem = async (req, res, next) => {
  try {
    const { itemId } = req.params;
    const item = await InventoryItem.findById(itemId);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    const { name, category, unit, currentStock, lowStockAlert, costPerUnit } = req.body;
    
    if (name) item.name = name;
    if (category) item.category = category;
    if (unit) item.unit = unit;
    if (currentStock !== undefined) {
      item.currentStock = currentStock;
      item.lastRestockedAt = new Date();
    }
    if (lowStockAlert !== undefined) item.lowStockAlert = lowStockAlert;
    if (costPerUnit !== undefined) item.costPerUnit = costPerUnit;

    const updated = await item.save();
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

exports.deleteInventoryItem = async (req, res, next) => {
  try {
    const { itemId } = req.params;
    const item = await InventoryItem.findById(itemId);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    await InventoryItem.findByIdAndDelete(itemId);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
};

exports.updateRecipe = async (req, res, next) => {
  try {
    const { menuItemId } = req.params;
    const { recipe } = req.body; // array of { inventoryItemId, quantityRequired }
    
    const item = await MenuItem.findById(menuItemId);
    if (!item) return res.status(404).json({ success: false, message: 'Menu item not found' });

    item.recipe = recipe;
    const menuItem = await item.save();
    res.json({ success: true, data: menuItem });
  } catch (error) {
    next(error);
  }
};

exports.restockInventoryItem = async (req, res, next) => {
  try {
    const { itemId } = req.params;
    const { quantityAdded, totalCost, remarks } = req.body;

    const qty = Number(quantityAdded);
    const cost = Number(totalCost);

    if (isNaN(qty) || qty <= 0) {
      return res.status(400).json({ success: false, message: 'Quantity added must be a positive number' });
    }
    if (isNaN(cost) || cost < 0) {
      return res.status(400).json({ success: false, message: 'Total cost cannot be negative' });
    }

    const item = await InventoryItem.findByIdAndUpdate(
      itemId,
      { 
        $inc: { currentStock: qty }, 
        $set: { lastRestockedAt: new Date() } 
      },
      { new: true }
    );
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    // Create Expense automatically
    const Expense = require('../models/Expense');
    await Expense.create({
      restaurantId: item.restaurantId,
      amount: cost,
      category: 'Inventory',
      description: `Restocked ${qty} ${item.unit} of ${item.name}${remarks ? ` (${remarks})` : ''}`,
      date: new Date(),
      recordedBy: req.user._id
    });

    res.json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};
