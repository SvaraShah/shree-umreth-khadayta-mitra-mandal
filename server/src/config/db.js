import mongoose from 'mongoose';
import { env } from './env.js';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersRegistered = false;
let lastConnectionError = null;

const registerConnectionListeners = () => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    lastConnectionError = null;
    console.info('[DB] MongoDB connected successfully');
  });

  mongoose.connection.on('error', (err) => {
    lastConnectionError = err.message;
    console.error(`[DB] MongoDB connection error: ${err.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[DB] MongoDB disconnected');
  });
};

export const getDatabaseStatus = () => {
  if (!env.mongodbUri) {
    return 'not_configured';
  }

  const state = READY_STATE_LABELS[mongoose.connection.readyState] || 'unknown';
  if (state === 'disconnected' && lastConnectionError) {
    return 'error';
  }
  return state;
};

export const connectDatabase = async () => {
  if (!env.mongodbUri) {
    console.warn(
      '[DB] MONGODB_URI is not configured in server/.env. Server running without database connection.'
    );
    return { connected: false, status: 'not_configured' };
  }

  registerConnectionListeners();

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 10000,
      family: 4,
    });
    return { connected: true, status: 'connected' };
  } catch (error) {
    lastConnectionError = error.message;
    console.error(`[DB] Failed to connect to MongoDB: ${error.message}`);
    return { connected: false, status: 'error', error: error.message };
  }
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};
