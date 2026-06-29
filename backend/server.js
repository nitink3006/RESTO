const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const connectDB = require('./config/db');
const seedDemoData = require('./utils/seedDemo');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }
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
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Attach io to requests
app.use((req, res, next) => { req.io = io; next(); });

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

app.get('/api/debug', async (req, res) => {
  const User = require('./models/User');
  const Restaurant = require('./models/Restaurant');
  const owner = await User.findOne({ email: 'owner@demo.com' });
  const branches = await Restaurant.find();
  res.json({ owner: owner ? owner.accessibleBranches : null, branches: branches.map(b => ({id: b._id, name: b.name, hqId: b.hqId, slug: b.slug})) });
});







// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// Socket.IO
io.on('connection', (socket) => {
  console.log(`🔌 Socket connected: ${socket.id}`);
  
  socket.on('joinRestaurant', (restaurantId) => {
    socket.join(`restaurant_${restaurantId}`);
    console.log(`📡 Socket ${socket.id} joined restaurant_${restaurantId}`);
  });

  socket.on('joinKitchen', (userId) => {
    socket.join(`kitchen_${userId}`);
    console.log(`🍳 Socket ${socket.id} joined kitchen_${userId}`);
  });

  socket.on('disconnect', () => {
    console.log(`❌ Socket disconnected: ${socket.id}`);
  });
});

// Error handling
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Server Error' });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`\n🚀 Restaurant OS Backend running on port ${PORT}`);
  console.log(`📡 Socket.IO ready`);
  console.log(`🌐 API: http://localhost:${PORT}/api\n`);
});
