const { z } = require('zod');

const registerSchema = {
  body: z.object({
    name: z.string().min(2, "Name must be at least 2 characters long"),
    email: z.string().email("Invalid email address"),
    phone: z.string().regex(/^\d{10}$/, "Invalid phone format"),
    password: z.string().min(6, "Password must be at least 6 characters long")
  })
};

const loginSchema = {
  body: z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(1, "Password is required")
  })
};

const joinRestaurantSchema = {
  body: z.object({
    name: z.string().min(2, "Name must be at least 2 characters long"),
    email: z.string().email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters long"),
    joinCode: z.string().length(6, "Join code must be exactly 6 characters")
  })
};

const forgotPasswordSchema = {
  body: z.object({
    email: z.string().email("Invalid email address")
  })
};

const resetPasswordSchema = {
  body: z.object({
    password: z.string().min(6, "Password must be at least 6 characters long")
  })
};

const changePasswordSchema = {
  body: z.object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(6, "New password must be at least 6 characters long")
  })
};

module.exports = {
  registerSchema,
  loginSchema,
  joinRestaurantSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema
};
