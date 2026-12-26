// Computes dashboard statistics from the real application records.
import { env } from '../config/env.js';
import { APPLICATION_STATUS as STATUS, ROLES } from '../constants.js';
import { Application } from '../models/Application.js';
import { User } from '../models/User.js';

const TREND_DAYS = 30;
const HOUR = 3600 * 1000;

const countBy = (items, keyOf) =>
  items.reduce((map, item) => map.set(keyOf(item), (map.get(keyOf(item)) || 0) + 1), new Map());

// Submissions and completions per calendar day for the last 30 days.
function buildTrend(applications) {
  const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: env.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const submitted = countBy(applications, (a) => dayKey.format(a.submittedAt));
  const completed = countBy(applications.filter((a) => a.completedAt), (a) => dayKey.format(a.completedAt));

  return Array.from({ length: TREND_DAYS }, (_, i) => {
    const date = dayKey.format(new Date(Date.now() - (TREND_DAYS - 1 - i) * 24 * HOUR));
    return { date, submitted: submitted.get(date) || 0, completed: completed.get(date) || 0 };
  });
}

// Per office: applications on forms it issued, and how many are waiting on it right now (supports parallel pending nodes).
function buildOfficeStats(applications, offices) {
  return offices
    .map((office) => {
      const id = String(office._id);
      const issued = applications.filter((a) => String(a.issuer) === id);
      const waiting = applications.filter(
        (a) =>
          a.status === STATUS.IN_REVIEW &&
          (a.stages || []).some((s) => s.status === 'pending' && String(s.office) === id)
      );
      return {
        name: office.name,
        received: issued.length,
        completed: issued.filter((a) => a.status === STATUS.COMPLETED).length,
        pendingNow: waiting.length,
      };
    })
    .filter((row) => row.received || row.pendingNow);
}

export async function getAnalytics(user) {
  // Admins see everything; an office sees applications it issued or actively participates in (skipped routes excluded).
  const isOffice = user.role === ROLES.OFFICE;
  const filter = isOffice
    ? {
        $or: [
          { issuer: user._id },
          { stages: { $elemMatch: { office: user._id, status: { $ne: 'skipped' } } } },
        ],
      }
    : {};

  const applications = await Application.find(filter)
    .select('formTitle issuer status stages submittedAt completedAt')
    .lean();
  const offices = await User.find(isOffice ? { _id: user._id } : { role: ROLES.OFFICE })
    .sort('name')
    .lean();

  const completed = applications.filter((a) => a.status === STATUS.COMPLETED);
  const totalTime = completed.reduce((sum, a) => sum + (a.completedAt - a.submittedAt), 0);
  const statusCounts = countBy(applications, (a) => a.status);

  return {
    totals: {
      submitted: applications.length,
      completed: completed.length,
      rejected: statusCounts.get(STATUS.REJECTED) || 0,
      inProgress: (statusCounts.get(STATUS.IN_REVIEW) || 0) + (statusCounts.get(STATUS.CORRECTION) || 0),
      averageProcessingHours: completed.length ? Math.round((totalTime / completed.length / HOUR) * 10) / 10 : null,
    },
    byStatus: Object.values(STATUS).map((status) => ({ status, count: statusCounts.get(status) || 0 })),
    completedByForm: [...countBy(completed, (a) => a.formTitle)]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
    byOffice: buildOfficeStats(applications, offices),
    trend: buildTrend(applications),
  };
}
