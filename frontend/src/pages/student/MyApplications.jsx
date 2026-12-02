import { useState } from 'react';
import ApplicationList from '../../components/applications/ApplicationList.jsx';
import { Loadable, PageHeader } from '../../components/ui/Feedback.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { STATUS_META } from '../../utils.js';

export default function MyApplications() {
  const state = useFetch('/applications');
  const [status, setStatus] = useState('');

  return (
    <>
      <PageHeader title="My applications" subtitle="Open one to see its progress, feedback and result.">
        <select className="input w-auto" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {Object.entries(STATUS_META).map(([value, meta]) => (
            <option key={value} value={value}>{meta.label}</option>
          ))}
        </select>
      </PageHeader>
      <Loadable state={state}>
        {({ applications }) => (
          <ApplicationList applications={applications.filter((a) => !status || a.status === status)} empty="Nothing to show." />
        )}
      </Loadable>
    </>
  );
}
