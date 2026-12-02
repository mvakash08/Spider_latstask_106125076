// Validates the form definition sent by the form builder.
import crypto from 'node:crypto';
import { CHOICE_TYPES, FIELD_TYPES, ROLES, STAGE_TYPES, YEARS } from '../constants.js';
import { User } from '../models/User.js';
import { badRequest } from '../utils/httpError.js';
import { objectId, text } from '../utils/input.js';

const list = (value, label, max) => {
  if (!Array.isArray(value)) throw badRequest(`${label} must be a list.`);
  if (value.length > max) throw badRequest(`${label}: at most ${max} allowed.`);
  return value;
};

function parseFields(input) {
  const fields = list(input ?? [], 'Questions', 30).map((field, index) => {
    const label = text(field?.label, `Question ${index + 1} label`, { max: 200 });
    if (!FIELD_TYPES.includes(field.type)) throw badRequest(`"${label}" has an unknown type.`);

    let options = [];
    if (CHOICE_TYPES.includes(field.type)) {
      const given = list(field.options ?? [], `Options of "${label}"`, 30);
      options = [...new Set(given.map((o) => text(o, 'Option', { max: 100 })))];
      if (options.length < 2) throw badRequest(`"${label}" needs at least two different options.`);
    }
    return {
      key: `q_${crypto.randomUUID().slice(0, 8)}`,
      label,
      type: field.type,
      required: Boolean(field.required),
      options,
      helpText: text(field.helpText, 'Help text', { max: 300, optional: true }),
    };
  });
  if (fields.length === 0) throw badRequest('Add at least one question.');
  if (fields.filter((f) => f.type === 'file').length > 5) throw badRequest('A form can ask for at most 5 files.');
  return fields;
}

export function parseDeadline(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw badRequest('Deadline is not a valid date.');
  if (date <= new Date()) throw badRequest('Deadline must be in the future.');
  return date;
}

async function assertActiveOffices(ids, filter, message) {
  const unique = [...new Set(ids)];
  const count = await User.countDocuments({ _id: { $in: unique }, role: ROLES.OFFICE, isActive: true, ...filter });
  if (count !== unique.length) throw badRequest(message);
}

async function parseAudience(input = {}) {
  const departments = list(input.departments ?? [], 'Departments', 100).map((id) => objectId(id, 'department'));
  const years = list(input.years ?? [], 'Years', 10).map(Number);
  if (years.some((y) => !YEARS.includes(y))) throw badRequest('Unknown academic year.');
  await assertActiveOffices(departments, { officeType: 'department' }, 'Choose only active departments.');
  return { departments, years };
}

// An empty list means direct processing: only the issuing office.
async function parseWorkflow(input, issuer) {
  const stages = list(input ?? [], 'Workflow', 10).map((stage) => {
    if (!STAGE_TYPES.includes(stage?.type)) throw badRequest('Unknown workflow stage type.');
    return stage.type === 'office' ? { type: 'office', office: objectId(stage.office, 'workflow office') } : { type: stage.type };
  });
  if (stages.length === 0) return [{ type: 'office', office: String(issuer._id) }];

  const keys = stages.map((s) => s.office ?? s.type);
  if (new Set(keys).size !== keys.length) throw badRequest('The same stage cannot appear twice in a workflow.');

  const officeIds = stages.filter((s) => s.office).map((s) => s.office);
  await assertActiveOffices(officeIds, {}, 'Every workflow stage must be an active department or office.');
  return stages;
}

export async function parseForm(body, issuer) {
  return {
    title: text(body.title, 'Title', { max: 150 }),
    description: text(body.description, 'Description', { max: 2000, optional: true }),
    fields: parseFields(body.fields),
    audience: await parseAudience(body.audience),
    workflow: await parseWorkflow(body.workflow, issuer),
    allowMultiple: Boolean(body.allowMultiple),
    deadline: parseDeadline(body.deadline),
  };
}
