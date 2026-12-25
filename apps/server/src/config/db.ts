import mongoose from 'mongoose';
import { env } from './env';

export const connectDB = async (retries = 5) => {
  if (!env.MONGODB_URI) {
    console.error('❌ MONGODB_URI missing in .env');
    process.exit(1);
  }
  console.log('Connecting to MongoDB');

  mongoose.connection.on('error', () => console.error('MongoDB connection error'));
  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));
  mongoose.connection.on('reconnected', () => console.log('MongoDB reconnected'));
  mongoose.connection.on('close', () => console.warn('MongoDB connection closed'));

  for (let i = 1; i <= retries; i++) {
    try {
      const conn = await mongoose.connect(env.MONGODB_URI, {
        ...(env.NODE_ENV === 'production' ? { tls: true, tlsAllowInvalidCertificates: false, tlsAllowInvalidHostnames: false } : {}),
        serverSelectionTimeoutMS: 15000,
        socketTimeoutMS: 30000,
        connectTimeoutMS: 10000,
        maxPoolSize: 20,
        minPoolSize: 5,
        maxIdleTimeMS: 30000,
        retryWrites: true,
        retryReads: true,
        heartbeatFrequencyMS: 10000,
      });
      console.log('MongoDB connected');
      return conn;
    } catch (err: any) {
      console.error('MongoDB connection failed, attempt', i);
      if (i === retries) {
        process.exit(1);
      }
      await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
};