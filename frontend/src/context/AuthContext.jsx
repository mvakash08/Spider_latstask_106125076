// Holds the logged-in user and exposes login/signup/logout to the whole app.
import { createContext, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, getToken, setToken } from '../api/client.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));
  const navigate = useNavigate();

  const logout = () => {
    setToken(null);
    setUser(null);
    navigate('/login');
  };

  // Restore the session after a page reload.
  useEffect(() => {
    if (!getToken()) return;
    api
      .get('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    window.addEventListener('session-expired', logout);
    return () => window.removeEventListener('session-expired', logout);
  });

  const authenticate = async (url, values) => {
    const data = await api.post(url, values);
    setToken(data.token);
    setUser(data.user);
    navigate('/');
  };

  const value = {
    user,
    loading,
    logout,
    login: (values) => authenticate('/auth/login', values),
    signup: (values) => authenticate('/auth/signup', values),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
