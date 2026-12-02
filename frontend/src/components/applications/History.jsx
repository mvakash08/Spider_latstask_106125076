// Full record of everything that happened to an application.
import { formatAnswer, formatDateTime } from '../../utils.js';

const TEXT = {
  submitted: 'Submitted',
  approved: 'Approved',
  rejected: 'Rejected',
  correction_requested: 'Correction requested',
  resubmitted: 'Corrected and resubmitted',
  completed: 'Application completed',
};

export default function History({ history }) {
  return (
    <ol className="space-y-4 border-l-2 border-slate-200 pl-4">
      {history.map((entry, index) => (
        <li key={index}>
          <p className="text-sm font-semibold">
            {TEXT[entry.action] ?? entry.action}
            {!['submitted', 'resubmitted', 'completed'].includes(entry.action) && ` by ${entry.officeName}`}
          </p>
          <p className="text-xs text-slate-500">
            {entry.actorName} · {formatDateTime(entry.at)}
          </p>
          {entry.remarks && <p className="mt-1 text-sm text-slate-600">“{entry.remarks}”</p>}
          {entry.previousAnswers && (
            <details className="mt-1 text-sm">
              <summary className="link cursor-pointer">Answers before this correction</summary>
              <ul className="mt-1 space-y-1 text-slate-600">
                {entry.previousAnswers.map((a) => (
                  <li key={a.fieldKey}>
                    <span className="font-medium">{a.label}:</span> {formatAnswer(a.value)}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </li>
      ))}
    </ol>
  );
}
