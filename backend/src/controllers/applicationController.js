import { APPLICATION_STATUS as STATUS, DECISIONS, ROLES } from '../constants.js';
import { Application } from '../models/Application.js';
import { Document } from '../models/Document.js';
import { Form } from '../models/Form.js';
import {
  canDecide,
  canViewApplication,
  decidableNodeIdsFor,
  isFormAcceptingSubmissions,
  isStudentEligible,
} from '../services/access.js';
import { parseAnswersJson } from '../services/answerValidation.js';
import { resubmitApplication, submitApplication } from '../services/applicationService.js';
import { removeDocuments, saveDocument } from '../services/documentService.js';
import { validateFile } from '../services/fileValidation.js';
import { applyDecision, effectiveEdges, findPendingStage, willCompleteOnApprove } from '../services/workflow.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/httpError.js';
import { objectId, text } from '../utils/input.js';

const LIST_FIELDS = 'formTitle status stages edges submittedAt completedAt student issuer updatedAt';

// Loads an application only if this user is allowed to see it.
async function findVisible(req) {
  const application = await Application.findById(objectId(req.params.id, 'application'));
  if (!application || !canViewApplication(req.user, application)) throw notFound('Application');
  return application;
}

export async function submit(req, res) {
  const form = await Form.findById(objectId(req.params.id, 'form'));
  if (!form || !isStudentEligible(form, req.user)) throw notFound('Form');
  if (!isFormAcceptingSubmissions(form)) throw conflict('This form is no longer accepting submissions.');

  const application = await submitApplication({
    form,
    student: req.user,
    rawAnswers: parseAnswersJson(req.body?.answers),
    uploaded: req.files,
  });
  res.status(201).json({ id: application._id });
}

// Corrections are allowed even if the form has since closed.
export async function resubmit(req, res) {
  const application = await findVisible(req);
  if (application.status !== STATUS.CORRECTION) throw conflict('No correction has been requested.');
  const form = await Form.findById(application.form);

  await resubmitApplication({
    application,
    form,
    student: req.user,
    rawAnswers: parseAnswersJson(req.body?.answers),
    uploaded: req.files,
  });
  res.json({ id: application._id });
}

// Students: their applications. Offices: ?view=inbox (pending on me) or all that reached me (never skipped).
export async function list(req, res) {
  let filter = { student: req.user._id };
  if (req.user.role === ROLES.OFFICE) {
    const office = req.user._id;
    filter =
      req.query.view === 'inbox'
        ? { status: STATUS.IN_REVIEW, stages: { $elemMatch: { office, status: 'pending' } } }
        : { stages: { $elemMatch: { office, status: { $nin: ['waiting', 'skipped'] } } } };
  }
  const applications = await Application.find(filter)
    .select(LIST_FIELDS)
    .populate('student', 'name loginId year')
    .populate('issuer', 'name')
    .sort('-updatedAt');
  res.json({ applications });
}

export async function getOne(req, res) {
  const application = await findVisible(req);
  const decidableNodeIds = decidableNodeIdsFor(req.user, application);
  const decidable = decidableNodeIds.length > 0;
  const completeByNode = Object.fromEntries(
    decidableNodeIds.map((nid) => [nid, willCompleteOnApprove(application, nid)])
  );

  await application.populate([
    { path: 'student', select: 'name loginId year department', populate: { path: 'department', select: 'name' } },
    { path: 'issuer', select: 'name' },
  ]);

  const documents = await Document.find({ application: application._id })
    .select('kind fieldKey originalName mimeType size superseded createdAt')
    .sort('createdAt');
  const form = await Form.findById(application.form).select('fields');

  const { activeKey, ...data } = application.toObject();
  // Ensure legacy docs without edges still include synthesized edges for the DAG tracker.
  data.edges = effectiveEdges(data);
  res.json({
    application: data,
    documents,
    fields: form?.fields ?? [],
    canDecide: decidable,
    decidableNodeIds,
    completeByNode,
  });
}

// Approve, reject or request corrections on a pending DAG node.
// A result document can only be attached when this approval completes the entire application.
export async function decide(req, res) {
  const application = await findVisible(req);
  const requestedNodeId = req.body.nodeId ? text(req.body.nodeId, 'Stage ID', { max: 50 }) : null;
  if (!canDecide(req.user, application, requestedNodeId)) {
    throw forbidden('This application is not waiting on your office.');
  }

  const { decision } = req.body;
  if (!DECISIONS.includes(decision)) throw badRequest('Choose approve, reject or request correction.');
  // The client sends the version it was looking at, so a stale page cannot decide (protects parallel approvals too).
  if (Number(req.body.version) !== application.__v) {
    throw conflict('This application changed since you opened it. Reload and review it again.');
  }

  const target = findPendingStage(application, { nodeId: requestedNodeId, officeId: req.user._id });
  if (!target) throw forbidden('This stage is not waiting on your office.');

  const isFinalApproval = decision === 'approve' && willCompleteOnApprove(application, target.id);
  if (req.file && !isFinalApproval) {
    throw badRequest('A result document can only be attached to the final approval that completes the application.');
  }
  const outcomeFile = req.file ? validateFile(req.file) : null;

  applyDecision(application, {
    decision,
    remarks: text(req.body.remarks, 'Remarks', { max: 1000, optional: true }),
    actorName: req.user.name,
    nodeId: target.id,
    officeId: req.user._id,
  });
  application.increment(); // every decision bumps the version

  let saved;
  try {
    if (outcomeFile) saved = await saveDocument(outcomeFile, { applicationId: application._id, kind: 'outcome' });
    await application.save();
  } catch (error) {
    if (saved) await removeDocuments([saved]);
    throw error;
  }
  res.json({ status: application.status });
}
