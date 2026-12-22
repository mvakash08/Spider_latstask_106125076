// Converts between the builder's editable state and the API's form format.
import { CHOICE_TYPES } from '../../utils.js';

export const newField = () => ({
  id: crypto.randomUUID?.() ?? String(Math.random()), // React list key only
  label: '',
  type: 'short_text',
  required: true,
  helpText: '',
  optionsText: '',
});

export const emptyDraft = () => ({
  title: '',
  description: '',
  fields: [newField()],
  departments: [],
  years: [],
  stages: [],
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
  const stages = form.workflow.map((s) => (s.type === 'student_department' ? s.type : s.office._id));
  return {
    title: form.title,
    description: form.description ?? '',
    fields: form.fields.map((f) => ({ ...newField(), ...f, optionsText: f.options.join('\n') })),
    departments: form.audience.departments,
    years: form.audience.years,
    stages: stages.length === 1 && stages[0] === issuerId ? [] : stages,
    allowMultiple: form.allowMultiple,
    deadline: toLocalInput(form.deadline),
  };
}

export function draftFromTemplate(template, issuerId) {
  const stages = template.workflow || [];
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
    stages: stages.length === 1 && stages[0] === issuerId ? [] : stages,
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
  workflow: draft.stages.map((s) => (s === 'student_department' ? { type: s } : { type: 'office', office: s })),
  allowMultiple: draft.allowMultiple,
  deadline: draft.deadline ? new Date(draft.deadline).toISOString() : null,
});
