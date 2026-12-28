const { z } = require('zod');

const createOrderSchema = {
  body: z.object({
    restaurantId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid Restaurant ID"),
    tableId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid Table ID").optional().nullable(),
    orderType: z.enum(['dine-in', 'takeaway', 'delivery']).default('dine-in'),
    source: z.string().optional(),
    status: z.string().optional(),
    paymentStatus: z.string().optional(),
    paymentMethod: z.string().optional(),
    splitPayments: z.array(z.object({
      customerName: z.string().optional(),
      method: z.enum(['cash', 'upi', 'card', 'wallet', 'online']),
      amount: z.number().min(0, "Split amount cannot be negative"),
      isPaid: z.boolean().optional()
    })).optional(),
    waiterNotes: z.string().optional(),
    items: z.array(z.object({
      menuItemId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid Menu Item ID"),
      quantity: z.number().int().positive("Quantity must be positive").max(100, "Quantity exceeds limit").or(z.string().regex(/^\d+$/).transform(Number).refine(val => val <= 100, { message: "Quantity exceeds limit" })),
      notes: z.string().optional(),
      customizations: z.array(z.object({
        name: z.string().optional(),
        selected: z.string().optional(),
        price: z.number().min(0, "Customization price cannot be negative")
          .or(z.string().regex(/^\d+(\.\d+)?$/, "Customization price must be a positive number").transform(Number))
          .optional().default(0)
      })).optional()
    })).min(1, "Order must contain at least one item"),
    customerInfo: z.object({
      name: z.string().optional(),
      phone: z.string().regex(/^\d{10}$/, "Invalid phone format").optional(),
      dob: z.string().optional(),
      anniversary: z.string().optional(),
      marketingOptIn: z.boolean().optional()
    }).optional(),
    couponCode: z.string().optional(),
    redeemPoints: z.number().int().min(0, "Redeem points cannot be negative").optional()
  })
};

const submitReviewSchema = {
  body: z.object({
    rating: z.number().min(1, "Rating must be at least 1").max(5, "Rating cannot exceed 5"),
    comment: z.string().max(500, "Comment too long").optional(),
    sessionToken: z.string().optional(),
    itemRatings: z.array(z.object({
      menuItemId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid Menu Item ID"),
      rating: z.number().min(1).max(5)
    })).optional()
  })
};

const addItemsToOrderSchema = {
  body: z.object({
    items: z.array(z.object({
      menuItemId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid Menu Item ID"),
      quantity: z.number().int().positive("Quantity must be positive").max(100, "Quantity exceeds limit").or(z.string().regex(/^\d+$/).transform(Number).refine(val => val <= 100, { message: "Quantity exceeds limit" })),
      notes: z.string().optional(),
      customizations: z.array(z.object({
        name: z.string().optional(),
        selected: z.string().optional(),
        price: z.number().min(0, "Customization price cannot be negative")
          .or(z.string().regex(/^\d+(\.\d+)?$/, "Customization price must be a positive number").transform(Number))
          .optional().default(0)
      })).optional()
    })).min(1, "Must add at least one item")
  })
};

module.exports = { createOrderSchema, submitReviewSchema, addItemsToOrderSchema };
