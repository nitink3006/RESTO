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

const connectDB = require('./config/db');
const seedDemoData = require('./utils/seedDemo');
const { initCronJobs } = require('./jobs/cronJobs');

// Initialize background jobs
initCronJobs();


const allowedOrigins = [process.env.FRONTEND_URL, 'http://localhost:5173'].filter(Boolean);
const corsOptions = {
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  credentials: true
};

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: corsOptions
});

// Connect Database & Seed Demo Data
connectDB().then(async () => {
  await seedDemoData().catch(err => console.log('Seed skipped:', err.message));
  
  // Initialize the demo restaurant with the specific requested slug
  try {
    const Restaurant = require('./models/Restaurant');
    const demoResto = await Restaurant.findOne({ name: 'The Spice Kitchen' });
    if (demoResto) {
       demoResto.slug = 'the-spice-kitchen';
       await demoResto.save();
    }
    
    // Backfill missing createdBy on old orders with an actual Waiter
    const User = require('./models/User');
    const Order = require('./models/Order');
    const waiter = await User.findOne({ role: 'waiter' }) || await User.findOne({ role: 'staff' });
    if (waiter) {
      await Order.updateMany({}, { $set: { createdBy: waiter._id } });
      console.log('Orders updated with Waiter:', waiter.name);
    }
  } catch (e) {
    console.error('Startup tasks failed:', e.message);
  }
});

// Middleware
app.use(cors(corsOptions));
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
const mongoSanitize = require('express-mongo-sanitize');
app.use(mongoSanitize());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const csrf = require('csurf');
const csrfProtection = (req, res, next) => {
  if (process.env.NODE_ENV !== 'production' && process.env.DISABLE_CSRF === 'true') {
    // Generate a dummy token in dev so frontend doesn't crash if it expects one
    req.csrfToken = () => 'dev-csrf-token-bypass';
    return next();
  }
  return csrf({ 
    cookie: { 
      httpOnly: true, 
      secure: true, 
      sameSite: 'none'
    } 
  })(req, res, next);
};

app.get('/api/csrf-token', csrfProtection, (req, res) => {
  res.json({ csrfToken: req.csrfToken() });
});

app.use('/api', csrfProtection);


// Attach io to requests
app.use((req, res, next) => { req.io = io; next(); });


const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000,
  message: { success: false, message: 'Too many requests, please try again later.' }
});

const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20,
  message: { success: false, message: 'Too many authentication attempts, please try again later.' }
});

app.use('/api/', apiLimiter);
app.use('/api/auth', authLimiter);

// Routes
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
  const User = require('./models/User');
  const Restaurant = require('./models/Restaurant');
  const owner = await User.findOne({ email: 'owner@demo.com' });
  const branches = await Restaurant.find();
  res.json({ owner: owner ? owner.accessibleBranches : null, branches: branches.map(b => ({id: b._id, name: b.name, hqId: b.hqId, slug: b.slug})) });
});







// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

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

  socket.on('joinKitchen', (userId) => {
    if (socket.user && (socket.user._id === userId || socket.user.role === 'superadmin' || socket.user.role === 'owner')) {
      socket.join(`kitchen_${userId}`);
      console.log(`🍳 Socket ${socket.id} joined kitchen_${userId}`);
    }
  });

  socket.on('disconnect', () => {
    console.log(`❌ Socket disconnected: ${socket.id}`);
    // Clear user reference to prevent memory leaks
    socket.user = null;
  });
});

// Error handling
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`\n🚀 Restaurant OS Backend running on port ${PORT}`);
  console.log(`📡 Socket.IO ready`);
  console.log(`🌐 API: http://localhost:${PORT}/api\n`);
});
