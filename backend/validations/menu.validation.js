const { z } = require('zod');

const createCategorySchema = {
  body: z.object({
    name: z.string().min(2, "Category name must be at least 2 characters"),
    description: z.string().optional()
  })
};

const createMenuItemSchema = {
  body: z.object({
    name: z.string().min(2, "Menu item name is required"),
    categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid Category ID"),
    price: z.number().positive("Price must be positive").or(z.string().regex(/^\d+(\.\d+)?$/).transform(Number)),
    description: z.string().optional(),
    image: z.string().optional(),
    isVeg: z.boolean().optional(),
    containsEgg: z.boolean().optional(),
    spicyLevel: z.enum(['mild', 'medium', 'hot', 'extra_hot']).optional(),
    preparationTime: z.number().optional().or(z.string().regex(/^\d+$/).transform(Number).optional()),
    allergens: z.array(z.string()).optional()
  })
};

const updateBranchOverrideSchema = {
  body: z.object({
    branchId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid Branch ID"),
    price: z.number().min(0, "Price override must be a non-negative number").or(z.string().regex(/^\d+(\.\d+)?$/).transform(Number)).optional(),
    isAvailable: z.boolean().optional(),
    isMealOfDay: z.boolean().optional()
  })
};

module.exports = { createCategorySchema, createMenuItemSchema, updateBranchOverrideSchema };
