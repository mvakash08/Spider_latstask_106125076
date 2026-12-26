// Creating and resubmitting applications, including their documents.
import { Application } from '../models/Application.js';
import { Document } from '../models/Document.js';
import { conflict } from '../utils/httpError.js';
import { validateSubmission } from './answerValidation.js';
import { removeDocuments, saveDocument } from './documentService.js';
import { applyResubmission, buildApplicationWorkflow, recordSubmission } from './workflow.js';

// Saves the files first; if saving the application then fails, they are removed again.
async function saveWithDocuments(application, files) {
  const created = [];
  try {
    for (const [fieldKey, file] of files) {
      created.push(await saveDocument(file, { applicationId: application._id, kind: 'submission', fieldKey }));
    }
    await application.save();
  } catch (error) {
    await removeDocuments(created);
    throw error;
  }
}

export async function submitApplication({ form, student, rawAnswers, uploaded }) {
  const { answers, files } = validateSubmission(form, rawAnswers, uploaded);
  const { stages, edges } = await buildApplicationWorkflow(form, student);
  const application = new Application({
    form: form._id,
    formTitle: form.title,
    issuer: form.issuer,
    student: student._id,
    answers,
    stages,
    edges,
    activeKey: form.allowMultiple ? undefined : `${form._id}:${student._id}`,
  });
  recordSubmission(application, student.name);

  try {
    await saveWithDocuments(application, files);
  } catch (error) {
    if (error.code === 11000) throw conflict('You already have an application in progress for this form.');
    throw error;
  }
  return application;
}

export async function resubmitApplication({ application, form, student, rawAnswers, uploaded }) {
  const current = await Document.find({ application: application._id, kind: 'submission', superseded: false });
  const existingKeys = new Set(current.map((d) => d.fieldKey));
  const { answers, files } = validateSubmission(form, rawAnswers, uploaded, existingKeys);

  applyResubmission(application, { answers, studentName: student.name });
  await saveWithDocuments(application, files);

  // Old versions are kept for the record, but marked as replaced.
  const replacedKeys = new Set(files.map(([key]) => key));
  const replaced = current.filter((d) => replacedKeys.has(d.fieldKey)).map((d) => d._id);
  await Document.updateMany({ _id: { $in: replaced } }, { superseded: true });
}
