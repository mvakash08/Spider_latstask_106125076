// Create or edit a form: questions, audience, and interactive DAG workflow.
import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import FieldEditor from '../../components/forms/FieldEditor.jsx';
import WorkflowEditor from '../../components/forms/WorkflowEditor.jsx';
import { Alert, Loadable, PageHeader } from '../../components/ui/Feedback.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { YEARS } from '../../utils.js';
import { validateWorkflowGraph } from '../../workflowGraph.js';
import { draftFromForm, draftFromTemplate, draftToPayload, emptyDraft, newField } from './formDraft.js';

// Loads what the builder needs, then renders it.
export default function FormBuilder() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const cloneId = !id ? searchParams.get('from') : null;
  const sourceId = id || cloneId;

  const { user } = useAuth();
  const directory = useFetch('/offices/directory');
  const templates = useFetch(!id ? '/forms/templates' : '/health');
  const existing = useFetch(sourceId ? `/forms/${sourceId}` : '/health');

  return (
    <Loadable state={directory}>
      {({ offices }) => (
        <Loadable state={templates}>
          {(tplData) => (
            <Loadable state={existing}>
              {(data) =>
                id && data.hasSubmissions ? (
                  <Alert type="info">
                    This form already has submissions, so its questions and workflow are locked. You can duplicate it from Issued forms to create an editable copy.
                  </Alert>
                ) : (
                  <Builder
                    id={id}
                    offices={offices}
                    templates={tplData.templates || []}
                    issuerId={user.id}
                    initial={sourceId ? draftFromForm(data.form, user.id) : emptyDraft(user.id)}
                  />
                )
              }
            </Loadable>
          )}
        </Loadable>
      )}
    </Loadable>
  );
}

function Builder({ id, offices, templates, issuerId, initial }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState(initial);
  const [selectedTemplate, setSelectedTemplate] = useState('');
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

  const applyTemplate = (templateId) => {
    setSelectedTemplate(templateId);
    const tpl = templates.find((t) => t.id === templateId);
    if (tpl) setDraft(draftFromTemplate(tpl, issuerId));
  };

  const officeNames = useMemo(() => new Map(offices.map((o) => [String(o.id), o.name])), [offices]);
  const departmentNames = useMemo(
    () => new Map(offices.filter((o) => o.officeType === 'department').map((d) => [String(d.id), d.name])),
    [offices]
  );

  const workflowValidation = useMemo(
    () =>
      validateWorkflowGraph(draft.workflow, {
        audience: { departments: draft.departments, years: draft.years },
        officeNames,
        departmentNames,
      }),
    [draft.workflow, draft.departments, draft.years, officeNames, departmentNames]
  );

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!workflowValidation.valid) {
      setError(workflowValidation.errors[0]);
      return;
    }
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
    <form onSubmit={submit} className="max-w-5xl space-y-5">
      <PageHeader title={id ? 'Edit form' : 'Create a form'} subtitle="Students see it as soon as you issue it." />

      {!id && templates.length > 0 && (
        <section className="card space-y-2">
          <label className="label" htmlFor="form-template">Start from a standard NIT-T template (optional)</label>
          <select
            id="form-template"
            className="input"
            value={selectedTemplate}
            onChange={(e) => applyTemplate(e.target.value)}
          >
            <option value="">Blank form (build from scratch)</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.category}: {t.title}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500">
            Includes standard linear NIT-T forms plus conditional/parallel DAG examples (Hostel Vacation, Workshop Approval, Core Lab Safety).
          </p>
        </section>
      )}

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
        <p className="mb-3 text-sm text-slate-500">Leave a group unticked to include everyone. Workflow validation checks every eligible cohort.</p>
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
        <h2 className="mb-3 font-semibold">4. Approval workflow (DAG builder)</h2>
        <WorkflowEditor
          workflow={draft.workflow}
          offices={offices}
          issuerId={issuerId}
          validation={workflowValidation}
          onChange={(workflow) => set({ workflow })}
        />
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
      <button className="btn-primary" disabled={busy || !workflowValidation.valid}>
        {id ? 'Save changes' : 'Issue form'}
      </button>
    </form>
  );
}
