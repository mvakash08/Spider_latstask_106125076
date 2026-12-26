import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import AnswerForm from '../../components/forms/AnswerForm.jsx';
import { Loadable, PageHeader } from '../../components/ui/Feedback.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { describeWorkflow } from '../../utils.js';

export default function ApplyForm() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const state = useFetch(`/forms/${id}`);

  const submit = async (body) => {
    const result = await api.post(`/forms/${id}/applications`, body);
    navigate(`/applications/${result.id}`);
  };

  return (
    <Loadable state={state}>
      {({ form }) => (
        <div className="max-w-2xl">
          <PageHeader title={form.title} subtitle={`Issued by ${form.issuer.name}`} />
          {form.description && <p className="mb-3 text-sm whitespace-pre-line text-slate-600">{form.description}</p>}
          <p className="mb-5 text-sm text-slate-500">
            Your route: {describeWorkflow(form.workflow, user).join(' → ')} → Completion
          </p>
          <AnswerForm fields={form.fields} submitLabel="Submit application" onSubmit={submit} />
        </div>
      )}
    </Loadable>
  );
}
