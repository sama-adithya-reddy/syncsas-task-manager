import { test, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import RecoveryPage from '../pages/RecoveryPage';
import Preferences from '../pages/Preferences';
import api from '../api/client';

const auth = vi.hoisted(() => ({
  user: { name: 'Jane', email: 'jane@example.com', id: 'u1', preferences: { theme: 'system' } },
  clearSession: vi.fn(),
  setUser: vi.fn(),
}));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../hooks/useAiStatus', () => ({ useAiStatus: () => ({ mock: true }) }));
vi.mock('../api/client', () => ({
  default: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() },
  getErrorMessage: () => 'Failed',
}));
beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockResolvedValue({ data: { data: { emailEnabled: false } } });
});
function renderSettings() {
  render(
    <MemoryRouter initialEntries={['/settings']}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/settings" element={<Preferences />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}
test('disabled mail clearly communicates unavailable recovery', async () => {
  render(
    <MemoryRouter>
      <RecoveryPage action="forgot" />
    </MemoryRouter>,
  );
  expect(await screen.findByText(/delivery is not configured/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Request reset link' })).toBeNull();
});
test('verification submits the fragment only on explicit activation', async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={['/verify#token=example']}>
      <RecoveryPage action="verify" />
    </MemoryRouter>,
  );
  expect(api.post).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Verify email' }));
  expect(api.post).toHaveBeenCalledWith('/auth/verify', { token: 'example' });
  expect(await screen.findByText(/email is verified/)).toBeInTheDocument();
});
test('appearance patch only sends the selected preference', async () => {
  api.patch.mockResolvedValue({ data: { data: { user: auth.user } } });
  renderSettings();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: /Appearance/ }), 'dark');
  expect(api.patch).toHaveBeenCalledWith('/auth/profile', { preferences: { theme: 'dark' } }, expect.anything());
  await waitFor(() => expect(auth.setUser).toHaveBeenCalledWith(auth.user));
});
test('cancelling deletion leaves the account intact', async () => {
  const user = userEvent.setup();
  renderSettings();
  await user.click(screen.getByRole('button', { name: 'Delete account' }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByLabelText(/Type DELETE/)).toBeRequired();
  await user.click(dialog.getByRole('button', { name: 'Cancel' }));
  expect(api.delete).not.toHaveBeenCalled();
  expect(auth.clearSession).not.toHaveBeenCalled();
});
