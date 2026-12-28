const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
require('dotenv').config();
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const errorHandler = require('./middleware/errorHandler');
const mongoose = require('mongoose');
const { isCloudinaryConfigured } = require('./services/storageService');

const isProduction = process.env.NODE_ENV === 'production';
if (isProduction && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters in production');
}
if (isProduction && !process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI must be configured in production');
}
if (isProduction && !isCloudinaryConfigured) {
  throw new Error('Cloudinary storage credentials must be configured in production');
}
if (!['test', 'live'].includes(process.env.RAZORPAY_MODE || 'test')) {
  throw new Error('RAZORPAY_MODE must be either test or live');
}

const connectDB = require('./config/db');
const seedDemoData = require('./utils/seedDemo');
const { initCronJobs } = require('./jobs/cronJobs');

let isDatabaseReady = false;


const envAllowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim().replace(/\/$/, ''))
  : [];

const allowedOrigins = [
  process.env.FRONTEND_URL ? process.env.FRONTEND_URL.replace(/\/$/, '') : null,
  ...(isProduction ? [] : [
    'http://localhost:5173',
    'http://localhost:3000',
    'http://localhost:5174',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3000'
  ]),
  ...envAllowedOrigins
].filter(Boolean);

const isOriginAllowed = (origin) => {
  if (!origin) return true;
  const cleanOrigin = origin.replace(/\/$/, '');
  if (allowedOrigins.includes(cleanOrigin)) return true;

  if (process.env.NODE_ENV !== 'production') {
    try {
      const hostname = new URL(origin).hostname;
      if (hostname === 'localhost' || hostname === '127.0.0.1') {
        return true;
      }
    } catch (e) {
      // invalid URL string
    }
  }
  return false;
};

const corsOptions = {
  origin: function (origin, callback) {
    if (isOriginAllowed(origin)) {
      callback(null, true);
    } else {
      console.log(`❌ Blocked by CORS: ${origin}`);
      callback(null, false);
    }
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'x-session-token', 'x-requested-with'],
  credentials: true
};

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: corsOptions
});

// Connect Database & Seed Demo Data
connectDB().then(async () => {
  isDatabaseReady = true;
  initCronJobs();
  if (process.env.ENABLE_DEMO_SEED === 'true' && !isProduction) {
    await seedDemoData().catch(err => console.log('Seed skipped:', err.message));
  }
  
  if (process.env.ENABLE_DEMO_SEED === 'true' && !isProduction) {
    try {
      const Restaurant = require('./models/Restaurant');
      const demoResto = await Restaurant.findOne({ name: 'The Spice Kitchen' });
      if (demoResto) {
        demoResto.slug = 'the-spice-kitchen';
        await demoResto.save();
      }
    } catch (e) {
      console.error('Startup tasks failed:', e.message);
    }
  }
});

// Middleware
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(helmet({ crossOriginResourcePolicy: false }));

// Attach io to requests before webhooks so payment updates broadcast live
app.use((req, res, next) => { req.io = io; next(); });

// Razorpay webhook MUST use raw body before express.json() & CSRF protection
app.use('/api/webhooks', express.raw({ type: 'application/json' }), require('./routes/webhooks'));

app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
const mongoSanitize = require('express-mongo-sanitize');
app.use(mongoSanitize());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const crypto = require('crypto');

if (process.env.NODE_ENV === 'production' && process.env.DISABLE_CSRF === 'true') {
  console.warn('⚠️ WARNING: DISABLE_CSRF=true is strictly IGNORED in production mode for security.');
}

const generateCsrfToken = (req, res) => {
  let secret = req.cookies._csrfSecret;
  const isProd = process.env.NODE_ENV === 'production';
  if (!secret) {
    secret = crypto.randomBytes(32).toString('hex');
    res.cookie('_csrfSecret', secret, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax',
      maxAge: 24 * 60 * 60 * 1000
    });
  }
  return crypto.createHmac('sha256', process.env.JWT_SECRET || 'resto_csrf_secret').update(secret).digest('hex');
};

const csrfProtection = (req, res, next) => {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd && process.env.DISABLE_CSRF === 'true') {
    req.csrfToken = () => 'dev-csrf-token-bypass';
    return next();
  }

  req.csrfToken = () => generateCsrfToken(req, res);

  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  if (req.path.startsWith('/api/webhooks')) {
    return next();
  }

  const secret = req.cookies._csrfSecret;
  const headerToken = req.headers['x-csrf-token'] || req.headers['x-xsrf-token'];

  if (!secret || !headerToken) {
    return res.status(403).json({ success: false, code: 'EBADCSRFTOKEN', message: 'Invalid or missing CSRF token' });
  }

  const expectedToken = crypto.createHmac('sha256', process.env.JWT_SECRET || 'resto_csrf_secret').update(secret).digest('hex');

  try {
    if (headerToken.length !== expectedToken.length || !crypto.timingSafeEqual(Buffer.from(headerToken), Buffer.from(expectedToken))) {
      return res.status(403).json({ success: false, code: 'EBADCSRFTOKEN', message: 'Invalid CSRF token' });
    }
  } catch (err) {
    return res.status(403).json({ success: false, code: 'EBADCSRFTOKEN', message: 'Invalid CSRF token' });
  }

  next();
};

const handleCsrfToken = (req, res) => {
  res.json({ csrfToken: req.csrfToken() });
};

app.get('/api/csrf-token', csrfProtection, handleCsrfToken);
app.get('/csrf-token', csrfProtection, handleCsrfToken);

app.use('/api', csrfProtection);


// Attach io to requests
app.use((req, res, next) => { req.io = io; next(); });


