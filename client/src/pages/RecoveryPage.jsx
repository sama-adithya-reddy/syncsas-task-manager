import { useLayoutEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useEmailSupport } from '../hooks/useEmailSupport';
import Button from '../components/ui/Button';
import { Input } from '../components/ui/Field';
import AuthLayout from './AuthLayout';

const titles = { forgot: 'Forgot password?', verify: 'Verify your email', reset: 'Reset your password' };
const actions = { forgot: 'Request reset link', verify: 'Verify email', reset: 'Save new password' };
const messages = {
  forgot: 'If your address is registered, check your inbox for a reset link.',
  verify: 'Your email is verified. Sign in again to see your updated profile.',
  reset: 'Password updated. Sign in with your new password.',
};

export default function RecoveryPage({ action }) {
  const { hash } = useLocation();
  const { clearSession } = useAuth();
  const [token] = useState(() => new URLSearchParams(hash.slice(1)).get('token'));
  const support = useEmailSupport();
  const [error, fail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, finish] = useState(false);
  useLayoutEffect(() => {
    if (hash) window.history.replaceState(window.history.state, '', window.location.pathname);
  }, [hash]);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    if (action === 'reset' && data.get('password') !== data.get('confirm')) return fail('Passwords do not match.');
    fail('');
    setBusy(true);
    try {
      const payload =
        action === 'forgot'
          ? { email: data.get('email').trim() }
          : action === 'reset'
            ? { token, password: data.get('password') }
            : { token };
      await api.post('/auth/' + action, payload);
      if (action === 'reset') clearSession();
      finish(true);
    } catch (err) {
      fail(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  const unavailable = action === 'forgot' && support !== 'enabled';
  return (
    <AuthLayout
      title={titles[action]}
      subtitle={
        action === 'verify'
          ? 'Confirm your email address to finish verification.'
          : 'Manage access to your workspace.'
      }
      footer={
        <Link to="/login" className="font-medium text-brand-600 hover:underline">
          Back to login
        </Link>
      }
    >
      {done ? (
        <p role="status">{messages[action]}</p>
      ) : unavailable ? (
        <p role="status">
          {support === 'checking'
            ? 'Checking email availability…'
            : support === 'disabled'
              ? 'Password recovery is unavailable because email delivery is not configured.'
              : 'Cannot check email availability. Please reload to try again.'}
        </p>
      ) : action !== 'forgot' && !token ? (
        <p role="alert">This link is incomplete. Open the full link from your email.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {action === 'forgot' && (
            <Input name="email" label="Account email" autoComplete="email" type="email" required />
          )}
          {action === 'reset' && (
            <>
              <Input
                name="password"
                type="password"
                label="New password"
                minLength={8}
                autoComplete="new-password"
                hint="Use at least 8 characters, including a letter and number."
                required
              />
              <Input
                name="confirm"
                type="password"
                label="Confirm new password"
                autoComplete="new-password"
                required
              />
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <Button type="submit" loading={busy} className="w-full">
            {actions[action]}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
