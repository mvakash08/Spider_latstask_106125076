import ApplicationList from '../../components/applications/ApplicationList.jsx';
import { Loadable, PageHeader } from '../../components/ui/Feedback.jsx';
import { useFetch } from '../../hooks/useFetch.js';

export default function Processed() {
  const state = useFetch('/applications');
  return (
    <>
      <PageHeader title="All applications" subtitle="Everything that has reached your office, including past decisions." />
      <Loadable state={state}>
        {({ applications }) => <ApplicationList applications={applications} showStudent empty="No applications have reached you yet." />}
      </Loadable>
    </>
  );
}
