// One application: answers, documents, progress, history, and role-specific actions.
import { useParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import DecisionPanel from '../../components/applications/DecisionPanel.jsx';
import DocumentList from '../../components/applications/DocumentList.jsx';
import History from '../../components/applications/History.jsx';
import ProgressTracker from '../../components/applications/ProgressTracker.jsx';
import AnswerForm from '../../components/forms/AnswerForm.jsx';
import { Alert, Loadable, PageHeader, StatusBadge } from '../../components/ui/Feedback.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { formatAnswer, formatDateTime } from '../../utils.js';

export default function ApplicationDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const state = useFetch(`/applications/${id}`);

  return (
    <Loadable state={state}>
      {({ application, documents, fields, canDecide }) => {
        const stage = application.stages[application.currentStage];
        const needsCorrection = user.role === 'student' && application.status === 'correction_requested';
        const outcome = documents.filter((d) => d.kind === 'outcome');
        const submitted = documents.filter((d) => d.kind === 'submission');

        return (
          <>
            <PageHeader
              title={application.formTitle}
              subtitle={`Issued by ${application.issuer.name} · Submitted ${formatDateTime(application.submittedAt)}`}
            >
              <StatusBadge status={application.status} />
            </PageHeader>

            {needsCorrection && (
              <Alert type="info">
                <b>{stage.officeName} asked for a correction:</b> {stage.remarks}
              </Alert>
            )}
            {application.status === 'completed' && (
              <Alert type="success">
                Completed on {formatDateTime(application.completedAt)}.{stage.remarks && ` Final remarks: ${stage.remarks}`}
              </Alert>
            )}
            {application.status === 'rejected' && (
              <Alert>
                Rejected by {stage.officeName}: {stage.remarks}
              </Alert>
            )}

            <div className="grid items-start gap-5 lg:grid-cols-[1fr_20rem]">
              <div className="space-y-5">
                {outcome.length > 0 && (
                  <section className="card">
                    <h2 className="mb-3 font-semibold">Outcome</h2>
                    <DocumentList documents={outcome} />
                  </section>
                )}

                <section className="card">
                  <h2 className="mb-1 font-semibold">Applicant</h2>
                  <p className="text-sm text-slate-600">
                    {application.student.name} · {application.student.loginId} · {application.student.department?.name} · Year{' '}
                    {application.student.year}
                  </p>
                </section>

                {needsCorrection ? (
                  <section>
                    <h2 className="mb-3 font-semibold">Correct and resubmit</h2>
                    <AnswerForm
                      fields={fields}
                      initialAnswers={Object.fromEntries(application.answers.map((a) => [a.fieldKey, a.value]))}
                      existingFiles={Object.fromEntries(submitted.filter((d) => !d.superseded).map((d) => [d.fieldKey, d.originalName]))}
                      submitLabel="Resubmit application"
                      onSubmit={async (body) => {
                        await api.put(`/applications/${id}`, body);
                        await state.reload();
                      }}
                    />
                  </section>
                ) : (
                  <section className="card">
                    <h2 className="mb-3 font-semibold">Answers</h2>
                    <dl className="space-y-3">
                      {application.answers.map((a) => (
                        <div key={a.fieldKey}>
                          <dt className="text-xs text-slate-500">{a.label}</dt>
                          <dd className="text-sm break-words whitespace-pre-line">{formatAnswer(a.value)}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}

                <section className="card">
                  <h2 className="mb-3 font-semibold">Supporting documents</h2>
                  <DocumentList documents={submitted} fields={fields} />
                </section>

                {canDecide && <DecisionPanel key={application.__v} application={application} onDone={state.reload} />}
              </div>

              <aside className="space-y-5">
                <section className="card">
                  <h2 className="mb-3 font-semibold">Progress</h2>
                  <ProgressTracker stages={application.stages} />
                </section>
                <section className="card">
                  <h2 className="mb-3 font-semibold">History</h2>
                  <History history={application.history} />
                </section>
              </aside>
            </div>
          </>
        );
      }}
    </Loadable>
  );
}
