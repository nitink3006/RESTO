const { z } = require('zod');

const createRestaurantSchema = {
  body: z.object({
    name: z.string().min(2, "Name must be at least 2 characters long"),
    slug: z.string().min(2, "Slug must be at least 2 characters long").regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens").optional(),
    description: z.string().optional(),
    logo: z.string().optional(),
    coverImage: z.string().optional(),
    cuisine: z.array(z.string()).optional(),
    address: z.object({
      street: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      pincode: z.string().optional(),
      zipCode: z.string().optional(),
      country: z.string().optional()
    }).optional(),
    contact: z.object({
      phone: z.string().regex(/^\d{10}$/, "Phone must be a 10-digit number").optional(),
      email: z.string().email("Invalid email address").optional()
    }).optional(),
    gstNumber: z.string().optional(),
    fssaiNumber: z.string().optional(),
    subscription: z.object({
      plan: z.enum(['basic', 'pro', 'enterprise']).optional()
    }).optional()
  })
};

const updateRestaurantSchema = {
  body: z.object({
    name: z.string().min(2, "Name must be at least 2 characters long").optional(),
    slug: z.string().min(2, "Slug must be at least 2 characters long").regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens").optional(),
    description: z.string().optional(),
    logo: z.string().optional(),
    coverImage: z.string().optional(),
    cuisine: z.array(z.string()).optional(),
    address: z.object({
      street: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      pincode: z.string().optional(),
      zipCode: z.string().optional(),
      country: z.string().optional()
    }).optional(),
    contact: z.object({
      phone: z.string().regex(/^\d{10}$/, "Phone must be a 10-digit number").optional(),
      email: z.string().email("Invalid email address").optional()
    }).optional(),
    gstNumber: z.string().optional(),
    fssaiNumber: z.string().optional(),
    isActive: z.boolean().optional(),
    mealOfDay: z.array(z.string()).optional(),
    settings: z.any().optional()
  })
};

module.exports = {
  createRestaurantSchema,
  updateRestaurantSchema
};
