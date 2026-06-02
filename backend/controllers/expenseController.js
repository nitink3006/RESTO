const Expense = require('../models/Expense');

exports.createExpense = async (req, res) => {
  try {
    const { amount, category, description, date } = req.body;
    const expense = await Expense.create({
      restaurantId: req.params.restaurantId,
      amount,
      category,
      description,
      date: date || new Date(),
      recordedBy: req.user._id
    });
    const populated = await Expense.findById(expense._id).populate('recordedBy', 'name');
    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getExpenses = async (req, res) => {
  try {
    const expenses = await Expense.find({ restaurantId: req.params.restaurantId })
      .populate('recordedBy', 'name')
      .sort('-date');
    res.status(200).json({ success: true, data: expenses });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteExpense = async (req, res) => {
  try {
    const expense = await Expense.findOne({ _id: req.params.id, restaurantId: req.user.restaurantId });
    if (!expense) return res.status(404).json({ success: false, message: 'Expense not found' });
    await expense.deleteOne();
    res.status(200).json({ success: true, message: 'Expense deleted successfully' });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
