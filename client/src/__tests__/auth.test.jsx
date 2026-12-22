import { describe, expect, test, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthProvider';
import { ProtectedRoute, PublicOnlyRoute } from '../components/layout/RouteGuards';
import LoginPage from '../pages/LoginPage';
import { validateRegister } from '../utils/credentials';
import { authApi } from '../api';
import { TOKEN_KEY } from '../api/client';

vi.mock('../api', () => ({
  authApi: { login: vi.fn(), register: vi.fn(), me: vi.fn(), logout: vi.fn() },
  aiApi: { status: vi.fn(() => new Promise(() => {})) },
}));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

function App({ route }) {
  return (
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<p>Secret dashboard</p>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

beforeEach(() => vi.clearAllMocks());

describe('protected routes', () => {
  test('redirects a signed-out user to the login page', async () => {
    render(<App route="/dashboard" />);
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(screen.queryByText('Secret dashboard')).not.toBeInTheDocument();
  });

  test('restores an existing session with a session marker', async () => {
    localStorage.setItem(TOKEN_KEY, 'stored-token');
    authApi.me.mockResolvedValue({ user: { id: 'u1', name: 'Ada', email: 'ada@example.com' } });
    render(<App route="/dashboard" />);
    expect(await screen.findByText('Secret dashboard')).toBeInTheDocument();
    expect(authApi.me).toHaveBeenCalledTimes(1);
  });

  test('clears an invalid session marker and shows login', async () => {
    localStorage.setItem(TOKEN_KEY, 'expired-token');
    authApi.me.mockRejectedValue({ response: { status: 401 } });
    render(<App route="/dashboard" />);
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });
});

describe('login page', () => {
  test('shows validation errors without calling the API', async () => {
    const user = userEvent.setup();
    render(<App route="/login" />);
    await user.click(await screen.findByRole('button', { name: /log in/i }));
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(authApi.login).not.toHaveBeenCalled();
  });

  test('logs in, stores only a non-secret marker and goes to the dashboard', async () => {
    const user = userEvent.setup();
    authApi.login.mockResolvedValue({
      token: 'jwt-123',
      user: { id: 'u1', name: 'Ada Lovelace', email: 'ada@example.com' },
    });
    render(<App route="/login" />);
    await user.type(await screen.findByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'Password123');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByText('Secret dashboard')).toBeInTheDocument();
    expect(authApi.login).toHaveBeenCalledWith({ email: 'ada@example.com', password: 'Password123' });
    expect(localStorage.getItem(TOKEN_KEY)).toBeTruthy();
    expect(JSON.stringify(localStorage)).not.toContain('jwt-123');
  });

  test('shows the server error on failed login', async () => {
    const user = userEvent.setup();
    authApi.login.mockRejectedValue({
      response: { status: 401, data: { error: { message: 'Invalid email or password' } } },
    });
    render(<App route="/login" />);
    await user.type(await screen.findByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: /log in/i }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password'));
  });
});

describe('register validation', () => {
  test('explains the byte limit for multibyte passwords', () => {
    const password = 'A1' + '\u00e9'.repeat(36);
    expect(
      validateRegister({ name: 'Ada', email: 'a@b.co', password, confirmPassword: password }).password,
    ).toMatch(/72 UTF-8 bytes/);
  });
  test('requires matching, sufficiently strong passwords', () => {
    expect(
      validateRegister({ name: 'Ada', email: 'a@b.co', password: 'Password1', confirmPassword: 'Password1' }),
    ).toEqual({});
    expect(validateRegister({ name: 'A', email: 'bad', password: 'short', confirmPassword: 'x' })).toMatchObject({
      name: expect.any(String),
      email: expect.any(String),
      password: expect.any(String),
      confirmPassword: 'Passwords do not match',
    });
    expect(
      validateRegister({ name: 'Ada', email: 'a@b.co', password: 'nonumbers', confirmPassword: 'nonumbers' })
        .password,
    ).toMatch(/letter and a number/);
  });
});
