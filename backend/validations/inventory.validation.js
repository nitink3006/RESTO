const { z } = require('zod');

const createInventoryItemSchema = {
  body: z.object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    category: z.enum(['ingredients', 'packaging', 'beverages', 'cleaning', 'other']),
    unit: z.enum(['kg', 'g', 'l', 'ml', 'pcs', 'box']),
    currentStock: z.number().min(0, "Stock cannot be negative").or(z.string().regex(/^\d+(\.\d+)?$/).transform(Number)),
    lowStockAlert: z.number().min(0, "Alert level cannot be negative").or(z.string().regex(/^\d+(\.\d+)?$/).transform(Number)),
    costPerUnit: z.number().min(0, "Cost cannot be negative").or(z.string().regex(/^\d+(\.\d+)?$/).transform(Number)).optional()
  })
};

const restockSchema = {
  body: z.object({
    quantityAdded: z.number().positive("Quantity must be positive").or(z.string().regex(/^\d+(\.\d+)?$/).transform(Number)),
    totalCost: z.number().min(0, "Total cost cannot be negative").or(z.string().regex(/^\d+(\.\d+)?$/).transform(Number)),
    remarks: z.string().optional()
  })
};

const updateInventoryItemSchema = {
  body: z.object({
    name: z.string().min(2, "Name must be at least 2 characters").optional(),
    category: z.enum(['ingredients', 'packaging', 'beverages', 'cleaning', 'other']).optional(),
    unit: z.enum(['kg', 'g', 'l', 'ml', 'pcs', 'box']).optional(),
    currentStock: z.number().min(0, "Stock cannot be negative").or(z.string().regex(/^\d+(\.\d+)?$/).transform(Number)).optional(),
    lowStockAlert: z.number().min(0, "Alert level cannot be negative").or(z.string().regex(/^\d+(\.\d+)?$/).transform(Number)).optional(),
    costPerUnit: z.number().min(0, "Cost cannot be negative").or(z.string().regex(/^\d+(\.\d+)?$/).transform(Number)).optional()
  })
};

module.exports = { createInventoryItemSchema, updateInventoryItemSchema, restockSchema };
