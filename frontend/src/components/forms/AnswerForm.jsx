// Renders a form's questions. Used for new submissions and for corrections.
import { useState } from 'react';
import { MAX_FILE_BYTES } from '../../utils.js';
import { Alert } from '../ui/Feedback.jsx';
import QuestionInput from './QuestionInput.jsx';

export default function AnswerForm({ fields, initialAnswers = {}, existingFiles = {}, submitLabel, onSubmit }) {
  const [answers, setAnswers] = useState(initialAnswers);
  const [files, setFiles] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const tooBig = Object.values(files).find((f) => f && f.size > MAX_FILE_BYTES);
    if (tooBig) return setError(`"${tooBig.name}" is larger than 5 MB.`);
    const unchecked = fields.find((f) => f.type === 'checkbox' && f.required && !answers[f.key]?.length);
    if (unchecked) return setError(`"${unchecked.label}" is required.`);

    // Text answers go as JSON, files as separate parts named by question key.
    const body = new FormData();
    body.append('answers', JSON.stringify(answers));
    Object.entries(files).forEach(([key, file]) => file && body.append(key, file));

    setBusy(true);
    try {
      await onSubmit(body);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {fields.map((field) => (
        <div key={field.key} className="card">
          <QuestionInput
            field={field}
            value={answers[field.key]}
            existingFile={existingFiles[field.key]}
            onChange={(value) => setAnswers((a) => ({ ...a, [field.key]: value }))}
            onFile={(file) => setFiles((f) => ({ ...f, [field.key]: file }))}
          />
        </div>
      ))}
      <Alert>{error}</Alert>
      <button className="btn-primary" disabled={busy}>
        {busy ? 'Sending…' : submitLabel}
      </button>
    </form>
  );
}
