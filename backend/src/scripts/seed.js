// OPTIONAL DEMO DATA. Everything created here is made up. Accounts, forms and
// applications are real database records built with the same workflow code as the
// app, with past timestamps so the dashboard and charts have something to show.
import { connectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { ROLES } from '../constants.js';
import { Application } from '../models/Application.js';
import { Form } from '../models/Form.js';
import { User } from '../models/User.js';
import { ensureAdmin, hashPassword } from '../services/accounts.js';
import { saveDocument } from '../services/documentService.js';
import { applyDecision, buildStages, recordSubmission } from '../services/workflow.js';
import mongoose from 'mongoose';

const HOUR = 3600 * 1000;
const DEMO_PDF = Buffer.from('%PDF-1.4\n% SpiderForms demo document (not a real record)\n%%EOF\n');

async function createAccounts(passwordHash) {
  const office = (loginId, name, officeType) => User.create({ role: ROLES.OFFICE, loginId, name, officeType, passwordHash });
  const offices = {
    cse: await office('cse', 'Computer Science and Engineering', 'department'),
    ece: await office('ece', 'Electronics and Communication', 'department'),
    civil: await office('civil', 'Civil Engineering', 'department'),
    hostel: await office('hostel', 'Hostel Office', 'office'),
    scholarship: await office('scholarship', 'Scholarship Office', 'office'),
    academic: await office('academic', 'Academic Office', 'office'),
  };

  const departments = [offices.cse, offices.ece, offices.civil];
  const students = [];
  for (let i = 0; i < 9; i += 1) {
    students.push(
      await User.create({
        role: ROLES.STUDENT,
        loginId: String(100000001 + i),
        name: `Demo Student ${i + 1}`,
        department: departments[i % 3]._id,
        year: (i % 4) + 1,
        passwordHash,
      })
    );
  }
  return { offices, students };
}

const field = (key, label, type, extra = {}) => ({ key, label, type, required: true, options: [], ...extra });

async function createForms(offices) {
  const office = (o) => ({ type: 'office', office: o._id });
  const ownDepartment = { type: 'student_department' };

  return Form.create([
    {
      title: 'On-Duty (OD) Request',
      description: 'Request on-duty attendance for an institute event.',
      issuer: offices.academic._id,
      fields: [field('event', 'Event name', 'short_text'), field('date', 'Event date', 'date'), field('proof', 'Invitation or registration proof', 'file')],
      workflow: [ownDepartment, office(offices.academic)],
      allowMultiple: true,
    },
    {
      title: 'Bonafide Certificate',
      description: 'Certificate confirming that you are a student of the institute.',
      issuer: offices.scholarship._id,
      fields: [field('purpose', 'Purpose', 'select', { options: ['Bank loan', 'Passport', 'Scholarship'] }), field('id', 'Institute ID card', 'file')],
      workflow: [ownDepartment, office(offices.hostel), office(offices.scholarship)],
    },
    {
      title: 'Hostel Room Change',
      issuer: offices.hostel._id,
      fields: [field('room', 'Current room number', 'short_text'), field('reason', 'Reason', 'long_text')],
      workflow: [office(offices.hostel)],
    },
    {
      title: 'Exam Compensation',
      description: 'For students who missed an examination.',
      issuer: offices.academic._id,
      fields: [field('course', 'Course code', 'short_text'), field('why', 'Reason for absence', 'radio', { options: ['Medical', 'Institute duty', 'Other'] })],
      workflow: [ownDepartment, office(offices.academic)],
      audience: { departments: [offices.cse._id, offices.ece._id], years: [] },
    },
  ]);
}

const SAMPLE_VALUES = { short_text: 'Demo entry', long_text: 'Made-up reason for the demonstration.' };

// Creates one application "daysAgo" days ago and applies the listed decisions in order.
async function createApplication({ form, student, daysAgo, decisions }) {
  let at = new Date(Date.now() - daysAgo * 24 * HOUR - 2 * HOUR);
  const answers = form.fields
    .filter((f) => f.type !== 'file')
    .map((f) => ({
      fieldKey: f.key,
      label: f.label,
      type: f.type,
      value: f.options[0] ?? (f.type === 'date' ? at.toISOString().slice(0, 10) : SAMPLE_VALUES[f.type]),
    }));

  const application = new Application({
    form: form._id,
    formTitle: form.title,
    issuer: form.issuer,
    student: student._id,
    answers,
    stages: await buildStages(form, student),
    activeKey: form.allowMultiple ? undefined : `${form._id}:${student._id}`,
    submittedAt: at,
  });
  recordSubmission(application, student.name, at);

  for (const [index, decision] of decisions.entries()) {
    if (application.status !== 'in_review') break;
    // Each decision comes a few hours after the previous step, never in the future.
    at = new Date(Math.min(Date.now(), at.getTime() + (5 + ((daysAgo + index * 7) % 30)) * HOUR));
    const actor = await User.findById(application.stages[application.currentStage].office);
    const remarks = decision === 'approve' ? '' : decision === 'reject' ? 'Details do not match our records.' : 'Please give more detail.';
    applyDecision(application, { decision, remarks, actorName: actor.name, at });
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

  if (await User.exists({ role: { $ne: ROLES.ADMIN } })) {
    console.log('The database already has accounts, so no demo data was added.');
    return;
  }

  const { offices, students } = await createAccounts(await hashPassword(env.seedPassword));
  const forms = await createForms(offices);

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

  console.log(`Demo data added: 6 departments/offices, 9 students, ${forms.length} forms, ${created} applications.`);
  console.log('Office login IDs: cse, ece, civil, hostel, scholarship, academic');
  console.log('Student roll numbers: 100000001 to 100000009');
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
