// Builds the ordered list of offices an application passes through.
// A stage is stored as either "student_department" or an office ID.
export default function WorkflowEditor({ stages, offices, issuerId, onChange }) {
  const STUDENT_DEPARTMENT = 'student_department';
  const nameOf = (stage) =>
    stage === STUDENT_DEPARTMENT ? "Student's own department" : offices.find((o) => o.id === stage)?.name ?? 'Unknown office';
  const available = [STUDENT_DEPARTMENT, ...offices.map((o) => o.id)].filter((s) => !stages.includes(s));

  const move = (index, step) => {
    const next = [...stages];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    onChange(next);
  };

  const isDirect = stages.length === 0;
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" checked={isDirect} onChange={() => onChange([])} />
          Direct processing (only your office)
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" checked={!isDirect} onChange={() => onChange([issuerId])} />
          Multi-stage verification
        </label>
      </div>

      {!isDirect && (
        <>
          <p className="mb-2 text-sm text-slate-500">Applications go from top to bottom. The last stage completes the application.</p>
          <ol className="space-y-2">
            {stages.map((stage, index) => (
              <li key={stage} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2 pl-3">
                <span className="text-sm">
                  <b>{index + 1}.</b> {nameOf(stage)}
                  {stage === issuerId && ' (you)'}
                </span>
                <span className="flex gap-1">
                  <button type="button" className="btn-secondary" disabled={index === 0} onClick={() => move(index, -1)} aria-label="Move stage up">
                    ↑
                  </button>
                  <button type="button" className="btn-secondary" disabled={index === stages.length - 1} onClick={() => move(index, 1)} aria-label="Move stage down">
                    ↓
                  </button>
                  <button type="button" className="btn-danger" onClick={() => onChange(stages.filter((s) => s !== stage))} aria-label="Remove stage">
                    ✕
                  </button>
                </span>
              </li>
            ))}
          </ol>
          <select className="input mt-3" aria-label="Add stage" value="" onChange={(e) => e.target.value && onChange([...stages, e.target.value])}>
            <option value="">+ Add a stage…</option>
            {available.map((s) => (
              <option key={s} value={s}>
                {nameOf(s)}
              </option>
            ))}
          </select>
        </>
      )}
    </div>
  );
}
