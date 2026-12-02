// The right input control for one question type.
import { FILE_ACCEPT } from '../../utils.js';

export default function QuestionInput({ field, value, existingFile, onChange, onFile }) {
  const { key, type, label, required, options, helpText } = field;
  const common = { id: key, required, className: 'input', value: value ?? '', onChange: (e) => onChange(e.target.value) };

  const toggle = (option) => {
    const current = value ?? [];
    onChange(current.includes(option) ? current.filter((o) => o !== option) : [...current, option]);
  };

  const controls = {
    short_text: () => <input {...common} type="text" maxLength={500} />,
    long_text: () => <textarea {...common} rows={4} maxLength={5000} />,
    number: () => <input {...common} type="number" step="any" />,
    date: () => <input {...common} type="date" />,
    select: () => (
      <select {...common}>
        <option value="">Choose…</option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    ),
    radio: () => (
      <div className="space-y-1">
        {options.map((o) => (
          <label key={o} className="flex items-center gap-2 text-sm">
            <input type="radio" name={key} required={required} checked={value === o} onChange={() => onChange(o)} />
            {o}
          </label>
        ))}
      </div>
    ),
    checkbox: () => (
      <div className="space-y-1">
        {options.map((o) => (
          <label key={o} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={value?.includes(o) ?? false} onChange={() => toggle(o)} />
            {o}
          </label>
        ))}
      </div>
    ),
    file: () => (
      <>
        <input
          id={key}
          type="file"
          className="input"
          accept={FILE_ACCEPT}
          required={required && !existingFile}
          onChange={(e) => onFile(e.target.files[0] ?? null)}
        />
        <p className="mt-1 text-xs text-slate-500">
          PDF, JPG or PNG, up to 5 MB.
          {existingFile && ` Current file: ${existingFile}. Choose a new one only to replace it.`}
        </p>
      </>
    ),
  };

  return (
    <fieldset>
      <label className="label" htmlFor={key}>
        {label} {required && <span className="text-red-600">*</span>}
      </label>
      {helpText && <p className="mb-2 text-xs text-slate-500">{helpText}</p>}
      {controls[type]()}
    </fieldset>
  );
}
