import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, PublicOnlyRoute } from './components/layout/RouteGuards';
import Preferences from './pages/Preferences';
import PrivacyPage from './pages/PrivacyPage';
import TermsPage from './pages/TermsPage';
import RecoveryPage from './pages/RecoveryPage';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import TasksPage from './pages/TasksPage';
import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  return (
    <Routes>
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/forgot" element={<RecoveryPage key="forgot" action="forgot" />} />
      <Route path="/reset" element={<RecoveryPage key="reset" action="reset" />} />
      <Route path="/verify" element={<RecoveryPage key="verify" action="verify" />} />
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/today" element={<TasksPage />} />
          <Route path="/upcoming" element={<TasksPage />} />
          <Route path="/calendar" element={<TasksPage />} />
          <Route path="/analytics" element={<DashboardPage />} />
          <Route path="/categories" element={<DashboardPage />} />
          <Route path="/settings" element={<Preferences />} />
          <Route path="/tasks" element={<TasksPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
