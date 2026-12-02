// The workflow engine: builds the route of an application and moves it between stages.
// It only changes the in-memory document; callers save it.
import { APPLICATION_STATUS as STATUS, DECISIONS } from '../constants.js';
import { User } from '../models/User.js';
import { badRequest, conflict } from '../utils/httpError.js';

// Turns the form's workflow into concrete offices for this particular student.
export async function buildStages(form, student) {
  const ids = form.workflow.map((s) => (s.type === 'student_department' ? student.department : s.office));
  const offices = await User.find({ _id: { $in: ids }, isActive: true });
  const byId = new Map(offices.map((o) => [String(o._id), o]));

  return ids.map((id, index) => {
    const office = byId.get(String(id));
    if (!office) throw conflict('This form cannot be submitted: an office in its workflow is no longer active.');
    return { office: office._id, officeName: office.name, status: index === 0 ? 'pending' : 'waiting' };
  });
}

// Appends one entry to the application's history.
function record(application, action, actorName, at, extra = {}) {
  const stageIndex = application.currentStage;
  application.history.push({
    action,
    actorName,
    stageIndex,
    officeName: application.stages[stageIndex]?.officeName,
    at,
    ...extra,
  });
}

// An application stops being "active" once it is finished either way.
function finish(application, status) {
  application.status = status;
  application.activeKey = undefined;
}

export function recordSubmission(application, studentName, at = new Date()) {
  record(application, 'submitted', studentName, at);
}

export function applyDecision(application, { decision, remarks, actorName, at = new Date() }) {
  if (application.status !== STATUS.IN_REVIEW) throw conflict('This application is not waiting for a decision.');
  if (!DECISIONS.includes(decision)) throw badRequest('Unknown decision.');
  if (decision !== 'approve' && !remarks) throw badRequest('Please add remarks explaining your decision.');

  const stage = application.stages[application.currentStage];
  stage.remarks = remarks;
  stage.decidedAt = at;

  if (decision === 'reject') {
    stage.status = 'rejected';
    record(application, 'rejected', actorName, at, { remarks });
    finish(application, STATUS.REJECTED);
    return;
  }
  if (decision === 'request_correction') {
    stage.status = 'correction_requested';
    record(application, 'correction_requested', actorName, at, { remarks });
    application.status = STATUS.CORRECTION;
    return;
  }

  stage.status = 'approved';
  record(application, 'approved', actorName, at, { remarks });
  if (application.currentStage < application.stages.length - 1) {
    application.currentStage += 1;
    application.stages[application.currentStage].status = 'pending';
  } else {
    record(application, 'completed', actorName, at);
    finish(application, STATUS.COMPLETED);
    application.completedAt = at;
  }
}

// After a correction the application returns to the same stage that asked for it.
export function applyResubmission(application, { answers, studentName, at = new Date() }) {
  if (application.status !== STATUS.CORRECTION) throw conflict('No correction has been requested.');
  record(application, 'resubmitted', studentName, at, { previousAnswers: application.toObject().answers });
  application.answers = answers;
  application.status = STATUS.IN_REVIEW;
  const stage = application.stages[application.currentStage];
  stage.status = 'pending';
  stage.decidedAt = undefined;
  stage.remarks = undefined;
}
