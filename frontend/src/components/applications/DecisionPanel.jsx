// Approve, reject or ask for corrections on a pending DAG node.
import { useState } from 'react';
import { api } from '../../api/client.js';
import { FILE_ACCEPT, MAX_FILE_BYTES } from '../../utils.js';
import { Alert } from '../ui/Feedback.jsx';

export default function DecisionPanel({ application, decidableNodeIds = [], completeByNode = {}, onDone }) {
  const [selectedNodeId, setSelectedNodeId] = useState(decidableNodeIds[0] ?? '');
  const [remarks, setRemarks] = useState('');
  const [outcome, setOutcome] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const nodeId = decidableNodeIds.includes(selectedNodeId) ? selectedNodeId : decidableNodeIds[0] ?? '';
  const isFinal = Boolean(completeByNode[nodeId]);
  const otherPending = application.stages.some((s) => s.status === 'pending' && s.nodeId !== nodeId);
  const wouldUnlockNext = application.stages.some((s) => {
    if (s.status !== 'waiting') return false;
    const parents = (application.edges || []).filter((e) => e.active !== false && e.to === s.nodeId).map((e) => e.from);
    return (
      parents.includes(nodeId) &&
      parents.every((p) => p === 'start' || p === nodeId || application.stages.find((st) => st.nodeId === p)?.status === 'approved')
    );
  });
  const waitingOnSiblings = !isFinal && !wouldUnlockNext;

  const decide = async (decision) => {
    setError('');
    if (decision !== 'approve' && !remarks.trim()) return setError('Please add remarks explaining your decision.');
    if (decision === 'reject' && !window.confirm('Reject this application? Any remaining stages will be cancelled.')) return;
    if (outcome && outcome.size > MAX_FILE_BYTES) return setError('The result document must be 5 MB or smaller.');

    const body = new FormData();
    body.append('decision', decision);
    body.append('remarks', remarks);
    body.append('version', application.__v);
    if (nodeId) body.append('nodeId', nodeId);
    if (outcome && decision === 'approve' && isFinal) body.append('outcome', outcome);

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
      {decidableNodeIds.length > 1 && (
        <label className="label mb-3">
          Stage to decide
          <select className="input mt-1" value={nodeId} onChange={(e) => setSelectedNodeId(e.target.value)}>
            {decidableNodeIds.map((nid) => {
              const st = application.stages.find((s) => s.nodeId === nid);
              return <option key={nid} value={nid}>{st?.officeName ?? nid}</option>;
            })}
          </select>
        </label>
      )}
      <Alert>{error}</Alert>
      <label className="label" htmlFor="remarks">
        Remarks <span className="font-normal text-slate-500">(required to reject or request correction)</span>
      </label>
      <textarea id="remarks" className="input" rows={3} maxLength={1000} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
      {isFinal && (
        <div className="mt-3">
          <label className="label" htmlFor="outcome">
            Result document <span className="font-normal text-slate-500">(optional, sent with final approval)</span>
          </label>
          <input id="outcome" type="file" accept={FILE_ACCEPT} className="input" onChange={(e) => setOutcome(e.target.files[0] ?? null)} />
        </div>
      )}
      {!isFinal && otherPending && (
        <p className="mt-2 text-xs text-slate-500">
          Other parallel office branch(es) are still reviewing this application. Dependent stages unlock only once all active branches approve.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-primary" disabled={busy} onClick={() => decide('approve')}>
          {isFinal ? 'Approve and complete' : waitingOnSiblings ? 'Approve (waiting on other branches)' : 'Approve and forward'}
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
