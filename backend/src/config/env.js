// Reads and validates all environment variables once, so the app fails fast on bad config.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '../../..');
const backendRoot = path.resolve(here, '../..');

// The .env file lives in the project root. Variables that are already set are not overwritten.
dotenv.config({ path: path.join(projectRoot, '.env'), quiet: true });

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}

// The master key comes from a secret file (Docker and local setup) or an environment variable.
function loadMasterKey() {
  const file = process.env.MASTER_KEY_FILE;
  const hex = file ? fs.readFileSync(path.resolve(projectRoot, file), 'utf8').trim() : required('MASTER_KEY');
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new Error('Master key must be 64 hex characters (32 bytes).');
  return Buffer.from(hex, 'hex');
}

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.');

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/spiderforms',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  masterKey: loadMasterKey(),
  uploadDir: path.resolve(backendRoot, process.env.UPLOAD_DIR || 'uploads'),
  adminId: process.env.ADMIN_ID,
  adminPassword: process.env.ADMIN_PASSWORD,
  seedPassword: process.env.SEED_PASSWORD,
  timeZone: process.env.TIME_ZONE || 'Asia/Kolkata',
  isTest: process.env.NODE_ENV === 'test',
};
