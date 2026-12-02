// All routes, grouped by who may visit them. The server enforces the same rules.
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { Spinner } from './components/ui/Feedback.jsx';
import { useAuth } from './context/AuthContext.jsx';
import Offices from './pages/admin/Offices.jsx';
import Login from './pages/auth/Login.jsx';
import Signup from './pages/auth/Signup.jsx';
import FormBuilder from './pages/office/FormBuilder.jsx';
import FormSubmissions from './pages/office/FormSubmissions.jsx';
import OfficeDashboard from './pages/office/OfficeDashboard.jsx';
import OfficeForms from './pages/office/OfficeForms.jsx';
import Processed from './pages/office/Processed.jsx';
import ApplicationDetail from './pages/shared/ApplicationDetail.jsx';
import ApplyForm from './pages/student/ApplyForm.jsx';
import AvailableForms from './pages/student/AvailableForms.jsx';
import MyApplications from './pages/student/MyApplications.jsx';
import StudentDashboard from './pages/student/StudentDashboard.jsx';

// Charts are a large library, so this page is downloaded only when opened.
const Analytics = lazy(() => import('./pages/shared/Analytics.jsx'));

const HOME = { student: StudentDashboard, office: OfficeDashboard, admin: Offices };

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const Home = HOME[user.role];
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />

        {user.role === 'student' && (
          <>
            <Route path="forms" element={<AvailableForms />} />
            <Route path="forms/:id/apply" element={<ApplyForm />} />
            <Route path="applications" element={<MyApplications />} />
          </>
        )}

        {user.role === 'office' && (
          <>
            <Route path="forms" element={<OfficeForms />} />
            <Route path="forms/new" element={<FormBuilder />} />
            <Route path="forms/:id/edit" element={<FormBuilder />} />
            <Route path="forms/:id/submissions" element={<FormSubmissions />} />
            <Route path="processed" element={<Processed />} />
          </>
        )}

        {user.role !== 'admin' && <Route path="applications/:id" element={<ApplicationDetail />} />}
        {user.role !== 'student' && <Route path="analytics" element={<Suspense fallback={<Spinner />}><Analytics /></Suspense>} />}

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
