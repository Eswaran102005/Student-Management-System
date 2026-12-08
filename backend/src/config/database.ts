import mongoose from 'mongoose';
import env from './environment';

let dbConnectionPromise: Promise<typeof mongoose> | null = null;
let isDbReady = false;
let listenersRegistered = false;

export const connectDatabase = async (): Promise<typeof mongoose> => {
  try {
    const mongoUri = env.databaseUrl;
    if (!mongoUri) {
      throw new Error('DATABASE_URL is not defined in environment variables');
    }

    if (!listenersRegistered) {
      listenersRegistered = true;

      mongoose.connection.on('connected', () => {
        isDbReady = true;
        console.log(' Mongoose connected to MongoDB Atlas (eduattend)');
      });

      mongoose.connection.on('error', (err) => {
        console.error(' Mongoose connection error:', err);
      });

      mongoose.connection.on('disconnected', () => {
        isDbReady = false;
        console.warn('⚠️ Mongoose disconnected from MongoDB Atlas');
      });
    }

    // Connection Pool Configuration tuned for 5,000 Concurrent Virtual Users
    // 20 API Tasks x 75 maxPoolSize = 1,500 connections (safely matching M40 cluster limits)
    const conn = await mongoose.connect(mongoUri, {
      minPoolSize: parseInt(process.env.MONGO_MIN_POOL_SIZE || '10', 10),
      maxPoolSize: parseInt(process.env.MONGO_MAX_POOL_SIZE || '75', 10),
      maxIdleTimeMS: 30000,
      waitQueueTimeoutMS: 5000,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      autoIndex: process.env.NODE_ENV !== 'production', // Don't auto-index in high-scale prod to prevent lockups
    });

    isDbReady = true;
    return conn;
  } catch (error) {
    isDbReady = false;
    console.error('❌ Failed to connect to MongoDB Atlas:', error);
    throw error;
  }
};

export const startDatabaseConnection = (): Promise<typeof mongoose> => {
  if (!dbConnectionPromise) {
    isDbReady = false;
    dbConnectionPromise = connectDatabase().catch((err) => {
      dbConnectionPromise = null;
      throw err;
    });
  }
  return dbConnectionPromise;
};

export const waitForDatabaseReady = async (): Promise<void> => {
  if (isDbReady || mongoose.connection.readyState === 1 || !dbConnectionPromise) {
    return;
  }
  await dbConnectionPromise;
};

export const disconnectDatabase = async (): Promise<void> => {
  await mongoose.disconnect();
};

export const getDatabaseStats = async () => {
  if (mongoose.connection.readyState !== 1) {
    return { status: 'DISCONNECTED', connections: 0 };
  }
  const db = mongoose.connection.db;
  if (!db) {
    return { status: 'CONNECTED', readyState: 1 };
  }
  try {
    const admin = db.admin();
    const serverStatus = await admin.serverStatus();
    return {
      status: 'CONNECTED',
      connections: serverStatus.connections,
      opcounters: serverStatus.opcounters,
      uptime: serverStatus.uptime,
    };
  } catch {
    return { status: 'CONNECTED', readyState: 1 };
  }
};

export default connectDatabase;
