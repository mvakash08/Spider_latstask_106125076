// All submissions of one form, plus changing its deadline.
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import ApplicationList from '../../components/applications/ApplicationList.jsx';
import { Alert, Loadable, PageHeader } from '../../components/ui/Feedback.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { formatDateTime } from '../../utils.js';

export default function FormSubmissions() {
  const { id } = useParams();
  const state = useFetch(`/forms/${id}/applications`);
  const [deadline, setDeadline] = useState('');
  const [error, setError] = useState('');

  const saveDeadline = async (value) => {
    setError('');
    try {
      await api.patch(`/forms/${id}/settings`, { deadline: value ? new Date(value).toISOString() : null });
      setDeadline('');
      await state.reload();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <Loadable state={state}>
      {({ form, applications }) => (
        <>
          <PageHeader title={form.title} subtitle={`${applications.length} submission(s)`} />
          <Alert>{error}</Alert>
          <div className="card mb-4 flex flex-wrap items-end gap-2">
            <label className="label mb-0">
              Deadline: {form.deadline ? formatDateTime(form.deadline) : 'none'}
              <input type="datetime-local" className="input mt-1" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </label>
            <button className="btn-secondary" disabled={!deadline} onClick={() => saveDeadline(deadline)}>Set deadline</button>
            {form.deadline && (
              <button className="btn-secondary" onClick={() => saveDeadline(null)}>Remove deadline</button>
            )}
          </div>
          <ApplicationList applications={applications} showStudent empty="No submissions yet." />
        </>
      )}
    </Loadable>
  );
}
