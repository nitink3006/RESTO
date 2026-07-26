const express = require('express');
const router = express.Router();
const { createExpense, getExpenses, deleteExpense } = require('../controllers/expenseController');
const { protect, authorize, tenantCheck } = require('../middleware/auth');
const Expense = require('../models/Expense');
const validateRequest = require('../middleware/validateRequest');
const { createExpenseSchema } = require('../validations/expense.validation');

router.use(protect);
router.use(authorize('owner', 'manager'));

router.route('/:restaurantId')
  .post(tenantCheck(), validateRequest(createExpenseSchema), createExpense)
  .get(tenantCheck(), getExpenses);

router.route('/item/:id')
  .delete(tenantCheck(Expense), deleteExpense);

module.exports = router;
