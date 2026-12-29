/*
 * Purpose: MongoDB connection bootstrap.
 */

import mongoose from 'mongoose';

export async function connectDatabase(): Promise<void> {
  const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/oim';
  const isProduction = process.env.NODE_ENV === 'production';

  await mongoose.connect(uri, {
    autoIndex: !isProduction,
    serverSelectionTimeoutMS: 10000
  });
}
