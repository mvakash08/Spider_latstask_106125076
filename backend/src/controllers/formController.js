// Forms: issuing offices manage them, eligible students read them.
import { ROLES } from '../constants.js';
import { Application } from '../models/Application.js';
import { Form } from '../models/Form.js';
import { User } from '../models/User.js';
import { isFormAcceptingSubmissions, isStudentEligible } from '../services/access.js';
import { FORM_TEMPLATES } from '../services/formTemplates.js';
import { parseDeadline, parseForm } from '../services/formValidation.js';
import { badRequest, conflict, notFound } from '../utils/httpError.js';
import { objectId } from '../utils/input.js';

const withNames = (query) => query.populate('issuer', 'name').populate('workflow.office', 'name');

// An office may only touch its own forms. Others get "not found" so IDs reveal nothing.
async function findOwnForm(req) {
  const form = await Form.findOne({ _id: objectId(req.params.id, 'form'), issuer: req.user._id });
  if (!form) throw notFound('Form');
  return form;
}

export async function listTemplates(req, res) {
  const offices = await User.find({ role: ROLES.OFFICE, isActive: true }).select('_id loginId').lean();
  const byLoginId = new Map(offices.map((o) => [o.loginId, String(o._id)]));
  const templates = FORM_TEMPLATES.map((tpl) => ({
    id: tpl.id,
    category: tpl.category,
    title: tpl.title,
    description: tpl.description,
    allowMultiple: tpl.allowMultiple,
    fields: tpl.fields,
    workflow: tpl.workflowLoginIds
      .map((entry) => (entry === 'student_department' ? entry : byLoginId.get(entry)))
      .filter(Boolean),
  }));
  res.json({ templates });
}

export async function listForms(req, res) {
  if (req.user.role === ROLES.OFFICE) {
    const forms = await Form.find({ issuer: req.user._id }).sort('-createdAt').lean();
    const counts = await Application.aggregate([
      { $match: { issuer: req.user._id } },
      { $group: { _id: '$form', count: { $sum: 1 } } },
    ]);
    const byForm = new Map(counts.map((c) => [String(c._id), c.count]));
    return res.json({ forms: forms.map((f) => ({ ...f, submissionCount: byForm.get(String(f._id)) || 0 })) });
  }

  // Student: open forms whose audience includes them.
  const forms = await withNames(Form.find({ status: 'open' }).sort('-createdAt'));
  const mine = await Application.find({ student: req.user._id }).select('form activeKey').lean();
  const active = new Set(mine.filter((a) => a.activeKey).map((a) => String(a.form)));

  res.json({
    forms: forms
      .filter((f) => isFormAcceptingSubmissions(f) && isStudentEligible(f, req.user))
      .map((f) => ({ ...f.toObject(), hasActiveApplication: active.has(String(f._id)) })),
  });
}

export async function getForm(req, res) {
  const form = await withNames(Form.findById(objectId(req.params.id, 'form')));
  const isOffice = req.user.role === ROLES.OFFICE;
  const allowed =
    form &&
    (isOffice
      ? String(form.issuer._id) === String(req.user._id)
      : isStudentEligible(form, req.user) && isFormAcceptingSubmissions(form));
  if (!allowed) throw notFound('Form');

  const hasSubmissions = isOffice && Boolean(await Application.exists({ form: form._id }));
  res.json({ form: form.toObject(), hasSubmissions });
}

export async function createForm(req, res) {
  const data = await parseForm(req.body, req.user);
  const form = await Form.create({ ...data, issuer: req.user._id });
  res.status(201).json({ form });
}

// A full edit is only possible before the first submission.
export async function updateForm(req, res) {
  const form = await findOwnForm(req);
  if (await Application.exists({ form: form._id })) {
    throw conflict('This form already has submissions. Only its status and deadline can change.');
  }
  form.set(await parseForm(req.body, req.user));
  await form.save();
  res.json({ form });
}

export async function updateFormSettings(req, res) {
  const form = await findOwnForm(req);
  const { status, deadline } = req.body;
  if (status !== undefined) {
    if (!['open', 'closed'].includes(status)) throw badRequest('Status must be open or closed.');
    form.status = status;
  }
  if (deadline !== undefined) form.deadline = parseDeadline(deadline);
  await form.save();
  res.json({ form });
}

export async function deleteForm(req, res) {
  const form = await findOwnForm(req);
  if (await Application.exists({ form: form._id })) {
    throw conflict('Forms with submissions cannot be deleted. Close the form instead.');
  }
  await form.deleteOne();
  res.status(204).end();
}

export async function listFormApplications(req, res) {
  const form = await findOwnForm(req);
  const applications = await Application.find({ form: form._id })
    .select('formTitle status stages currentStage submittedAt student')
    .populate('student', 'name loginId year')
    .sort('-submittedAt');
  res.json({ form, applications });
}
