import { Link } from 'react-router-dom';
import ApplicationList from '../../components/applications/ApplicationList.jsx';
import { Alert, Loadable, PageHeader, StatTile } from '../../components/ui/Feedback.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';

export default function StudentDashboard() {
  const { user } = useAuth();
  const forms = useFetch('/forms');
  const applications = useFetch('/applications');

  return (
    <>
      <PageHeader title={`Welcome, ${user.name}`} subtitle="Your applications at a glance.">
        <Link to="/forms" className="btn-primary">Browse forms</Link>
      </PageHeader>

      <Loadable state={applications}>
        {({ applications: list }) => {
          const count = (status) => list.filter((a) => a.status === status).length;
          const needsAction = count('correction_requested');
          return (
            <>
              {needsAction > 0 && (
                <Alert type="info">
                  {needsAction} application(s) need a correction from you. Open them below to see the feedback.
                </Alert>
              )}
              <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile label="Forms available" value={forms.data?.forms.length ?? '…'} />
                <StatTile label="In review" value={count('in_review')} />
                <StatTile label="Needs correction" value={needsAction} />
                <StatTile label="Completed" value={count('completed')} />
              </div>
              <h2 className="mb-3 font-semibold">Recent activity</h2>
              <ApplicationList applications={list.slice(0, 5)} empty="You have not submitted any applications." />
            </>
          );
        }}
      </Loadable>
    </>
  );
}
