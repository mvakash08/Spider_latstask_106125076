// A list of applications, used by students and offices. Cards stack well on phones.
import { Link } from 'react-router-dom';
import { formatDate } from '../../utils.js';
import { EmptyState, StatusBadge } from '../ui/Feedback.jsx';

export default function ApplicationList({ applications, showStudent = false, empty = 'No applications yet.' }) {
  if (applications.length === 0) return <EmptyState title={empty} />;

  return (
    <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {applications.map((a) => {
        const activeStages = (a.stages || []).filter((s) => s.status !== 'skipped');
        const pendingStages = activeStages.filter((s) => s.status === 'pending');
        const doneCount = activeStages.filter((s) => s.status === 'approved').length;
        const waitingNames = pendingStages.map((s) => s.officeName).join(', ');
        return (
          <li key={a._id}>
            <Link to={`/applications/${a._id}`} className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-slate-50">
              <div className="min-w-0">
                <p className="font-medium text-slate-900">{a.formTitle}</p>
                <p className="text-sm text-slate-500">
                  {showStudent && a.student && `${a.student.name} (${a.student.loginId}) · `}
                  Submitted {formatDate(a.submittedAt)}
                  {a.status === 'in_review' && waitingNames && ` · With ${waitingNames} (${doneCount}/${activeStages.length} done)`}
                </p>
              </div>
              <StatusBadge status={a.status} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
