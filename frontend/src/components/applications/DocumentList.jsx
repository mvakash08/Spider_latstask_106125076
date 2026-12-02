import { useState } from 'react';
import { downloadDocument } from '../../api/client.js';
import { formatSize } from '../../utils.js';
import { Alert } from '../ui/Feedback.jsx';

export default function DocumentList({ documents, fields = [] }) {
  const [error, setError] = useState('');
  const labelOf = (doc) =>
    doc.kind === 'outcome' ? 'Result document' : fields.find((f) => f.key === doc.fieldKey)?.label ?? 'Document';

  const download = (doc) => {
    setError('');
    downloadDocument(doc).catch((e) => setError(e.message));
  };

  if (documents.length === 0) return <p className="text-sm text-slate-500">No documents.</p>;
  return (
    <>
      <Alert>{error}</Alert>
      <ul className="space-y-2">
        {documents.map((doc) => (
          <li key={doc._id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {labelOf(doc)}
                {doc.superseded && <span className="chip ml-2 bg-slate-100 text-slate-600">Replaced</span>}
              </p>
              <p className="truncate text-xs text-slate-500">
                {doc.originalName} · {formatSize(doc.size)}
              </p>
            </div>
            <button className="btn-secondary shrink-0" onClick={() => download(doc)}>
              Download
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
