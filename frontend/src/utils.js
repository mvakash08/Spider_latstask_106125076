// Formatting helpers and display names shared across pages.
export const STATUS_META = {
  in_review: { label: 'In review', chip: 'bg-blue-100 text-blue-800', color: '#2a78d6' },
  correction_requested: { label: 'Correction needed', chip: 'bg-amber-100 text-amber-900', color: '#eda100' },
  rejected: { label: 'Rejected', chip: 'bg-red-100 text-red-800', color: '#e34948' },
  completed: { label: 'Completed', chip: 'bg-emerald-100 text-emerald-800', color: '#008300' },
};

export const FIELD_TYPES = {
  short_text: 'Short answer',
  long_text: 'Paragraph',
  number: 'Number',
  date: 'Date',
  select: 'Dropdown',
  radio: 'Multiple choice',
  checkbox: 'Checkboxes',
  file: 'File upload',
};
export const CHOICE_TYPES = ['select', 'radio', 'checkbox'];
export const YEARS = [1, 2, 3, 4];
export const FILE_ACCEPT = '.pdf,.png,.jpg,.jpeg';
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

export const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export const formatSize = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export const formatAnswer = (value) => (Array.isArray(value) ? value.join(', ') : String(value ?? '')) || '—';

import { isGraphWorkflow, summarizeRouteForStudent } from './workflowGraph.js';

// "Your department → (Hostel Office & Dean SW) → Academic Office" for a form's DAG workflow.
export const describeWorkflow = (workflow, student = null) => {
  if (isGraphWorkflow(workflow)) {
    if (student) {
      const steps = summarizeRouteForStudent(workflow, { year: student.year, department: student.departmentId });
      if (steps.length > 0) return steps;
    }
    return workflow.nodes
      .filter((n) => n.kind !== 'start' && n.kind !== 'end')
      .map((n) => (n.kind === 'student_department' ? 'Your department' : n.office?.name ?? 'Office'));
  }
  return (workflow || []).map((s) => (s.type === 'student_department' ? 'Your department' : s.office?.name ?? 'Office'));
};

export const isConditionalWorkflow = (workflow) =>
  isGraphWorkflow(workflow) && workflow.edges.some((e) => e.condition?.rules?.length > 0);
