// End-to-end API tests against a real (temporary) MongoDB server.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';

// Test-only configuration, generated fresh on every run.
const uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'spiderforms-test-'));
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
const PASSWORD = crypto.randomBytes(12).toString('hex');
const PDF = Buffer.from('%PDF-1.4\nCONFIDENTIAL-MARKER\n%%EOF');

let mongo, server, base, mongoose;
const tokens = {};
const ids = {};

async function api(method, url, { token, json, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + url, { method, headers, body: json ? JSON.stringify(json) : form });
  const type = res.headers.get('content-type') || '';
  const body = type.includes('application/json') ? await res.json() : Buffer.from(await res.arrayBuffer());
  return { status: res.status, body };
}

function multipart(fields = {}, files = []) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  for (const f of files) form.append(f.field, new Blob([f.data]), f.name);
  return form;
}

const login = async (loginId, password = PASSWORD) => (await api('POST', '/auth/login', { json: { loginId, password } })).body.token;

async function decide(token, applicationId, decision, { remarks = '', files = [] } = {}) {
  const current = await api('GET', `/applications/${applicationId}`, { token });
  const version = String(current.body.application?.__v ?? 0);
  return api('POST', `/applications/${applicationId}/decision`, { token, form: multipart({ decision, remarks, version }, files) });
}

before(async () => {
  mongo = await MongoMemoryServer.create();
  ({ default: mongoose } = await import('mongoose'));
  const { connectDatabase } = await import('../src/config/db.js');
  const { createApp } = await import('../src/app.js');
  const { ensureAdmin } = await import('../src/services/accounts.js');
  const { Application } = await import('../src/models/Application.js');
  await connectDatabase(mongo.getUri('test'));
  await Application.init(); // make sure unique indexes exist
  await ensureAdmin();
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server?.close();
  await mongoose?.disconnect();
  await mongo?.stop();
  await fs.rm(uploadDir, { recursive: true, force: true });
});

describe('accounts and roles', () => {
  test('admin creates offices; duplicates are refused', async () => {
    tokens.admin = await login('admin', process.env.ADMIN_PASSWORD);
    assert.ok(tokens.admin);
    for (const [key, name, officeType] of [
      ['cse', 'Computer Science', 'department'],
      ['civil', 'Civil Engineering', 'department'],
      ['hostel', 'Hostel Office', 'office'],
      ['scholarship', 'Scholarship Office', 'office'],
    ]) {
      const res = await api('POST', '/offices', { token: tokens.admin, json: { name, loginId: key, officeType, password: PASSWORD } });
      assert.equal(res.status, 201);
      ids[key] = res.body.office.id;
      tokens[key] = await login(key);
    }
    const dup = await api('POST', '/offices', { token: tokens.admin, json: { name: 'hostel office', loginId: 'hostel2', officeType: 'office', password: PASSWORD } });
    assert.equal(dup.status, 409);
  });

  test('students sign up with a valid NIT-T roll number (auto-extracts dept and year)', async () => {
    const signup = (rollNumber) =>
      api('POST', '/auth/signup', { json: { name: 'Test Student', rollNumber, password: PASSWORD } });
    assert.equal((await signup('12345')).status, 400);
    assert.equal((await signup('106225001')).status, 400); // 4th digit must be 1
    assert.equal((await signup('999125001')).status, 400); // unknown dept code
    assert.equal((await signup('106122001')).status, 400); // graduated in 2026
    assert.equal((await signup('106127001')).status, 400); // future admission year

    const first = await signup('106125001');
    assert.equal(first.status, 201);
    assert.equal(first.body.user.role, 'student');
    assert.equal(first.body.user.year, 2);
    assert.equal(first.body.user.department, 'Computer Science');
    assert.equal(first.body.user.passwordHash, undefined);
    tokens.alice = first.body.token;

    const second = await signup('101126002');
    assert.equal(second.status, 201);
    assert.equal(second.body.user.year, 1);
    assert.equal(second.body.user.department, 'Civil Engineering');
    tokens.bob = second.body.token;

    assert.equal((await signup('106125001')).status, 409);
  });

  test('form templates are available to offices only', async () => {
    assert.equal((await api('GET', '/forms/templates', { token: tokens.alice })).status, 403);
    const res = await api('GET', '/forms/templates', { token: tokens.scholarship });
    assert.equal(res.status, 200);
    assert.equal(res.body.templates.length, 7);
    assert.ok(res.body.templates.some((t) => t.id === 'exam_compensation'));
  });

  test('role and token checks', async () => {
    assert.equal((await api('GET', '/offices')).status, 401);
    assert.equal((await api('GET', '/offices', { token: 'garbage' })).status, 401);
    assert.equal((await api('GET', '/offices', { token: tokens.alice })).status, 403);
    assert.equal((await api('POST', '/forms', { token: tokens.alice, json: {} })).status, 403);
    assert.equal((await api('GET', '/analytics', { token: tokens.alice })).status, 403);
    const injection = await api('POST', '/auth/login', { json: { loginId: { $ne: null }, password: PASSWORD } });
    assert.equal(injection.status, 400);
  });
});

