const express = require('express');
const router = express.Router();
const { createExpense, getExpenses, deleteExpense } = require('../controllers/expenseController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.use(authorize('owner', 'manager'));

router.route('/:restaurantId')
  .post(createExpense)
  .get(getExpenses);

router.route('/:id')
  .delete(deleteExpense);

module.exports = router;
