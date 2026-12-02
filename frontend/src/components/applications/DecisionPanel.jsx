// Approve, reject or ask for corrections. Shown only to the office whose turn it is.
import { useState } from 'react';
import { api } from '../../api/client.js';
import { FILE_ACCEPT, MAX_FILE_BYTES } from '../../utils.js';
import { Alert } from '../ui/Feedback.jsx';

export default function DecisionPanel({ application, onDone }) {
  const [remarks, setRemarks] = useState('');
  const [outcome, setOutcome] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isFinal = application.currentStage === application.stages.length - 1;

  const decide = async (decision) => {
    setError('');
    if (decision !== 'approve' && !remarks.trim()) return setError('Please add remarks explaining your decision.');
    if (decision === 'reject' && !window.confirm('Reject this application? This cannot be undone.')) return;
    if (outcome && outcome.size > MAX_FILE_BYTES) return setError('The result document must be 5 MB or smaller.');

    const body = new FormData();
    body.append('decision', decision);
    body.append('remarks', remarks);
    body.append('version', application.__v);
    if (outcome && decision === 'approve') body.append('outcome', outcome);

    setBusy(true);
    try {
      await api.post(`/applications/${application._id}/decision`, body);
      await onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <section className="card border-indigo-200">
      <h2 className="mb-3 font-semibold">Your decision</h2>
      <Alert>{error}</Alert>
      <label className="label" htmlFor="remarks">
        Remarks <span className="font-normal text-slate-500">(required to reject or request correction)</span>
      </label>
      <textarea id="remarks" className="input" rows={3} maxLength={1000} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
      {isFinal && (
        <div className="mt-3">
          <label className="label" htmlFor="outcome">
            Result document <span className="font-normal text-slate-500">(optional, sent with approval)</span>
          </label>
          <input id="outcome" type="file" accept={FILE_ACCEPT} className="input" onChange={(e) => setOutcome(e.target.files[0] ?? null)} />
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-primary" disabled={busy} onClick={() => decide('approve')}>
          {isFinal ? 'Approve and complete' : 'Approve and forward'}
        </button>
        <button className="btn-secondary" disabled={busy} onClick={() => decide('request_correction')}>
          Request correction
        </button>
        <button className="btn-danger" disabled={busy} onClick={() => decide('reject')}>
          Reject
        </button>
      </div>
    </section>
  );
}
