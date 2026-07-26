const { z } = require('zod');

const occupyTableSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50, 'Name cannot exceed 50 characters').optional(),
    phone: z.string().trim().regex(/^\+?[\d\s-]{7,15}$/, 'Invalid phone number format').optional()
  })
});

const createTableSchema = z.object({
  body: z.object({
    tableNumber: z.string().min(1, 'Table number is required'),
    capacity: z.number().int().positive('Capacity must be a positive integer'),
    floor: z.string().optional(),
    section: z.string().optional(),
    assignedWaiter: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid assigned Waiter ID').optional().nullable(),
    status: z.enum(['available', 'occupied', 'reserved', 'maintenance']).optional()
  })
});

const updateTableSchema = z.object({
  body: z.object({
    tableNumber: z.string().min(1, 'Table number is required').optional(),
    capacity: z.number().int().positive('Capacity must be a positive integer').optional(),
    floor: z.string().optional(),
    section: z.string().optional(),
    assignedWaiter: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid assigned Waiter ID').optional().nullable(),
    status: z.enum(['available', 'occupied', 'reserved', 'maintenance']).optional()
  })
});

module.exports = {
  occupyTableSchema,
  createTableSchema,
  updateTableSchema
};
