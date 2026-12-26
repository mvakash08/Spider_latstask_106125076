// Validates the form definition sent by the form builder (supports both DAG and legacy linear input).
import crypto from 'node:crypto';
import { CHOICE_TYPES, END_NODE_ID, FIELD_TYPES, ROLES, STAGE_TYPES, START_NODE_ID, YEARS } from '../constants.js';
import { User } from '../models/User.js';
import { badRequest } from '../utils/httpError.js';
import { objectId, text } from '../utils/input.js';
import { computeLayout, isGraphWorkflow, linearToGraph, validateWorkflowGraph } from './workflowGraph.js';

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

function sanitizePosition(pos) {
  if (!pos || typeof pos !== 'object') return undefined;
  const x = Number(pos.x);
  const y = Number(pos.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined;
  return { x: Math.round(x), y: Math.round(y) };
}

// Accepts either a DAG { nodes, edges } or a legacy linear stage array (empty = direct processing).
async function parseWorkflow(input, issuer, audience) {
  let rawGraph;
  if (isGraphWorkflow(input)) {
    const nodes = input.nodes.map((node) => {
      const kind = node?.kind;
      const id = text(node?.id, 'Node ID', { max: 50 });
      const position = sanitizePosition(node?.position);
      if (kind === 'start' || kind === 'end' || kind === 'student_department') {
        return { id, kind, ...(position ? { position } : {}) };
      }
      if (kind === 'office') {
        return { id, kind, office: objectId(node?.office, 'workflow office'), ...(position ? { position } : {}) };
      }
      throw badRequest('Unknown workflow node kind.');
    });
    const edges = input.edges.map((edge) => ({
      id: text(edge?.id, 'Edge ID', { max: 80 }),
      from: text(edge?.from, 'Edge source', { max: 50 }),
      to: text(edge?.to, 'Edge target', { max: 50 }),
      condition: edge?.condition ?? null,
    }));
    rawGraph = { nodes, edges };
  } else {
    const stages = list(input ?? [], 'Workflow', 15).map((stage) => {
      if (!STAGE_TYPES.includes(stage?.type)) throw badRequest('Unknown workflow stage type.');
      return stage.type === 'office'
        ? { type: 'office', office: objectId(stage.office, 'workflow office') }
        : { type: stage.type };
    });
    rawGraph = linearToGraph(stages.length === 0 ? [{ type: 'office', office: String(issuer._id) }] : stages);
  }

  const allOffices = await User.find({ role: ROLES.OFFICE, isActive: true }).select('_id name officeType').lean();
  const activeOfficeIds = new Set(allOffices.map((o) => String(o._id)));
  const activeDepartmentIds = new Set(allOffices.filter((o) => o.officeType === 'department').map((o) => String(o._id)));
  const officeNames = new Map(allOffices.map((o) => [String(o._id), o.name]));
  const departmentNames = new Map(allOffices.filter((o) => o.officeType === 'department').map((o) => [String(o._id), o.name]));

  const validation = validateWorkflowGraph(rawGraph, {
    audience,
    activeOfficeIds,
    activeDepartmentIds,
    officeNames,
    departmentNames,
  });
  if (!validation.valid) {
    throw badRequest(validation.errors[0]);
  }

  const hasPositions = rawGraph.nodes.every((n) => n.position && Number.isFinite(n.position.x) && Number.isFinite(n.position.y));
  const laidOutNodes = hasPositions ? rawGraph.nodes : computeLayout(rawGraph.nodes, rawGraph.edges);
  // Guarantee start/end ids remain canonical.
  return {
    nodes: laidOutNodes.map((n) => ({
      id: n.kind === 'start' ? START_NODE_ID : n.kind === 'end' ? END_NODE_ID : n.id,
      kind: n.kind,
      ...(n.kind === 'office' ? { office: n.office } : {}),
      position: n.position ?? { x: 0, y: 0 },
    })),
    edges: rawGraph.edges.map((e) => ({
      id: e.id,
      from: e.from,
      to: e.to,
      condition: e.condition && Array.isArray(e.condition.rules) && e.condition.rules.length > 0 ? e.condition : null,
    })),
  };
}

export async function parseForm(body, issuer) {
  const audience = await parseAudience(body.audience);
  return {
    title: text(body.title, 'Title', { max: 150 }),
    description: text(body.description, 'Description', { max: 2000, optional: true }),
    fields: parseFields(body.fields),
    audience,
    workflow: await parseWorkflow(body.workflow, issuer, audience),
    allowMultiple: Boolean(body.allowMultiple),
    deadline: parseDeadline(body.deadline),
  };
}