describe('forms, workflow and documents', () => {
  test('office issues a targeted multi-stage form', async () => {
    const res = await api('POST', '/forms', {
      token: tokens.scholarship,
      json: {
        title: 'Bonafide Certificate',
        fields: [
          { label: 'Purpose', type: 'short_text', required: true },
          { label: 'ID card', type: 'file', required: true },
        ],
        audience: { departments: [ids.cse], years: [2] },
        workflow: [{ type: 'student_department' }, { type: 'office', office: ids.hostel }, { type: 'office', office: ids.scholarship }],
      },
    });
    assert.equal(res.status, 201);
    ids.form = res.body.form._id;
    [ids.purpose, ids.file] = res.body.form.fields.map((f) => f.key);
  });

  test('only the target audience sees and submits it', async () => {
    assert.equal((await api('GET', '/forms', { token: tokens.alice })).body.forms.length, 1);
    assert.equal((await api('GET', '/forms', { token: tokens.bob })).body.forms.length, 0);
    assert.equal((await api('GET', `/forms/${ids.form}`, { token: tokens.bob })).status, 404);
    const res = await api('POST', `/forms/${ids.form}/applications`, { token: tokens.bob, form: multipart({ answers: '{}' }) });
    assert.equal(res.status, 404);
  });

  test('invalid files and missing answers are refused', async () => {
    const send = (answers, files) =>
      api('POST', `/forms/${ids.form}/applications`, { token: tokens.alice, form: multipart({ answers: JSON.stringify(answers) }, files) });
    const answers = { [ids.purpose]: 'Bank loan' };
    assert.equal((await send(answers, [])).status, 400);
    assert.equal((await send({}, [{ field: ids.file, name: 'a.pdf', data: PDF }])).status, 400);
    assert.equal((await send(answers, [{ field: ids.file, name: 'a.exe', data: PDF }])).status, 400);
    assert.equal((await send(answers, [{ field: ids.file, name: 'fake.pdf', data: Buffer.from('not a pdf') }])).status, 400);
    const big = Buffer.concat([PDF, Buffer.alloc(5 * 1024 * 1024)]);
    assert.equal((await send(answers, [{ field: ids.file, name: 'big.pdf', data: big }])).status, 400);
    assert.deepEqual(await fs.readdir(uploadDir), []);
  });

  test('a valid submission is stored encrypted, once', async () => {
    const make = () =>
      api('POST', `/forms/${ids.form}/applications`, {
        token: tokens.alice,
        form: multipart({ answers: JSON.stringify({ [ids.purpose]: 'Bank loan' }) }, [{ field: ids.file, name: 'id.pdf', data: PDF }]),
      });
    const [a, b] = await Promise.all([make(), make()]);
    assert.deepEqual([a.status, b.status].sort(), [201, 409]);
    ids.application = (a.status === 201 ? a : b).body.id;

    const files = await fs.readdir(uploadDir);
    assert.equal(files.length, 1);
    const stored = await fs.readFile(path.join(uploadDir, files[0]));
    assert.equal(stored.includes(Buffer.from('CONFIDENTIAL-MARKER')), false);
  });

  test('documents are visible only to those entitled', async () => {
    const detail = await api('GET', `/applications/${ids.application}`, { token: tokens.alice });
    ids.document = detail.body.documents[0]._id;
    assert.equal(detail.body.documents[0].encryption, undefined);
    assert.equal(detail.body.documents[0].storageName, undefined);

    const get = (token) => api('GET', `/documents/${ids.document}/download`, { token });
    assert.deepEqual((await get(tokens.alice)).body, PDF);
    assert.equal((await get(tokens.cse)).status, 200); // current stage
    assert.equal((await get(tokens.scholarship)).status, 200); // issuer
    assert.equal((await get(tokens.hostel)).status, 404); // not reached yet
    assert.equal((await get(tokens.civil)).status, 404);
    assert.equal((await get(tokens.bob)).status, 404);
    assert.equal((await get(tokens.admin)).status, 403);
    assert.equal((await get()).status, 401);
  });

  test('stages must be processed in order', async () => {
    assert.equal((await decide(tokens.scholarship, ids.application, 'approve')).status, 403);
    assert.equal((await decide(tokens.hostel, ids.application, 'approve')).status, 404);
    assert.equal((await decide(tokens.cse, ids.application, 'reject')).status, 400); // remarks needed
    const early = await decide(tokens.cse, ids.application, 'approve', { files: [{ field: 'outcome', name: 'x.pdf', data: PDF }] });
    assert.equal(early.status, 400);
    assert.equal((await decide(tokens.cse, ids.application, 'approve')).status, 200);
    assert.equal((await decide(tokens.cse, ids.application, 'approve')).status, 403);
  });

  test('correction returns to the same stage and keeps history', async () => {
    const asked = await decide(tokens.hostel, ids.application, 'request_correction', { remarks: 'Upload a clearer ID' });
    assert.equal(asked.body.status, 'correction_requested');

    const res = await api('PUT', `/applications/${ids.application}`, {
      token: tokens.alice,
      form: multipart({ answers: JSON.stringify({ [ids.purpose]: 'Education loan' }) }, [{ field: ids.file, name: 'id2.pdf', data: PDF }]),
    });
    assert.equal(res.status, 200);

    const { application, documents } = (await api('GET', `/applications/${ids.application}`, { token: tokens.alice })).body;
    assert.equal(application.currentStage, 1);
    assert.equal(application.status, 'in_review');
    assert.equal(application.history.at(-1).previousAnswers[0].value, 'Bank loan');
    assert.equal(documents.filter((d) => d.superseded).length, 1);
  });

  test('a stale decision is refused', async () => {
    const res = await api('POST', `/applications/${ids.application}/decision`, {
      token: tokens.hostel,
      form: multipart({ decision: 'approve', version: '0' }),
    });
    assert.equal(res.status, 409);
  });

  test('final approval completes the application with a result document', async () => {
    await decide(tokens.hostel, ids.application, 'approve');
    const done = await decide(tokens.scholarship, ids.application, 'approve', {
      remarks: 'Certificate attached',
      files: [{ field: 'outcome', name: 'certificate.pdf', data: PDF }],
    });
    assert.equal(done.body.status, 'completed');

    const { application, documents } = (await api('GET', `/applications/${ids.application}`, { token: tokens.alice })).body;
    assert.ok(application.completedAt);
    assert.equal(application.activeKey, undefined);
    assert.deepEqual(
      application.history.map((h) => h.action),
      ['submitted', 'approved', 'correction_requested', 'resubmitted', 'approved', 'approved', 'completed']
    );
    assert.equal(documents.filter((d) => d.kind === 'outcome').length, 1);
  });

  test('direct processing and rejection', async () => {
    const form = await api('POST', '/forms', {
      token: tokens.hostel,
      json: { title: 'Room change', fields: [{ label: 'Reason', type: 'long_text', required: true }], workflow: [] },
    });
    const { _id, fields } = form.body.form;
    assert.equal(form.body.form.workflow.length, 1);
    const sent = await api('POST', `/forms/${_id}/applications`, {
      token: tokens.bob,
      form: multipart({ answers: JSON.stringify({ [fields[0].key]: 'Noise' }) }),
    });
    const result = await decide(tokens.hostel, sent.body.id, 'reject', { remarks: 'No rooms free' });
    assert.equal(result.body.status, 'rejected');
    assert.equal((await api('PUT', `/applications/${sent.body.id}`, { token: tokens.bob, form: multipart({}) })).status, 409);

    // Submitted forms are locked, and other offices cannot touch them.
    assert.equal((await api('PUT', `/forms/${_id}`, { token: tokens.hostel, json: {} })).status, 409);
    assert.equal((await api('DELETE', `/forms/${_id}`, { token: tokens.hostel })).status, 409);
    assert.equal((await api('GET', `/forms/${_id}/applications`, { token: tokens.cse })).status, 404);
    ids.roomForm = _id;
  });
});

