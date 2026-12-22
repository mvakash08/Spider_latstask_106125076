import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/ui/Feedback.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { decodeRollNumber } from '../../rollNumber.js';
import AuthShell from './AuthShell.jsx';

const YEAR_LABELS = { 1: 'First year', 2: 'Second year', 3: 'Third year', 4: 'Fourth year' };

export default function Signup() {
  const { signup } = useAuth();
  const [values, setValues] = useState({ name: '', rollNumber: '', password: '' });
  const [error, setError] = useState('');
  const set = (e) => setValues({ ...values, [e.target.name]: e.target.value });
  const bind = (name) => ({ id: name, name, className: 'input', required: true, value: values[name], onChange: set });

  const decoded = decodeRollNumber(values.rollNumber);

  const submit = (e) => {
    e.preventDefault();
    setError('');
    if (!decoded?.valid) {
      setError(decoded?.reason || 'Enter a valid 9-digit NIT-T B.Tech roll number.');
      return;
    }
    signup(values).catch((err) => setError(err.message));
  };

  return (
    <AuthShell
      title="Student sign up"
      subtitle="Use your NIT-T B.Tech roll number (DDD1YYSSS)."
      footer={
        <>
          Already registered? <Link to="/login" className="link">Log in</Link>
        </>
      }
    >
      <Alert>{error}</Alert>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input {...bind('name')} minLength={2} maxLength={80} />
        </div>
        <div>
          <label className="label" htmlFor="rollNumber">Roll number</label>
          <input
            {...bind('rollNumber')}
            inputMode="numeric"
            maxLength={9}
            pattern="\d{3}1\d{5}"
            title="9-digit NIT-T B.Tech roll number (e.g. 106125076)"
            placeholder="e.g. 106125076"
          />
          {decoded?.valid && (
            <p className="mt-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              {decoded.department} · {YEAR_LABELS[decoded.year]} (Batch {decoded.admissionYear}–{decoded.passoutYear})
            </p>
          )}
          {decoded && !decoded.valid && values.rollNumber.length === 9 && (
            <p className="mt-1.5 text-xs text-red-700">{decoded.reason}</p>
          )}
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
