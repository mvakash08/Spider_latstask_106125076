// OPTIONAL DEMO DATA. Everything created here is made up. Accounts, forms and
// applications are real database records built with the same workflow code as the
// app, with past timestamps so the dashboard and charts have something to show.
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { ROLES } from '../constants.js';
import { Application } from '../models/Application.js';
import { Form } from '../models/Form.js';
import { User } from '../models/User.js';
import { ensureAdmin, hashPassword } from '../services/accounts.js';
import { ensureDefaults } from '../services/defaults.js';
import { saveDocument } from '../services/documentService.js';
import { parseNittRollNumber } from '../services/rollNumber.js';
import { applyDecision, buildApplicationWorkflow, recordSubmission } from '../services/workflow.js';

const HOUR = 3600 * 1000;
const DEMO_PDF = Buffer.from('%PDF-1.4\n% SpiderForms demo document (not a real record)\n%%EOF\n');

const DEMO_ROLLS = [
  '106126001',
  '106125002',
  '108124003',
  '101123004',
  '107125005',
  '111124006',
  '102126007',
  '110123008',
  '114125009',
];

async function createDemoStudents(passwordHash) {
  const depts = await User.find({ role: ROLES.OFFICE, officeType: 'department', isActive: true }).lean();
  const byLogin = new Map(depts.map((d) => [d.loginId, d._id]));

  const students = [];
  for (const [i, roll] of DEMO_ROLLS.entries()) {
    const parsed = parseNittRollNumber(roll);
    const deptId = byLogin.get(parsed.department.loginId);
    if (!deptId) continue;
    students.push(
      await User.create({
        role: ROLES.STUDENT,
        loginId: parsed.rollNumber,
        name: `Demo Student ${i + 1}`,
        department: deptId,
        year: parsed.year,
        passwordHash,
      })
    );
  }
  return students;
}

const SAMPLE_VALUES = {
  short_text: 'Demo entry',
  long_text: 'Made-up details for the demonstration.',
  number: '2',
};

// Creates one application "daysAgo" days ago and applies the listed decisions in order.
async function createApplication({ form, student, daysAgo, decisions }) {
  let at = new Date(Date.now() - daysAgo * 24 * HOUR - 2 * HOUR);
  const answers = form.fields
    .filter((f) => f.type !== 'file')
    .map((f) => ({
      fieldKey: f.key,
      label: f.label,
      type: f.type,
      value:
        f.type === 'checkbox'
          ? [f.options[0]]
          : f.options[0] ?? (f.type === 'date' ? at.toISOString().slice(0, 10) : SAMPLE_VALUES[f.type]),
    }));

  const { stages, edges } = await buildApplicationWorkflow(form, student);
  const application = new Application({
    form: form._id,
    formTitle: form.title,
    issuer: form.issuer,
    student: student._id,
    answers,
    stages,
    edges,
    activeKey: form.allowMultiple ? undefined : `${form._id}:${student._id}`,
    submittedAt: at,
  });
  recordSubmission(application, student.name, at);

  for (const [index, decision] of decisions.entries()) {
    if (application.status !== 'in_review') break;
    const pending = application.stages.find((s) => s.status === 'pending');
    if (!pending) break;
    at = new Date(Math.min(Date.now(), at.getTime() + (5 + ((daysAgo + index * 7) % 30)) * HOUR));
    const actor = await User.findById(pending.office);
    const remarks = decision === 'approve' ? '' : decision === 'reject' ? 'Details do not match our records.' : 'Please give more detail.';
    applyDecision(application, { decision, remarks, actorName: actor.name, nodeId: pending.nodeId, officeId: pending.office, at });
  }

  for (const f of form.fields.filter((x) => x.type === 'file')) {
    await saveDocument(
      { buffer: DEMO_PDF, size: DEMO_PDF.length, safeName: 'demo-document.pdf', mimeType: 'application/pdf' },
      { applicationId: application._id, kind: 'submission', fieldKey: f.key }
    );
  }
  await application.save();
}

async function seed() {
  if (!env.seedPassword || env.seedPassword.length < 8) throw new Error('Set SEED_PASSWORD (8+ characters) in .env first.');
  await connectDatabase(env.mongoUri);
  await Application.init();
  await ensureAdmin();
  await ensureDefaults();

  if (await User.exists({ role: ROLES.STUDENT })) {
    console.log('The database already has student accounts, so no demo data was added.');
    return;
  }

  const students = await createDemoStudents(await hashPassword(env.seedPassword));
  const forms = await Form.find({ status: 'open' });
  if (forms.length === 0) {
    console.log('No forms available to create demo applications.');
    return;
  }

  const outcomes = [
    ['approve', 'approve', 'approve'],
    ['approve', 'approve', 'approve'],
    ['approve'],
    ['reject'],
    [],
    ['request_correction'],
  ];
  const used = new Set();
  let created = 0;
  for (let i = 0; i < 40; i += 1) {
    const form = forms[i % forms.length];
    const student = students[(i * 2 + Math.floor(i / 9)) % students.length];
    const allowed = form.audience.departments.length === 0 || form.audience.departments.some((d) => d.equals(student.department));
    const pair = `${form._id}:${student._id}`;
    if (!allowed || (!form.allowMultiple && used.has(pair))) continue;
    used.add(pair);
    await createApplication({ form, student, daysAgo: (i * 3) % 27, decisions: outcomes[(i + Math.floor(i / 4)) % outcomes.length] });
    created += 1;
  }

  console.log(`Demo data added: ${students.length} students, ${created} applications across ${forms.length} forms.`);
  console.log(`Student roll numbers: ${DEMO_ROLLS.join(', ')}`);
  console.log('Password for all demo accounts: the SEED_PASSWORD value in your .env file.');
}

try {
  await seed();
} catch (error) {
  console.error('Seeding failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
