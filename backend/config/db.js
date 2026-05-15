const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod = null;

const connectDB = async () => {
  try {
    // Set global options to prevent long buffering
    mongoose.set('bufferCommands', true); 
    mongoose.set('bufferTimeoutMS', 30000); // Increase to 30s to allow in-memory binary download
    
    // Try connecting to local MongoDB with a short timeout
    console.log('🔄 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });
    console.log(`✅ MongoDB Connected: ${mongoose.connection.host}`);
  } catch (error) {
    console.log('⚠️  Local MongoDB not available or connection timed out.');
    console.log('🚀 Starting In-Memory database for demo purposes...');
    try {
      // Disable buffering for in-memory to catch errors immediately
      mongoose.set('bufferCommands', false);
      
      console.log('📦 Downloading/Starting MongoDB binary (this may take a minute)...');
      mongod = await MongoMemoryServer.create({
        instance: { 
          dbName: 'resto_os_demo',
          storageEngine: 'ephemeralForTest' // More stable for Windows in-memory
        },
        binary: {
          version: '7.0.3' // Updated for Debian 12 (Render) compatibility
        }
      });
      
      const uri = mongod.getUri();
      await mongoose.connect(uri);
      
      // Re-enable buffering once connected
      mongoose.set('bufferCommands', true);
      
      console.log(`✅ In-Memory MongoDB Started: ${uri}`);
      console.log('   ⚠️  NOTE: Data will be LOST when the server restarts.');
    } catch (memError) {
      console.error(`❌ Critical: Failed to start in-memory MongoDB: ${memError.message}`);
      console.log('💡 TIP: If this persists, please install MongoDB locally or use an Atlas URI in .env');
      process.exit(1);
    }
  }
};

module.exports = connectDB;
