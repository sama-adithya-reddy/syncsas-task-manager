import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import LandingPage from './pages/LandingPage';
import AppLayout from './components/layout/AppLayout';
import { lazy, Suspense } from 'react';
import { FullPageSpinner } from './components/ui/Spinner';
import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute, PublicOnlyRoute } from './components/layout/RouteGuards';
const Preferences = lazy(() => import('./pages/Preferences'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const RecoveryPage = lazy(() => import('./pages/RecoveryPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const TasksPage = lazy(() => import('./pages/TasksPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

export default function App() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/forgot" element={<RecoveryPage key="forgot" action="forgot" />} />
        <Route path="/reset" element={<RecoveryPage key="reset" action="reset" />} />
        <Route path="/verify" element={<RecoveryPage key="verify" action="verify" />} />
        <Route element={<PublicOnlyRoute />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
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
    </Suspense>
  );
}
