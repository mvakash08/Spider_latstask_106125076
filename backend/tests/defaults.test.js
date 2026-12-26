// Verifies startup defaults (9 B.Tech departments, 4 offices, 7 predefined NIT-T forms) and idempotency.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';

const uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'spiderforms-defaults-'));
Object.assign(process.env, {
  NODE_ENV: 'test',
  ACADEMIC_YEAR_START: '2026',
  JWT_SECRET: crypto.randomBytes(32).toString('hex'),
  MASTER_KEY: crypto.randomBytes(32).toString('hex'),
  MASTER_KEY_FILE: '',
  UPLOAD_DIR: uploadDir,
  ADMIN_ID: 'admin',
  ADMIN_PASSWORD: crypto.randomBytes(12).toString('hex'),
  SEED_PASSWORD: crypto.randomBytes(12).toString('hex'),
});

let mongo, server, base, mongoose;

before(async () => {
  mongo = await MongoMemoryServer.create();
  ({ default: mongoose } = await import('mongoose'));
  const { connectDatabase } = await import('../src/config/db.js');
  const { createApp } = await import('../src/app.js');
  const { ensureAdmin } = await import('../src/services/accounts.js');
  const { ensureDefaults } = await import('../src/services/defaults.js');
  await connectDatabase(mongo.getUri('test-defaults'));
  await ensureAdmin();
  await ensureDefaults();
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server?.close();
  await mongoose?.disconnect();
  await mongo?.stop();
  await fs.rm(uploadDir, { recursive: true, force: true });
});

test('startup bootstraps 9 departments, 4 offices, and 10 open predefined forms (incl. Level 3 DAGs) idempotently', async () => {
  const { Form } = await import('../src/models/Form.js');
  const { User } = await import('../src/models/User.js');
  const { ensureDefaults } = await import('../src/services/defaults.js');

  const deptCount = await User.countDocuments({ role: 'office', officeType: 'department' });
  const officeCount = await User.countDocuments({ role: 'office', officeType: 'office' });
  const forms = await Form.find({});
  assert.equal(deptCount, 9);
  assert.equal(officeCount, 4);
  assert.equal(forms.length, 10);
  assert.ok(forms.every((f) => f.workflow && Array.isArray(f.workflow.nodes) && Array.isArray(f.workflow.edges)));
  assert.ok(forms.some((f) => f.title === 'Hostel Vacation / Leave Form'));
  assert.ok(forms.some((f) => f.title === 'Off-Campus Workshop & Late Event Approval'));
  assert.ok(forms.some((f) => f.title === 'Core Lab Equipment & Safety Access'));

  // Student signs up without picking department or year; 108124055 -> ECE, Year 3.
  const signup = await fetch(`${base}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'ECE Student', rollNumber: '108124055', password: 'Password123' }),
  });
  assert.equal(signup.status, 201);
  const { token, user } = await signup.json();
  assert.equal(user.department, 'Electronics and Communication Engineering');
  assert.equal(user.year, 3);
  assert.ok(user.departmentId);

  // Student sees all 10 predefined forms immediately.
  const listRes = await fetch(`${base}/forms`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(listRes.status, 200);
  const listBody = await listRes.json();
  assert.equal(listBody.forms.length, 10);

  // Deleting a form and re-running ensureDefaults does not restore it.
  await forms[0].deleteOne();
  await ensureDefaults();
  assert.equal(await Form.countDocuments({}), 9);
});

test('migrates legacy array-based workflows to DAG format on startup', async () => {
  const { Form } = await import('../src/models/Form.js');
  const { User } = await import('../src/models/User.js');
  const { ensureDefaults } = await import('../src/services/defaults.js');

  const hostel = await User.findOne({ loginId: 'hostel' });
  const inserted = await Form.collection.insertOne({
    title: 'Legacy Linear Form',
    issuer: hostel._id,
    fields: [{ key: 'q_1', label: 'Note', type: 'short_text', required: true, options: [] }],
    audience: { departments: [], years: [] },
    workflow: [{ type: 'student_department' }, { type: 'office', office: hostel._id }],
    allowMultiple: true,
    status: 'open',
  });
  await ensureDefaults();
  const migrated = await Form.findById(inserted.insertedId);
  assert.ok(Array.isArray(migrated.workflow.nodes));
  assert.equal(migrated.workflow.nodes.length, 4);
  assert.equal(migrated.workflow.edges.length, 3);
});
