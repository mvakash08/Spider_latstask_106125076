// Bootstraps the 9 B.Tech departments, institute offices, and predefined NIT-T forms
// once on first startup so students and offices can use them immediately.
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { DEFAULT_OFFICES, NITT_DEPARTMENTS, ROLES } from '../constants.js';
import { Form } from '../models/Form.js';
import { User } from '../models/User.js';
import { hashPassword } from './accounts.js';
import { buildFormFields, FORM_TEMPLATES, resolveWorkflowIds } from './formTemplates.js';

const systemMetaSchema = new mongoose.Schema({ _id: String, completedAt: Date }, { versionKey: false });
const SystemMeta = mongoose.models.SystemMeta || mongoose.model('SystemMeta', systemMetaSchema);

const BOOTSTRAP_ID = 'defaults_v1';

function defaultAccountPassword() {
  if (env.seedPassword && env.seedPassword.length >= 8) return env.seedPassword;
  if (env.adminPassword && env.adminPassword.length >= 8) return env.adminPassword;
  return null;
}

export async function ensureDefaults() {
  const plain = defaultAccountPassword();
  const passwordHash = plain ? await hashPassword(plain) : null;

  // Always ensure all 9 B.Tech departments and standard offices exist if missing by loginId,
  // unless they were intentionally created/deactivated by admin (loginId still matches).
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

  // Only seed the predefined forms once so edits or deletions by offices persist across restarts.
  const alreadySeeded = await SystemMeta.exists({ _id: BOOTSTRAP_ID });
  if (alreadySeeded) return;

  if (await Form.exists({})) {
    await SystemMeta.create({ _id: BOOTSTRAP_ID, completedAt: new Date() });
    return;
  }

  const officeUsers = await User.find({ role: ROLES.OFFICE }).select('_id loginId').lean();
  const byLoginId = new Map(officeUsers.map((o) => [o.loginId, o]));

  let formsCreated = 0;
  for (const tpl of FORM_TEMPLATES) {
    const issuer = byLoginId.get(tpl.issuerLoginId);
    if (!issuer) continue;
    await Form.create({
      title: tpl.title,
      description: tpl.description,
      issuer: issuer._id,
      fields: buildFormFields(tpl.fields),
      audience: { departments: [], years: [] },
      workflow: resolveWorkflowIds(tpl.workflowLoginIds, byLoginId),
      allowMultiple: tpl.allowMultiple,
      status: 'open',
    });
    formsCreated += 1;
  }

  await SystemMeta.create({ _id: BOOTSTRAP_ID, completedAt: new Date() });
  if (accountsCreated || formsCreated) {
    console.log(`Initialized defaults: ${accountsCreated} office/department account(s), ${formsCreated} predefined form(s).`);
  }
}
