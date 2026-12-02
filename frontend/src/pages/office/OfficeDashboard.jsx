// Office home: what is waiting for this office right now.
import { Link } from 'react-router-dom';
import ApplicationList from '../../components/applications/ApplicationList.jsx';
import { Loadable, PageHeader, StatTile } from '../../components/ui/Feedback.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';

export default function OfficeDashboard() {
  const { user } = useAuth();
  const inbox = useFetch('/applications?view=inbox');
  const forms = useFetch('/forms');
  const analytics = useFetch('/analytics');

  return (
    <>
      <PageHeader title={user.name} subtitle="Applications waiting for your review.">
        <Link to="/forms/new" className="btn-primary">Create form</Link>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Awaiting your review" value={inbox.data?.applications.length ?? '…'} />
        <StatTile label="Forms you issued" value={forms.data?.forms.length ?? '…'} />
        <StatTile label="Applications involved" value={analytics.data?.totals.submitted ?? '…'} />
        <StatTile label="Completed" value={analytics.data?.totals.completed ?? '…'} />
      </div>

      <h2 className="mb-3 font-semibold">Inbox</h2>
      <Loadable state={inbox}>
        {({ applications }) => <ApplicationList applications={applications} showStudent empty="Nothing is waiting for you." />}
      </Loadable>
    </>
  );
}
