import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/ui/Feedback.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { YEARS } from '../../utils.js';
import AuthShell from './AuthShell.jsx';

export default function Signup() {
  const { signup } = useAuth();
  const { data } = useFetch('/departments');
  const [values, setValues] = useState({ name: '', rollNumber: '', department: '', year: '', password: '' });
  const [error, setError] = useState('');
  const set = (e) => setValues({ ...values, [e.target.name]: e.target.value });
  const bind = (name) => ({ id: name, name, className: 'input', required: true, value: values[name], onChange: set });

  const submit = (e) => {
    e.preventDefault();
    setError('');
    signup(values).catch((err) => setError(err.message));
  };

  return (
    <AuthShell
      title="Student sign up"
      subtitle="Use your institute roll number."
      footer={
        <>
          Already registered? <Link to="/login" className="link">Log in</Link>
        </>
      }
    >
      <Alert>{error}</Alert>
      {data?.departments.length === 0 && (
        <Alert type="info">No departments exist yet. The administrator must add one before students can sign up.</Alert>
      )}
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input {...bind('name')} minLength={2} maxLength={80} />
        </div>
        <div>
          <label className="label" htmlFor="rollNumber">Roll number</label>
          <input {...bind('rollNumber')} inputMode="numeric" pattern="\d{9}" title="9 digits" placeholder="9 digits" />
        </div>
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <div>
            <label className="label" htmlFor="department">Department</label>
            <select {...bind('department')}>
              <option value="">Choose…</option>
              {data?.departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="year">Year</label>
            <select {...bind('year')}>
              <option value="">—</option>
              {YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input {...bind('password')} type="password" minLength={8} autoComplete="new-password" />
          <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>
        </div>
        <button className="btn-primary w-full">Create account</button>
      </form>
    </AuthShell>
  );
}