describe('analytics and account removal', () => {
  test('analytics reflect the stored applications', async () => {
    const { body } = await api('GET', '/analytics', { token: tokens.admin });
    assert.equal(body.totals.submitted, 2);
    assert.equal(body.totals.completed, 1);
    assert.equal(body.totals.rejected, 1);
    assert.deepEqual(body.completedByForm, [{ name: 'Bonafide Certificate', count: 1 }]);
    assert.equal(body.trend.at(-1).submitted, 2);
    assert.equal(body.trend.at(-1).completed, 1);
    const civil = await api('GET', '/analytics', { token: tokens.civil });
    assert.equal(civil.body.totals.submitted, 0);
  });

  test('removal is blocked while in use, then disables login and tokens', async () => {
    const blocked = await api('DELETE', `/offices/${ids.hostel}`, { token: tokens.admin });
    assert.equal(blocked.status, 409);
    await api('PATCH', `/forms/${ids.form}/settings`, { token: tokens.scholarship, json: { status: 'closed' } });
    await api('PATCH', `/forms/${ids.roomForm}/settings`, { token: tokens.hostel, json: { status: 'closed' } });
    assert.equal((await api('DELETE', `/offices/${ids.hostel}`, { token: tokens.admin })).status, 200);
    assert.equal((await api('GET', '/forms', { token: tokens.hostel })).status, 401);
    assert.equal(await login('hostel'), undefined);
  });
});
