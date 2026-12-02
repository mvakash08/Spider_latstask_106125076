// Create or edit a form: questions, audience and workflow.
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import FieldEditor from '../../components/forms/FieldEditor.jsx';
import WorkflowEditor from '../../components/forms/WorkflowEditor.jsx';
import { Alert, Loadable, PageHeader } from '../../components/ui/Feedback.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { YEARS } from '../../utils.js';
import { draftFromForm, draftToPayload, emptyDraft, newField } from './formDraft.js';

// Loads what the builder needs, then renders it.
export default function FormBuilder() {
  const { id } = useParams();
  const { user } = useAuth();
  const directory = useFetch('/offices/directory');
  const existing = useFetch(id ? `/forms/${id}` : '/health');

  return (
    <Loadable state={directory}>
      {({ offices }) => (
        <Loadable state={existing}>
          {(data) =>
            data.hasSubmissions ? (
              <Alert type="info">This form already has submissions, so its questions and workflow are locked.</Alert>
            ) : (
              <Builder id={id} offices={offices} issuerId={user.id} initial={id ? draftFromForm(data.form, user.id) : emptyDraft()} />
            )
          }
        </Loadable>
      )}
    </Loadable>
  );
}

function Builder({ id, offices, issuerId, initial }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const toggle = (key, value) =>
    set({ [key]: draft[key].includes(value) ? draft[key].filter((v) => v !== value) : [...draft[key], value] });

  const setFields = (fields) => set({ fields });
  const moveField = (index, step) => {
    const next = [...draft.fields];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    setFields(next);
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const payload = draftToPayload(draft);
      await (id ? api.put(`/forms/${id}`, payload) : api.post('/forms', payload));
      navigate('/forms');
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-5">
      <PageHeader title={id ? 'Edit form' : 'Create a form'} subtitle="Students see it as soon as you issue it." />

      <section className="card space-y-3">
        <h2 className="font-semibold">1. Details</h2>
        <input className="input" required maxLength={150} placeholder="Form title, e.g. On-Duty (OD) request" aria-label="Title" value={draft.title} onChange={(e) => set({ title: e.target.value })} />
        <textarea className="input" rows={3} maxLength={2000} placeholder="Instructions for students (optional)" aria-label="Description" value={draft.description} onChange={(e) => set({ description: e.target.value })} />
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">2. Questions</h2>
        {draft.fields.map((field, index) => (
          <FieldEditor
            key={field.id}
            field={field}
            index={index}
            total={draft.fields.length}
            onChange={(next) => setFields(draft.fields.map((f, i) => (i === index ? next : f)))}
            onMove={(step) => moveField(index, step)}
            onRemove={() => setFields(draft.fields.filter((_, i) => i !== index))}
          />
        ))}
        <button type="button" className="btn-secondary" onClick={() => setFields([...draft.fields, newField()])}>
          + Add question
        </button>
      </section>

      <section className="card">
        <h2 className="mb-1 font-semibold">3. Who can apply</h2>
        <p className="mb-3 text-sm text-slate-500">Leave a group unticked to include everyone.</p>
        <p className="label">Departments</p>
        <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1">
          {offices.filter((o) => o.officeType === 'department').map((d) => (
            <label key={d.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.departments.includes(d.id)} onChange={() => toggle('departments', d.id)} />
              {d.name}
            </label>
          ))}
        </div>
        <p className="label">Academic years</p>
        <div className="flex flex-wrap gap-4">
          {YEARS.map((year) => (
            <label key={year} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.years.includes(year)} onChange={() => toggle('years', year)} />
              Year {year}
            </label>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">4. Approval workflow</h2>
        <WorkflowEditor stages={draft.stages} offices={offices} issuerId={issuerId} onChange={(stages) => set({ stages })} />
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">5. Settings</h2>
        <label className="label">
          Deadline (optional)
          <input type="datetime-local" className="input mt-1 sm:w-64" value={draft.deadline} onChange={(e) => set({ deadline: e.target.value })} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={draft.allowMultiple} onChange={(e) => set({ allowMultiple: e.target.checked })} />
          Allow a student to have several applications in progress at once
        </label>
      </section>

      <Alert>{error}</Alert>
      <button className="btn-primary" disabled={busy}>{id ? 'Save changes' : 'Issue form'}</button>
    </form>
  );
}
