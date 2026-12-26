// Password hashing, token creation and first-run admin creation.
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ROLES } from '../constants.js';
import { User } from '../models/User.js';

export const hashPassword = (plain) => bcrypt.hash(plain, env.isTest ? 4 : 12);
export const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash);

export const createToken = (user) =>
  jwt.sign({ sub: String(user._id) }, env.jwtSecret, { algorithm: 'HS256', expiresIn: env.jwtExpiresIn });

// Only these fields ever leave the server.
export const publicUser = (user) => ({
  id: String(user._id),
  role: user.role,
  loginId: user.loginId,
  name: user.name,
  year: user.year,
  department: user.department?.name,
  departmentId: user.department?._id ? String(user.department._id) : undefined,
  officeType: user.officeType,
});

export async function ensureAdmin() {
  if (await User.exists({ role: ROLES.ADMIN })) return;
  if (!env.adminId || !env.adminPassword || env.adminPassword.length < 8) {
    console.warn('No admin account exists. Set ADMIN_ID and ADMIN_PASSWORD (8+ characters) and restart.');
    return;
  }
  await User.create({
    role: ROLES.ADMIN,
    loginId: env.adminId.trim().toLowerCase(),
    name: 'Administrator',
    passwordHash: await hashPassword(env.adminPassword),
  });
  console.log('Admin account created.');
}
