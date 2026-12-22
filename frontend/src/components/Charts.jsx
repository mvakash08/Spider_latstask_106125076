// Recharts wrappers with one consistent look. Each chart also has a table view.
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';

export const BLUE = '#2a78d6';
export const ORANGE = '#eb6834';
const AXIS = { fontSize: 12, fill: '#64748b' };
const GRID = '#e2e8f0';

// Bar charts grow with the number of bars, so wrapped names never overlap.
const MIN_HEIGHT = 256;
const BAR_ROW_HEIGHT = 52;

export function ChartCard({ title, rows, columns, empty, barCount = 0, children }) {
  return (
    <section className="card min-w-0">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {empty ? (
        <p className="py-10 text-center text-sm text-slate-500">No data yet.</p>
      ) : (
        <>
          <div style={{ height: Math.max(MIN_HEIGHT, barCount * BAR_ROW_HEIGHT + 40) }}>
            <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
          </div>
          <details className="mt-3 text-sm">
            <summary className="link cursor-pointer">Show as table</summary>
            <div className="mt-2 max-h-56 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr>{columns.map(([key, label]) => <th key={key} className="py-1 pr-3">{label}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => (
                    <tr key={i} className="border-t border-slate-100">
                      {columns.map(([key]) => <td key={key} className="py-1 pr-3">{row[key]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}

export const StatusPie = ({ data, ...size }) => (
  <PieChart {...size}>
    <Pie isAnimationActive={false} data={data.filter((d) => d.count > 0)} dataKey="count" nameKey="name" innerRadius="50%" outerRadius="80%" stroke="#fff" strokeWidth={2}>
      {data.filter((d) => d.count > 0).map((d) => <Cell key={d.name} fill={d.color} />)}
    </Pie>
    <Tooltip />
    <Legend formatter={(name) => <span className="text-slate-700">{name} ({data.find((d) => d.name === name)?.count})</span>} />
  </PieChart>
);

// Horizontal bars keep long form and office names readable.
export const NamedBars = ({ data, series, ...size }) => (
  <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }} barGap={2} {...size}>
    <CartesianGrid horizontal={false} stroke={GRID} />
    <XAxis type="number" allowDecimals={false} tick={AXIS} />
    <YAxis type="category" dataKey="name" width={150} interval={0} tick={AXIS} />
    <Tooltip cursor={{ fill: '#f1f5f9' }} />
    {series.length > 1 && <Legend formatter={(name) => <span className="text-slate-700">{name}</span>} />}
    {series.map(([key, label, color]) => (
      <Bar isAnimationActive={false} key={key} dataKey={key} name={label} fill={color} radius={[0, 4, 4, 0]} maxBarSize={18} />
    ))}
  </BarChart>
);

export const TrendLines = ({ data, ...size }) => (
  <LineChart data={data} margin={{ left: -20, right: 8 }} {...size}>
    <CartesianGrid vertical={false} stroke={GRID} />
    <XAxis dataKey="date" tickFormatter={(d) => d.slice(5)} tick={AXIS} minTickGap={24} />
    <YAxis allowDecimals={false} tick={AXIS} />
    <Tooltip />
    <Legend formatter={(name) => <span className="text-slate-700">{name}</span>} />
    <Line isAnimationActive={false} dataKey="submitted" name="Submitted" stroke={BLUE} strokeWidth={2} dot={false} />
    <Line isAnimationActive={false} dataKey="completed" name="Completed" stroke={ORANGE} strokeWidth={2} dot={false} />
  </LineChart>
);
