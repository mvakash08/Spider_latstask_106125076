// Converts between the builder's editable state and the API's form format (DAG workflows).
import { CHOICE_TYPES } from '../../utils.js';
import { directWorkflow, normalizeWorkflow } from '../../workflowGraph.js';

export const newField = () => ({
  id: crypto.randomUUID?.() ?? String(Math.random()), // React list key only
  label: '',
  type: 'short_text',
  required: true,
  helpText: '',
  optionsText: '',
});

export const emptyDraft = (issuerId) => ({
  title: '',
  description: '',
  fields: [newField()],
  departments: [],
  years: [],
  workflow: directWorkflow(issuerId),
  allowMultiple: false,
  deadline: '',
});

// <input type="datetime-local"> expects local time without a zone.
const toLocalInput = (iso) => {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function draftFromForm(form, issuerId) {
  return {
    title: form.title,
    description: form.description ?? '',
    fields: form.fields.map((f) => ({ ...newField(), ...f, optionsText: f.options.join('\n') })),
    departments: form.audience.departments,
    years: form.audience.years,
    workflow: normalizeWorkflow(form.workflow, issuerId),
    allowMultiple: form.allowMultiple,
    deadline: toLocalInput(form.deadline),
  };
}

export function draftFromTemplate(template, issuerId) {
  return {
    title: template.title,
    description: template.description ?? '',
    fields: template.fields.map((f) => ({
      ...newField(),
      ...f,
      optionsText: (f.options || []).join('\n'),
    })),
    departments: [],
    years: [],
    workflow: normalizeWorkflow(template.workflow, issuerId),
    allowMultiple: Boolean(template.allowMultiple),
    deadline: '',
  };
}

export const draftToPayload = (draft) => ({
  title: draft.title,
  description: draft.description,
  fields: draft.fields.map((f) => ({
    label: f.label,
    type: f.type,
    required: f.required,
    helpText: f.helpText,
    options: CHOICE_TYPES.includes(f.type) ? f.optionsText.split('\n').map((o) => o.trim()).filter(Boolean) : [],
  })),
  audience: { departments: draft.departments, years: draft.years },
  workflow: {
    nodes: draft.workflow.nodes.map((n) => ({
      id: n.id,
      kind: n.kind,
      ...(n.kind === 'office' ? { office: n.office } : {}),
      position: n.position ?? { x: 0, y: 0 },
    })),
    edges: draft.workflow.edges.map((e) => ({
      id: e.id,
      from: e.from,
      to: e.to,
      condition: e.condition && Array.isArray(e.condition.rules) && e.condition.rules.length > 0 ? e.condition : null,
    })),
  },
  allowMultiple: draft.allowMultiple,
  deadline: draft.deadline ? new Date(draft.deadline).toISOString() : null,
});
