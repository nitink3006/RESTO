const Expense = require('../models/Expense');

exports.createExpense = async (req, res, next) => {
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
    next(error);
  }
};

exports.getExpenses = async (req, res, next) => {
  try {
    const expenses = await Expense.find({ restaurantId: req.params.restaurantId })
      .populate('recordedBy', 'name')
      .sort('-date');
    res.status(200).json({ success: true, data: expenses });
  } catch (error) {
    next(error);
  }
};

exports.deleteExpense = async (req, res, next) => {
  try {
    const query = { _id: req.params.id };
    if (req.user.role !== 'superadmin') {
      const allowedRestaurants = [req.user.restaurantId?.toString(), ...(req.user.accessibleBranches?.map(b => b.toString()) || [])].filter(Boolean);
      query.restaurantId = { $in: allowedRestaurants };
    }
    const expense = await Expense.findOne(query);
    if (!expense) return res.status(404).json({ success: false, message: 'Expense not found' });
    await expense.deleteOne();
    res.status(200).json({ success: true, message: 'Expense deleted successfully' });
  } catch (error) {
    next(error);
  }
};
