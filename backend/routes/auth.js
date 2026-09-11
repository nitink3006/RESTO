const express = require('express');
const router = express.Router();
const { registerOwner, registerCustomer, login, getMe, logout } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validateRequest = require('../middleware/validateRequest');
const { registerSchema, loginSchema } = require('../validations/auth.validation');

const rateLimit = require('express-rate-limit');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 login requests per window
  message: { success: false, message: 'Too many login attempts from this IP, please try again after 15 minutes.' }
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // Limit each IP to 3 registrations per hour
  message: { success: false, message: 'Too many accounts created from this IP, please try again after an hour.' }
});

router.post('/register', registerLimiter, validateRequest(registerSchema), registerOwner);
router.post('/register/customer', registerLimiter, validateRequest(registerSchema), registerCustomer);
router.post('/login', loginLimiter, validateRequest(loginSchema), login);
router.get('/me', protect, getMe);
router.post('/logout', logout);

module.exports = router;
