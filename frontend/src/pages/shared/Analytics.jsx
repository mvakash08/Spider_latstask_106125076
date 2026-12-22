// Statistics computed by the server from real application records.
import { BLUE, ChartCard, NamedBars, ORANGE, StatusPie, TrendLines } from '../../components/Charts.jsx';
import { Loadable, PageHeader, StatTile } from '../../components/ui/Feedback.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { STATUS_META } from '../../utils.js';

function formatDuration(hours) {
  if (hours === null) return '—';
  return hours < 48 ? `${hours} h` : `${(hours / 24).toFixed(1)} days`;
}

export default function Analytics() {
  const { user } = useAuth();
  const state = useFetch('/analytics');

  return (
    <>
      <PageHeader title="Analytics" subtitle={user.role === 'admin' ? 'Institute-wide.' : 'Applications your office issued or takes part in.'} />
      <Loadable state={state}>
        {({ totals, byStatus, completedByForm, byOffice, trend }) => {
          const statusData = byStatus.map((s) => ({ name: STATUS_META[s.status].label, count: s.count, color: STATUS_META[s.status].color }));
          const officeSeries = [['received', 'Received', BLUE], ['completed', 'Completed', ORANGE]];
          return (
            <>
              <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
                <StatTile label="Submitted" value={totals.submitted} />
                <StatTile label="Completed" value={totals.completed} />
                <StatTile label="In progress" value={totals.inProgress} />
                <StatTile label="Rejected" value={totals.rejected} />
                <StatTile label="Avg. processing time" value={formatDuration(totals.averageProcessingHours)} />
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                <ChartCard title="Applications by status" rows={statusData} columns={[['name', 'Status'], ['count', 'Applications']]} empty={!totals.submitted}>
                  <StatusPie data={statusData} />
                </ChartCard>
                <ChartCard title="Completed applications by form" rows={completedByForm} columns={[['name', 'Form'], ['count', 'Completed']]} empty={!completedByForm.length} barCount={Math.min(completedByForm.length, 8)}>
                  <NamedBars data={completedByForm.slice(0, 8)} series={[['count', 'Completed', BLUE]]} />
                </ChartCard>
                <ChartCard title="By issuing department / office" rows={byOffice} columns={[['name', 'Office'], ['received', 'Received'], ['completed', 'Completed'], ['pendingNow', 'Pending now']]} empty={!byOffice.length} barCount={byOffice.filter((o) => o.received).length}>
                  <NamedBars data={byOffice.filter((o) => o.received)} series={officeSeries} />
                </ChartCard>
                <ChartCard title="Waiting on each office right now" rows={byOffice} columns={[['name', 'Office'], ['pendingNow', 'Pending']]} empty={!byOffice.some((o) => o.pendingNow)} barCount={byOffice.filter((o) => o.pendingNow).length}>
                  <NamedBars data={byOffice.filter((o) => o.pendingNow)} series={[['pendingNow', 'Pending', BLUE]]} />
                </ChartCard>
                <div className="min-w-0 lg:col-span-2">
                  <ChartCard title="Submissions and completions, last 30 days" rows={trend} columns={[['date', 'Date'], ['submitted', 'Submitted'], ['completed', 'Completed']]} empty={!totals.submitted}>
                    <TrendLines data={trend} />
                  </ChartCard>
                </div>
              </div>
            </>
          );
        }}
      </Loadable>
    </>
  );
}
