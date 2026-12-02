// One question inside the form builder.
import { CHOICE_TYPES, FIELD_TYPES } from '../../utils.js';

export default function FieldEditor({ field, index, total, onChange, onMove, onRemove }) {
  const set = (patch) => onChange({ ...field, ...patch });

  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <input
          className="input"
          aria-label={`Question ${index + 1}`}
          placeholder={`Question ${index + 1}`}
          maxLength={200}
          required
          value={field.label}
          onChange={(e) => set({ label: e.target.value })}
        />
        <select className="input" aria-label="Answer type" value={field.type} onChange={(e) => set({ type: e.target.value })}>
          {Object.entries(FIELD_TYPES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <input
        className="input mt-3"
        aria-label="Help text"
        placeholder="Help text (optional)"
        maxLength={300}
        value={field.helpText}
        onChange={(e) => set({ helpText: e.target.value })}
      />
      {CHOICE_TYPES.includes(field.type) && (
        <textarea
          className="input mt-3"
          rows={3}
          aria-label="Options"
          placeholder="One option per line (at least two)"
          required
          value={field.optionsText}
          onChange={(e) => set({ optionsText: e.target.value })}
        />
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={field.required} onChange={(e) => set({ required: e.target.checked })} />
          Required
        </label>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary" disabled={index === 0} onClick={() => onMove(-1)} aria-label="Move up">
            ↑
          </button>
          <button type="button" className="btn-secondary" disabled={index === total - 1} onClick={() => onMove(1)} aria-label="Move down">
            ↓
          </button>
          <button type="button" className="btn-danger" disabled={total === 1} onClick={onRemove}>
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}
