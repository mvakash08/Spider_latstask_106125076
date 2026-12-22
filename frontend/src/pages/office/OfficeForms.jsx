// Issued forms: view submissions, edit, close/reopen, delete.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { Alert, EmptyState, Loadable, PageHeader } from '../../components/ui/Feedback.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { formatDate, formatDateTime } from '../../utils.js';

export default function OfficeForms() {
  const state = useFetch('/forms');
  const [error, setError] = useState('');

  const run = async (action) => {
    setError('');
    try {
      await action();
      await state.reload();
    } catch (e) {
      setError(e.message);
    }
  };

  const isExpired = (form) => form.deadline && new Date(form.deadline) <= new Date();

  const setStatus = (form, status) =>
    // Reopening an expired form also clears its old deadline.
    run(() =>
      api.patch(`/forms/${form._id}/settings`, status === 'open' && isExpired(form) ? { status, deadline: null } : { status })
    );

  const remove = (form) => {
    if (window.confirm(`Delete "${form.title}" permanently?`)) run(() => api.delete(`/forms/${form._id}`));
  };

  return (
    <>
      <PageHeader title="Issued forms">
        <Link to="/forms/new" className="btn-primary">Create form</Link>
      </PageHeader>
      <Alert>{error}</Alert>
      <Loadable state={state}>
        {({ forms }) =>
          forms.length === 0 ? (
            <EmptyState title="You have not issued any forms yet." />
          ) : (
            <div className="space-y-3">
              {forms.map((form) => {
                const open = form.status === 'open' && !isExpired(form);
                return (
                  <article key={form._id} className="card">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="font-semibold">{form.title}</h2>
                        <p className="text-sm text-slate-500">
                          Issued {formatDate(form.createdAt)} · {form.submissionCount} submission(s)
                          {form.deadline && ` · deadline ${formatDateTime(form.deadline)}`}
                        </p>
                      </div>
                      <span className={`chip ${open ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                        {open ? 'Open' : 'Closed'}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link to={`/forms/${form._id}/submissions`} className="btn-secondary">View submissions</Link>
                      {form.submissionCount === 0 && (
                        <Link to={`/forms/${form._id}/edit`} className="btn-secondary">Edit</Link>
                      )}
                      <Link to={`/forms/new?from=${form._id}`} className="btn-secondary">Duplicate</Link>
                      <button className="btn-secondary" onClick={() => setStatus(form, open ? 'closed' : 'open')}>
                        {open ? 'Close' : 'Reopen'}
                      </button>
                      {form.submissionCount === 0 && (
                        <button className="btn-danger" onClick={() => remove(form)}>Delete</button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )
        }
      </Loadable>
    </>
  );
}
