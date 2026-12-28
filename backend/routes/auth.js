const express = require('express');
const router = express.Router();
const { registerOwner, registerCustomer, login, getMe, logout, forgotPassword, resetPassword, changePassword } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validateRequest = require('../middleware/validateRequest');
const { registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema, changePasswordSchema } = require('../validations/auth.validation');

const rateLimit = require('express-rate-limit');

const isProduction = process.env.NODE_ENV === 'production';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isProduction ? 10 : 100, // Count only failed attempts so valid logins/role switches never get locked out
  skipSuccessfulRequests: true,
  message: { success: false, message: 'Too many failed login attempts. Please try again after 15 minutes.' }
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: isProduction ? 10 : 100,
  message: { success: false, message: 'Too many accounts created from this IP. Please try again after an hour.' }
});

const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? 5 : 50,
  message: { success: false, message: 'Too many password reset requests. Please try again later.' }
});

router.post('/register', registerLimiter, validateRequest(registerSchema), registerOwner);
router.post('/register/customer', registerLimiter, validateRequest(registerSchema), registerCustomer);
router.post('/login', loginLimiter, validateRequest(loginSchema), login);
router.post('/forgot-password', resetLimiter, validateRequest(forgotPasswordSchema), forgotPassword);
router.post('/reset-password/:token', resetLimiter, validateRequest(resetPasswordSchema), resetPassword);
router.put('/change-password', protect, validateRequest(changePasswordSchema), changePassword);
router.get('/me', protect, getMe);
router.post('/logout', logout);

module.exports = router;
