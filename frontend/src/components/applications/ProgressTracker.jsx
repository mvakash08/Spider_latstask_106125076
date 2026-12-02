// The route of an application and where it currently is.
import { formatDateTime } from '../../utils.js';

const STYLE = {
  approved: ['✓', 'bg-emerald-600 text-white', 'Approved'],
  pending: ['●', 'bg-blue-600 text-white', 'Waiting for review'],
  waiting: ['', 'border-2 border-slate-300 bg-white', 'Not reached'],
  rejected: ['✕', 'bg-red-600 text-white', 'Rejected'],
  correction_requested: ['!', 'bg-amber-500 text-white', 'Correction requested'],
};

export default function ProgressTracker({ stages }) {
  return (
    <ol className="space-y-4">
      {stages.map((stage, index) => {
        const [icon, style, label] = STYLE[stage.status];
        return (
          <li key={index} className="flex gap-3">
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold ${style}`}>
              {icon || index + 1}
            </span>
            <div>
              <p className="text-sm font-semibold">{stage.officeName}</p>
              <p className="text-xs text-slate-500">
                {label}
                {stage.decidedAt && ` · ${formatDateTime(stage.decidedAt)}`}
              </p>
              {stage.remarks && <p className="mt-1 text-sm text-slate-600">“{stage.remarks}”</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
