// Small building blocks used on every page.
import { STATUS_META } from '../../utils.js';

export function PageHeader({ title, subtitle, children }) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children}
    </header>
  );
}

export const Spinner = () => (
  <div className="flex justify-center p-10" role="status" aria-label="Loading">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
  </div>
);

export function Alert({ children, type = 'error' }) {
  if (!children) return null;
  const style = {
    error: 'border-red-200 bg-red-50 text-red-800',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    info: 'border-amber-200 bg-amber-50 text-amber-900',
  }[type];
  return (
    <div role="alert" className={`mb-4 rounded-lg border px-4 py-3 text-sm ${style}`}>
      {children}
    </div>
  );
}

export const EmptyState = ({ title, children }) => (
  <div className="card border-dashed py-10 text-center">
    <p className="font-medium text-slate-700">{title}</p>
    {children && <div className="mt-2 text-sm text-slate-500">{children}</div>}
  </div>
);

export const StatusBadge = ({ status }) => (
  <span className={`chip ${STATUS_META[status]?.chip}`}>{STATUS_META[status]?.label ?? status}</span>
);

export const StatTile = ({ label, value }) => (
  <div className="card">
    <p className="text-sm text-slate-500">{label}</p>
    <p className="mt-1 text-3xl font-bold text-slate-900">{value}</p>
  </div>
);

// Wraps a page's useFetch result: spinner, then error, then content.
export function Loadable({ state, children }) {
  if (state.loading) return <Spinner />;
  if (state.error) return <Alert>{state.error}</Alert>;
  return children(state.data);
}