const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000,
  message: { success: false, message: 'Too many requests, please try again later.' }
});

app.use('/api/', apiLimiter);

// Routes (login & register have targeted rate limiters inside routes/auth.js)
app.use('/api/auth', require('./routes/auth'));
app.use('/api/restaurants', require('./routes/restaurants'));
app.use('/api/menu', require('./routes/menu'));
app.use('/api/tables', require('./routes/tables'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/staff', require('./routes/staff'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/expenses', require('./routes/expenseRoutes'));
app.use('/api/customers', require('./routes/customers'));
app.use('/api/inventory', require('./routes/inventory'));
app.use('/api/coupons', require('./routes/coupon'));
app.use('/api/plans', require('./routes/planRoutes'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/marketing', require('./routes/marketing'));
app.use('/api/upload', require('./routes/upload'));

const { protect, authorize } = require('./middleware/auth');
app.get('/api/debug', protect, authorize('superadmin'), async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ success: false, message: 'Resource not found' });
  }
  const User = require('./models/User');
  const Restaurant = require('./models/Restaurant');
  const owner = await User.findOne({ email: 'owner@demo.com' });
  const branches = await Restaurant.find();
  res.json({ owner: owner ? owner.accessibleBranches : null, branches: branches.map(b => ({id: b._id, name: b.name, hqId: b.hqId, slug: b.slug})) });
});







// Health check
app.get('/api/health', (req, res) => {
  if (!isDatabaseReady || mongoose.connection.readyState !== 1) {
    return res.status(503).json({ status: 'unavailable', database: 'disconnected', payment: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET), paymentMode: process.env.RAZORPAY_MODE || 'test', timestamp: new Date() });
  }
  res.json({ status: 'ok', database: 'connected', payment: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET), paymentMode: process.env.RAZORPAY_MODE || 'test', timestamp: new Date() });
});

// Socket.IO
const cookie = require('cookie');
io.use(async (socket, next) => {
  let token = socket.handshake.auth?.token;
  if (!token && socket.handshake.headers.cookie) {
    const parsedCookies = cookie.parse(socket.handshake.headers.cookie);
    token = parsedCookies.token;
  }
  if (token) {
    try {
      const jwt = require('jsonwebtoken');
      const User = require('./models/User');
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      // FIXED MEMORY LEAK: Load lean object and store primitives
      const userDoc = await User.findById(decoded.id).select('role restaurantId accessibleBranches').lean();
      if (userDoc) {
        socket.user = {
          _id: userDoc._id.toString(),
          role: userDoc.role,
          restaurantId: userDoc.restaurantId ? userDoc.restaurantId.toString() : null,
          accessibleBranches: userDoc.accessibleBranches ? userDoc.accessibleBranches.map(id => id.toString()) : []
        };
      }
    } catch (e) {
      // invalid token
    }
  }
  next();
});

io.on('connection', (socket) => {
  console.log(`🔌 Socket connected: ${socket.id}`);
  
  socket.on('joinRestaurant', (restaurantId) => {
    if (!restaurantId) return;

    // Leave any previously joined restaurant rooms to prevent room leakage across branches
    socket.rooms.forEach(room => {
      if (room.startsWith('restaurant_')) {
        socket.leave(room);
      }
    });

    if (socket.user) {
      const u = socket.user;
      if (
        u.role === 'superadmin' || 
        (u.restaurantId && u.restaurantId === restaurantId) ||
        (u.accessibleBranches && u.accessibleBranches.includes(restaurantId))
      ) {
        socket.join(`restaurant_${restaurantId}`);
        console.log(`📡 Auth Socket ${socket.id} joined private restaurant_${restaurantId}`);
      } else {
        console.log(`❌ Socket ${socket.id} unauthorized for restaurant_${restaurantId}`);
      }
    } else {
      socket.join(`restaurant_${restaurantId}_public`);
      console.log(`📡 Public Socket ${socket.id} joined public restaurant_${restaurantId}_public`);
    }
  });

  socket.on('leaveRestaurant', (restaurantId) => {
    if (restaurantId) {
      socket.leave(`restaurant_${restaurantId}`);
      socket.leave(`restaurant_${restaurantId}_public`);
      console.log(`🚪 Socket ${socket.id} left restaurant_${restaurantId}`);
    }
  });

  socket.on('joinKitchen', (userId) => {
    if (!userId) return;

    // Leave existing kitchen rooms before joining new one
    socket.rooms.forEach(room => {
      if (room.startsWith('kitchen_')) {
        socket.leave(room);
      }
    });

    if (socket.user && (socket.user._id === userId || socket.user.role === 'superadmin' || socket.user.role === 'owner')) {
      socket.join(`kitchen_${userId}`);
      console.log(`🍳 Socket ${socket.id} joined kitchen_${userId}`);
    }
  });

  socket.on('leaveKitchen', (userId) => {
    if (userId) {
      socket.leave(`kitchen_${userId}`);
      console.log(`🚪 Socket ${socket.id} left kitchen_${userId}`);
    }
  });

  socket.on('disconnecting', () => {
    socket.rooms.forEach(room => {
      if (room !== socket.id) {
        socket.leave(room);
      }
    });
  });

  socket.on('disconnect', () => {
    console.log(`❌ Socket disconnected: ${socket.id}`);
    socket.removeAllListeners();
    socket.user = null;
  });
});

// Unknown API route handler (returns clean JSON instead of HTML)
app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: `API endpoint not found: ${req.method} ${req.originalUrl}` });
});

// Error handling
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`\n🚀 Restaurant OS Backend running on port ${PORT}`);
  console.log(`📡 Socket.IO ready`);
  console.log(`🌐 API: http://localhost:${PORT}/api\n`);
});
