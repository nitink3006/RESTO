const { z } = require('zod');

const createExpenseSchema = z.object({
  body: z.object({
    amount: z.number({ required_error: 'Amount is required' })
      .positive('Amount must be greater than 0')
      .max(10000000, 'Amount cannot exceed 10,000,000'),
    category: z.string({ required_error: 'Category is required' })
      .trim()
      .min(2, 'Category must be at least 2 characters')
      .max(50, 'Category cannot exceed 50 characters'),
    description: z.string({ required_error: 'Description is required' })
      .trim()
      .min(2, 'Description must be at least 2 characters')
      .max(200, 'Description cannot exceed 200 characters'),
    date: z.coerce.date().optional()
  })
});

module.exports = {
  createExpenseSchema
};
