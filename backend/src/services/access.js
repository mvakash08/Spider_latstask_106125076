// All "who may see or do what" rules live here, so they are easy to review and test.
import { APPLICATION_STATUS, ROLES } from '../constants.js';

const sameId = (a, b) => String(a?._id ?? a) === String(b?._id ?? b);

export function isStudentEligible(form, student) {
  const { departments = [], years = [] } = form.audience || {};
  const departmentOk = departments.length === 0 || departments.some((d) => sameId(d, student.department));
  const yearOk = years.length === 0 || years.includes(student.year);
  return departmentOk && yearOk;
}

export const isFormAcceptingSubmissions = (form, now = new Date()) =>
  form.status === 'open' && (!form.deadline || form.deadline > now);

// Students: their own applications. Issuing office: every application on its forms.
// Other offices: only once the application has reached their stage (never skipped stages).
// Admins manage accounts and cannot read application contents.
export function canViewApplication(user, application) {
  if (user.role === ROLES.STUDENT) return sameId(application.student, user);
  if (user.role === ROLES.OFFICE) {
    if (sameId(application.issuer, user)) return true;
    return application.stages.some((s) => s.status !== 'waiting' && s.status !== 'skipped' && sameId(s.office, user));
  }
  return false;
}

// Returns every pending stage ID this office may decide right now.
export function decidableNodeIdsFor(user, application) {
  if (user.role !== ROLES.OFFICE || application.status !== APPLICATION_STATUS.IN_REVIEW) return [];
  return application.stages
    .map((stage, index) => ({ stage, nodeId: stage.nodeId || `n_${index + 1}` }))
    .filter(({ stage }) => stage.status === 'pending' && sameId(stage.office, user))
    .map(({ nodeId }) => nodeId);
}

// Only an office holding a pending stage (and matching nodeId if given) may decide.
export function canDecide(user, application, nodeId = null) {
  const ids = decidableNodeIdsFor(user, application);
  if (ids.length === 0) return false;
  return nodeId ? ids.includes(nodeId) : true;
}
