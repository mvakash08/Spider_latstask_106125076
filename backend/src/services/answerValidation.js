// Checks a student's answers and files against the form's questions.
import { badRequest } from '../utils/httpError.js';
import { validateFile } from './fileValidation.js';

const isRealDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

function parseValue(field, raw) {
  const fail = (reason) => badRequest(`"${field.label}" ${reason}`);

  if (field.type === 'checkbox') {
    const picked = raw ?? [];
    if (!Array.isArray(picked) || picked.some((v) => !field.options.includes(v))) throw fail('has an invalid choice.');
    if (field.required && picked.length === 0) throw fail('is required.');
    return [...new Set(picked)];
  }

  if (raw !== undefined && raw !== null && typeof raw !== 'string' && typeof raw !== 'number') {
    throw fail('has an invalid value.');
  }
  const value = String(raw ?? '').trim();
  if (!value) {
    if (field.required) throw fail('is required.');
    return '';
  }

  if (field.type === 'number') {
    if (!Number.isFinite(Number(value))) throw fail('must be a number.');
    return Number(value);
  }
  if (field.type === 'date' && !isRealDate(value)) throw fail('must be a valid date.');
  if (['select', 'radio'].includes(field.type) && !field.options.includes(value)) throw fail('has an invalid choice.');

  const max = field.type === 'long_text' ? 5000 : 500;
  if (value.length > max) throw fail(`must be at most ${max} characters.`);
  return value;
}

export function parseAnswersJson(raw) {
  try {
    const parsed = JSON.parse(raw || '{}');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  } catch {
    // handled below
  }
  throw badRequest('Answers are not in a valid format.');
}

// existingFileKeys: file questions that already have a document (used on resubmission).
export function validateSubmission(form, rawAnswers, uploaded = [], existingFileKeys = new Set()) {
  const fileFields = new Map(form.fields.filter((f) => f.type === 'file').map((f) => [f.key, f]));
  const files = new Map();

  for (const file of uploaded) {
    if (!fileFields.has(file.fieldname)) throw badRequest('A file was attached to an unknown question.');
    if (files.has(file.fieldname)) throw badRequest('Only one file is allowed per question.');
    files.set(file.fieldname, validateFile(file));
  }

  for (const [key, field] of fileFields) {
    if (field.required && !files.has(key) && !existingFileKeys.has(key)) {
      throw badRequest(`"${field.label}" needs a file.`);
    }
  }

  const answers = form.fields
    .filter((f) => f.type !== 'file')
    .map((f) => ({ fieldKey: f.key, label: f.label, type: f.type, value: parseValue(f, rawAnswers[f.key]) }));

  return { answers, files: [...files.entries()] };
}
