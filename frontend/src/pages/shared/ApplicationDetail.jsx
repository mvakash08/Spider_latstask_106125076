// One application: answers, documents, DAG progress tracker, history, and role-specific actions.
import { useState } from 'react';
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

function CollapsibleSection({ title, summary, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="card">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <div>
          <h2 className="font-semibold text-slate-900">{title}</h2>
          {summary && <p className="text-xs text-slate-500">{summary}</p>}
        </div>
        <span className="shrink-0 text-xs font-medium text-slate-600">{open ? 'Hide ▲' : 'Show ▼'}</span>
      </button>
      {open && <div className="mt-4 border-t border-slate-100 pt-4">{children}</div>}
    </section>
  );
}

function AnswersList({ answers }) {
  return (
    <dl className="space-y-3">
      {answers.map((a) => (
        <div key={a.fieldKey}>
          <dt className="text-xs text-slate-500">{a.label}</dt>
          <dd className="text-sm break-words whitespace-pre-line">{formatAnswer(a.value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function ApplicationDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const state = useFetch(`/applications/${id}`);

  return (
    <Loadable state={state}>
      {({ application, documents, fields, canDecide, decidableNodeIds = [], completeByNode = {} }) => {
        const isStudent = user.role === 'student';
        const correctionStages = application.stages.filter((s) => s.status === 'correction_requested');
        const rejectedStage = application.stages.find((s) => s.status === 'rejected');
        const finalStage = application.stages
          .filter((s) => s.status === 'approved' && s.decidedAt)
          .sort((a, b) => new Date(b.decidedAt) - new Date(a.decidedAt))[0];
        const needsCorrection = isStudent && application.status === 'correction_requested';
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

            {needsCorrection &&
              correctionStages.map((st, idx) => (
                <Alert key={st.nodeId || idx} type="info">
                  <b>{st.officeName} asked for a correction:</b> {st.remarks}
                </Alert>
              ))}
            {application.status === 'completed' && (
              <Alert type="success">
                Completed on {formatDateTime(application.completedAt)}.
                {finalStage?.remarks && ` Final remarks: ${finalStage.remarks}`}
              </Alert>
            )}
            {application.status === 'rejected' && rejectedStage && (
              <Alert>
                Rejected by {rejectedStage.officeName}: {rejectedStage.remarks}
              </Alert>
            )}

            <div className="grid items-start gap-5 lg:grid-cols-[1fr_24rem]">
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

                {needsCorrection && (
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
                )}

                {isStudent ? (
                  <CollapsibleSection
                    title="Submitted application"
                    summary={`${application.answers.length} answer(s) · ${submitted.length} document(s)`}
                  >
                    <div className="space-y-5">
                      <div>
                        <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Answers</h3>
                        <AnswersList answers={application.answers} />
                      </div>
                      <div>
                        <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                          Supporting documents
                        </h3>
                        <DocumentList documents={submitted} fields={fields} />
                      </div>
                    </div>
                  </CollapsibleSection>
                ) : (
                  <>
                    <section className="card">
                      <h2 className="mb-3 font-semibold">Answers</h2>
                      <AnswersList answers={application.answers} />
                    </section>
                    <section className="card">
                      <h2 className="mb-3 font-semibold">Supporting documents</h2>
                      <DocumentList documents={submitted} fields={fields} />
                    </section>
                  </>
                )}

                {canDecide && (
                  <DecisionPanel
                    key={`${application.__v}:${decidableNodeIds.join(',')}`}
                    application={application}
                    decidableNodeIds={decidableNodeIds}
                    completeByNode={completeByNode}
                    onDone={state.reload}
                  />
                )}
              </div>

              <aside className="space-y-5">
                <section className="card">
                  <h2 className="mb-3 font-semibold">Progress</h2>
                  <ProgressTracker
                    stages={application.stages}
                    edges={application.edges || []}
                    applicationStatus={application.status}
                  />
                </section>
                {isStudent ? (
                  <CollapsibleSection title="History" summary={`${application.history.length} update(s)`}>
                    <History history={application.history} />
                  </CollapsibleSection>
                ) : (
                  <section className="card">
                    <h2 className="mb-3 font-semibold">History</h2>
                    <History history={application.history} />
                  </section>
                )}
              </aside>
            </div>
          </>
        );
      }}
    </Loadable>
  );
}
