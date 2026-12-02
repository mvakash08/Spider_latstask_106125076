import { Link } from 'react-router-dom';
import { EmptyState, Loadable, PageHeader } from '../../components/ui/Feedback.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { describeWorkflow, formatDateTime } from '../../utils.js';

export default function AvailableForms() {
  const state = useFetch('/forms');

  return (
    <>
      <PageHeader title="Available forms" subtitle="Forms issued to your department and year." />
      <Loadable state={state}>
        {({ forms }) =>
          forms.length === 0 ? (
            <EmptyState title="No forms are open for you right now." />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {forms.map((form) => (
                <article key={form._id} className="card flex flex-col">
                  <h2 className="font-semibold">{form.title}</h2>
                  <p className="text-xs text-slate-500">Issued by {form.issuer.name}</p>
                  {form.description && <p className="mt-2 line-clamp-3 text-sm text-slate-600">{form.description}</p>}
                  <p className="mt-3 text-xs text-slate-500">Route: {describeWorkflow(form.workflow).join(' → ')}</p>
                  {form.deadline && <p className="text-xs text-amber-700">Closes {formatDateTime(form.deadline)}</p>}
                  <div className="mt-auto pt-4">
                    {form.hasActiveApplication ? (
                      <Link to="/applications" className="btn-secondary">Already in progress</Link>
                    ) : (
                      <Link to={`/forms/${form._id}/apply`} className="btn-primary">Apply</Link>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )
        }
      </Loadable>
    </>
  );
}
