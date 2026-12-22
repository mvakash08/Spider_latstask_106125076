import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { ensureAdmin } from './services/accounts.js';
import { ensureDefaults } from './services/defaults.js';

try {
  await connectDatabase(env.mongoUri);
  await ensureAdmin();
  await ensureDefaults();
  createApp().listen(env.port, () => console.log(`SpiderForms API listening on port ${env.port}`));
} catch (error) {
  console.error('Failed to start:', error.message);
  process.exit(1);
}
