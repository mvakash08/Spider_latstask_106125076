import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/ui/Feedback.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import AuthShell from './AuthShell.jsx';

export default function Login() {
  const { login } = useAuth();
  const [values, setValues] = useState({ loginId: '', password: '' });
  const [error, setError] = useState('');
  const set = (e) => setValues({ ...values, [e.target.name]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    setError('');
    login(values).catch((err) => setError(err.message));
  };

  return (
    <AuthShell
      title="Log in"
      subtitle="Students, departments, offices and administrators."
      footer={
        <>
          New student? <Link to="/signup" className="link">Create an account</Link>
        </>
      }
    >
      <Alert>{error}</Alert>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="loginId">Roll number or login ID</label>
          <input id="loginId" name="loginId" className="input" required autoComplete="username" value={values.loginId} onChange={set} />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" className="input" required autoComplete="current-password" value={values.password} onChange={set} />
        </div>
        <button className="btn-primary w-full">Log in</button>
      </form>
    </AuthShell>
  );
}
