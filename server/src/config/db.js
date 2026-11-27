import mongoose from 'mongoose';

// Connects Mongoose to MongoDB. Throws if the URI is missing or the database can't be reached,
// so the server never starts in a half-working state.
export async function connectDB(uri) {
  if (!uri) throw new Error('MONGODB_URI is not set. Copy .env.example to .env and fill it in.');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}

// 'connected', 'connecting', 'disconnected'… used by the health check.
export function dbStatus() {
  return mongoose.STATES[mongoose.connection.readyState];
}
