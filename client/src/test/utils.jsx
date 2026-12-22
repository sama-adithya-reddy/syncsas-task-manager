import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthProvider';

/** Render inside a router (and optionally the auth provider). */
export function renderWithRouter(ui, { route = '/', path = '/', withAuth = false, extraRoutes = null } = {}) {
  const tree = (
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route path={path} element={ui} />
        {extraRoutes}
      </Routes>
    </MemoryRouter>
  );
  return render(withAuth ? <AuthProvider>{tree}</AuthProvider> : tree);
}

export const sampleTask = (overrides = {}) => ({
  id: 't1',
  user: 'u1',
  title: 'Write report',
  description: 'Quarterly numbers',
  status: 'todo',
  priority: 'high',
  category: 'Work',
  deadline: null,
  subtasks: [],
  aiGenerated: false,
  completedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});
