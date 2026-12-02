// Admin home: add, remove and restore department/office accounts.
import { useState } from 'react';
import { api } from '../../api/client.js';
import { Alert, EmptyState, Loadable, PageHeader } from '../../components/ui/Feedback.jsx';
import { useFetch } from '../../hooks/useFetch.js';

const EMPTY = { name: '', loginId: '', officeType: 'department', password: '' };

export default function Offices() {
  const state = useFetch('/offices');
  const [values, setValues] = useState(EMPTY);
  const [message, setMessage] = useState({ type: 'error', text: '' });
  const set = (e) => setValues({ ...values, [e.target.name]: e.target.value });

  // Runs an action, shows the result and refreshes the list.
  const run = async (action, success) => {
    try {
      await action();
      setMessage({ type: 'success', text: success });
      await state.reload();
      return true;
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
      return false;
    }
  };

  const create = async (e) => {
    e.preventDefault();
    if (await run(() => api.post('/offices', values), `${values.name} was added.`)) setValues(EMPTY);
  };

  const remove = (office) => {
    if (!window.confirm(`Remove ${office.name}? It will no longer be able to log in.`)) return;
    run(() => api.delete(`/offices/${office.id}`), `${office.name} was removed.`);
  };

  return (
    <>
      <PageHeader title="Departments & offices" subtitle="Each entity has exactly one account." />
      <Alert type={message.type}>{message.text}</Alert>

      <form onSubmit={create} className="card mb-6 grid gap-3 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Add an account</h2>
        <label className="label">
          Name
          <input name="name" className="input mt-1" required placeholder="Hostel Office" value={values.name} onChange={set} />
        </label>
        <label className="label">
          Type
          <select name="officeType" className="input mt-1" value={values.officeType} onChange={set}>
            <option value="department">Academic department</option>
            <option value="office">Institute office</option>
          </select>
        </label>
        <label className="label">
          Login ID
          <input name="loginId" className="input mt-1" required placeholder="hostel" value={values.loginId} onChange={set} />
        </label>
        <label className="label">
          Initial password
          <input name="password" type="password" className="input mt-1" required minLength={8} autoComplete="new-password" value={values.password} onChange={set} />
        </label>
        <div className="sm:col-span-2">
          <button className="btn-primary">Add account</button>
        </div>
      </form>

      <Loadable state={state}>
        {({ offices }) =>
          offices.length === 0 ? (
            <EmptyState title="No departments or offices yet.">Add your first one above.</EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
              {offices.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                  <div>
                    <p className="font-medium">
                      {o.name}
                      {!o.isActive && <span className="chip ml-2 bg-slate-200 text-slate-600">Removed</span>}
                    </p>
                    <p className="text-sm text-slate-500">
                      {o.officeType === 'department' ? 'Department' : 'Office'} · login ID: {o.loginId}
                    </p>
                  </div>
                  {o.isActive ? (
                    <button className="btn-danger" onClick={() => remove(o)}>Remove</button>
                  ) : (
                    <button className="btn-secondary" onClick={() => run(() => api.post(`/offices/${o.id}/restore`), `${o.name} was restored.`)}>
                      Restore
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </Loadable>
    </>
  );
}
