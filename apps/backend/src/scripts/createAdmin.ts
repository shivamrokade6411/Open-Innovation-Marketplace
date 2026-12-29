/*
 * Purpose: Secure administrative CLI script to provision an admin user.
 * Usage: ADMIN_EMAIL=admin@yourdomain.com ADMIN_PASSWORD='StrongPassword!' ADMIN_NAME='Admin' tsx src/scripts/createAdmin.ts
 */

import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

import mongoose from 'mongoose';
import { connectDatabase } from '../config/database';
import { User } from '../models/User.model';

async function main(): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || 'Platform Admin';

  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required.');
  }
  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters long.');
  }

  await connectDatabase();

  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`Admin account already exists for ${email}. Updating role to admin and activating.`);
    existing.role = 'admin';
    existing.isVerified = true;
    existing.isActive = true;
    existing.passwordHash = password;
    await existing.save();
  } else {
    await User.create({
      name,
      email,
      passwordHash: password,
      role: 'admin',
      isVerified: true,
      isActive: true,
      refreshTokens: []
    });
    console.log(`Created admin account for ${email}.`);
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Failed to provision admin account:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
