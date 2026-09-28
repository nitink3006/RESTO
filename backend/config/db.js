const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    // Disable buffering in production to fail fast if DB disconnects
    mongoose.set('bufferCommands', false);
    
    console.log('🔄 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 15000,
      connectTimeoutMS: 15000,
    });
    console.log(`✅ MongoDB Connected: ${mongoose.connection.host}`);
  } catch (error) {
    console.error(`❌ Critical: Failed to connect to MongoDB: ${error.message}`);
    console.log('💡 TIP: Please ensure MongoDB is running or MONGODB_URI is correct in .env.');
    // Hard-crash the Node process on DB failure to prevent data loss.
    // Docker / PM2 will automatically restart the process when the DB recovers.
    process.exit(1);
  }
};

module.exports = connectDB;

