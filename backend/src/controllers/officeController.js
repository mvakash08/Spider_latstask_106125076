// Department/office accounts: managed by the admin, listed for dropdowns.
import { APPLICATION_STATUS as STATUS, OFFICE_ID_PATTERN, OFFICE_TYPES, ROLES } from '../constants.js';
import { Application } from '../models/Application.js';
import { Form } from '../models/Form.js';
import { User } from '../models/User.js';
import { hashPassword } from '../services/accounts.js';
import { badRequest, conflict, notFound } from '../utils/httpError.js';
import { objectId, password, text } from '../utils/input.js';

const toOffice = (o) => ({ id: String(o._id), name: o.name, loginId: o.loginId, officeType: o.officeType, isActive: o.isActive });

async function findOffice(id) {
  const office = await User.findOne({ _id: objectId(id, 'office'), role: ROLES.OFFICE });
  if (!office) throw notFound('Office');
  return office;
}

// Public (signup needs it): names of active departments only.
export async function listDepartments(req, res) {
  const departments = await User.find({ role: ROLES.OFFICE, officeType: 'department', isActive: true }).sort('name');
  res.json({ departments: departments.map((d) => ({ id: String(d._id), name: d.name })) });
}

// For office users building workflows: no login IDs.
export async function directory(req, res) {
  const offices = await User.find({ role: ROLES.OFFICE, isActive: true }).sort('name');
  res.json({ offices: offices.map((o) => ({ id: String(o._id), name: o.name, officeType: o.officeType })) });
}

export async function listOffices(req, res) {
  const offices = await User.find({ role: ROLES.OFFICE }).sort({ isActive: -1, name: 1 });
  res.json({ offices: offices.map(toOffice) });
}

export async function createOffice(req, res) {
  const loginId = text(req.body.loginId, 'Login ID', { max: 30 }).toLowerCase();
  // All-digit IDs are reserved for student roll numbers.
  if (!OFFICE_ID_PATTERN.test(loginId) || /^\d+$/.test(loginId)) {
    throw badRequest('Login ID: 3-30 letters, digits, "-" or "_", and not only digits.');
  }
  const name = text(req.body.name, 'Name', { min: 2, max: 100 });
  const plain = password(req.body.password);
  if (!OFFICE_TYPES.includes(req.body.officeType)) throw badRequest('Choose department or office.');
  if (await User.exists({ loginId })) throw conflict('That login ID is already in use.');

  // One account per entity.
  const existing = await User.find({ role: ROLES.OFFICE }).select('name');
  if (existing.some((o) => o.name.toLowerCase() === name.toLowerCase())) {
    throw conflict('This department or office already has an account. Restore it if it was removed.');
  }

  const office = await User.create({
    role: ROLES.OFFICE,
    loginId,
    name,
    officeType: req.body.officeType,
    passwordHash: await hashPassword(plain),
  });
  res.status(201).json({ office: toOffice(office) });
}

// "Remove" deactivates the account. It is refused while work still depends on it.
export async function removeOffice(req, res) {
  const office = await findOffice(req.params.id);
  const id = String(office._id);

  const unfinished = await Application.find({ status: { $in: [STATUS.IN_REVIEW, STATUS.CORRECTION] } })
    .select('stages issuer')
    .lean();
  const waiting = unfinished.filter(
    (a) =>
      String(a.issuer) === id ||
      (a.stages || []).some((s) => String(s.office) === id && ['pending', 'waiting', 'correction_requested'].includes(s.status))
  ).length;
  if (waiting) throw conflict(`Cannot remove: ${waiting} unfinished application(s) still depend on this account.`);

  const openForms = await Form.countDocuments({
    status: 'open',
    $and: [
      { $or: [{ deadline: null }, { deadline: { $gt: new Date() } }] },
      { $or: [{ issuer: office._id }, { 'workflow.nodes.office': office._id }] },
    ],
  });
  if (openForms) throw conflict(`Cannot remove: ${openForms} open form(s) use this account. Close them first.`);

  office.isActive = false;
  await office.save();
  res.json({ office: toOffice(office) });
}

export async function restoreOffice(req, res) {
  const office = await findOffice(req.params.id);
  office.isActive = true;
  await office.save();
  res.json({ office: toOffice(office) });
}
