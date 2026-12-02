// Sidebar on laptops, slide-down menu on phones.
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const NAV = {
  student: [['/', 'Dashboard'], ['/forms', 'Available forms'], ['/applications', 'My applications']],
  office: [['/', 'Dashboard'], ['/forms', 'Issued forms'], ['/processed', 'All applications'], ['/analytics', 'Analytics']],
  admin: [['/', 'Departments & offices'], ['/analytics', 'Analytics']],
};
const ROLE_LABEL = { student: 'Student', office: 'Department / Office', admin: 'Administrator' };

export function Brand() {
  return (
    <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-sm text-white">SF</span>
      SpiderForms
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-slate-200 bg-white md:fixed md:inset-y-0 md:w-60 md:border-r md:border-b-0">
        <div className="flex items-center justify-between p-4">
          <Brand />
          <button className="btn-secondary md:hidden" onClick={() => setOpen(!open)} aria-expanded={open}>
            Menu
          </button>
        </div>

        <div className={`${open ? 'block' : 'hidden'} px-3 pb-4 md:flex md:h-[calc(100%-4rem)] md:flex-col`}>
          <nav className="space-y-1">
            {NAV[user.role].map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-4 border-t border-slate-200 pt-4 md:mt-auto">
            <p className="truncate px-3 text-sm font-semibold">{user.name}</p>
            <p className="px-3 text-xs text-slate-500">
              {ROLE_LABEL[user.role]}
              {user.role === 'student' && ` · ${user.loginId}`}
            </p>
            {user.role === 'student' && (
              <p className="px-3 text-xs text-slate-500">
                {user.department} · Year {user.year}
              </p>
            )}
            <button className="btn-secondary mt-3 w-full" onClick={logout}>
              Log out
            </button>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 md:ml-60 md:p-8">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
