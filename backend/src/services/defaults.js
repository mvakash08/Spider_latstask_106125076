// Bootstraps the 9 B.Tech departments, institute offices, and predefined NIT-T forms
// (including Level 3 DAG examples) idempotently, and migrates any legacy linear workflows.
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { DEFAULT_OFFICES, NITT_DEPARTMENTS, ROLES } from '../constants.js';
import { Form } from '../models/Form.js';
import { User } from '../models/User.js';
import { hashPassword } from './accounts.js';
import { buildFormFields, DAG_TEMPLATE_IDS, FORM_TEMPLATES, resolveTemplateWorkflow } from './formTemplates.js';
import { linearToGraph } from './workflowGraph.js';

const systemMetaSchema = new mongoose.Schema({ _id: String, completedAt: Date }, { versionKey: false });
const SystemMeta = mongoose.models.SystemMeta || mongoose.model('SystemMeta', systemMetaSchema);

const BOOTSTRAP_V1_ID = 'defaults_v1';
const BOOTSTRAP_V2_DAG_ID = 'defaults_v2_dag';

function defaultAccountPassword() {
  if (env.seedPassword && env.seedPassword.length >= 8) return env.seedPassword;
  if (env.adminPassword && env.adminPassword.length >= 8) return env.adminPassword;
  return null;
}

// Converts any pre-Level-3 documents whose workflow field is still a flat MongoDB array.
async function migrateLegacyLinearForms() {
  const rawDocs = await Form.collection.find({ workflow: { $type: 'array' } }).toArray();
  for (const doc of rawDocs) {
    const stages = doc.workflow.length > 0 ? doc.workflow : [{ type: 'office', office: doc.issuer }];
    const graph = linearToGraph(stages);
    await Form.collection.updateOne({ _id: doc._id }, { $set: { workflow: graph } });
  }
  if (rawDocs.length > 0) {
    console.log(`Migrated ${rawDocs.length} legacy linear form workflow(s) to DAG format.`);
  }
}

async function seedTemplates(templates, byLoginId, { skipExistingByTitle = false } = {}) {
  let created = 0;
  for (const tpl of templates) {
    const issuer = byLoginId.get(tpl.issuerLoginId);
    if (!issuer) continue;
    if (skipExistingByTitle && (await Form.exists({ title: tpl.title, issuer: issuer._id }))) continue;
    await Form.create({
      title: tpl.title,
      description: tpl.description,
      issuer: issuer._id,
      fields: buildFormFields(tpl.fields),
      audience: { departments: [], years: [] },
      workflow: resolveTemplateWorkflow(tpl, byLoginId),
      allowMultiple: tpl.allowMultiple,
      status: 'open',
    });
    created += 1;
  }
  return created;
}

export async function ensureDefaults() {
  await migrateLegacyLinearForms();

  const plain = defaultAccountPassword();
  const passwordHash = plain ? await hashPassword(plain) : null;

  const requiredAccounts = [
    ...Object.values(NITT_DEPARTMENTS).map((d) => ({ ...d, officeType: 'department' })),
    ...DEFAULT_OFFICES,
  ];

  let accountsCreated = 0;
  for (const acc of requiredAccounts) {
    const exists = await User.exists({ $or: [{ loginId: acc.loginId }, { role: ROLES.OFFICE, name: acc.name }] });
    if (exists) continue;
    if (!passwordHash) {
      console.warn(`Cannot auto-create default account "${acc.loginId}": set SEED_PASSWORD or ADMIN_PASSWORD (8+ chars).`);
      continue;
    }
    await User.create({
      role: ROLES.OFFICE,
      loginId: acc.loginId,
      name: acc.name,
      officeType: acc.officeType,
      passwordHash,
    });
    accountsCreated += 1;
  }

  const officeUsers = await User.find({ role: ROLES.OFFICE }).select('_id loginId').lean();
  const byLoginId = new Map(officeUsers.map((o) => [o.loginId, o]));

  let formsCreated = 0;
  const v1Done = await SystemMeta.exists({ _id: BOOTSTRAP_V1_ID });
  if (!v1Done) {
    if (await Form.exists({})) {
      await SystemMeta.create({ _id: BOOTSTRAP_V1_ID, completedAt: new Date() });
    } else {
      formsCreated += await seedTemplates(FORM_TEMPLATES, byLoginId);
      await SystemMeta.create({ _id: BOOTSTRAP_V1_ID, completedAt: new Date() });
      await SystemMeta.create({ _id: BOOTSTRAP_V2_DAG_ID, completedAt: new Date() });
    }
  }

  // Adds the 3 Level 3 DAG example forms once on existing databases upgraded from Levels 1 & 2.
  const v2Done = await SystemMeta.exists({ _id: BOOTSTRAP_V2_DAG_ID });
  if (!v2Done) {
    const dagTemplates = FORM_TEMPLATES.filter((t) => DAG_TEMPLATE_IDS.includes(t.id));
    formsCreated += await seedTemplates(dagTemplates, byLoginId, { skipExistingByTitle: true });
    await SystemMeta.create({ _id: BOOTSTRAP_V2_DAG_ID, completedAt: new Date() });
  }

  if (accountsCreated || formsCreated) {
    console.log(`Initialized defaults: ${accountsCreated} office/department account(s), ${formsCreated} predefined form(s).`);
  }
}
