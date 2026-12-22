import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Download, ShieldCheck, SlidersHorizontal, UserRound } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useEmailSupport } from '../hooks/useEmailSupport';
import { useAiStatus } from '../hooks/useAiStatus';
import AiModeBadge from '../components/ai/AiModeBadge';
import Button from '../components/ui/Button';
import { Input } from '../components/ui/Field';
import Modal from '../components/ui/Modal';

function Panel({ icon: Icon, title, children }) {
  return (
    <section className="card min-w-0 space-y-5 p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <Icon size={18} className="text-brand-600" />
        {title}
      </h2>
      {children}
    </section>
  );
}
const actions = { password: 'Change password', 'logout-all': 'Log out everywhere', account: 'Delete account' };
async function download() {
  const { data } = await api.get('/auth/export');
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data.data ?? data, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'taskflow-export.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function Preferences() {
  const { user, clearSession } = useAuth();
  const { theme, changeTheme, compact, changeWidth, updateProfile } = useOutletContext();
  const [action, open] = useState('');
  const [busy, start] = useState('');
  const [error, fail] = useState('');
  const support = useEmailSupport();
  const ai = useAiStatus();
  function show(value) {
    fail('');
    open(value);
  }
  async function run(key, operation) {
    if (busy) return;
    start(key);
    fail('');
    try {
      await operation();
    } catch (err) {
      if (action) fail(getErrorMessage(err));
      else toast.error(getErrorMessage(err));
    } finally {
      start('');
    }
  }
  function submit(e) {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(e.currentTarget));
    run(action, async () => {
      if (action === 'account') await api.delete('/auth/account', { data: payload });
      else await api.post('/auth/' + action, payload);
      clearSession();
      toast.success(
        action === 'account'
          ? 'Account deleted'
          : action === 'password'
            ? 'Password changed. Please sign in again.'
            : 'Signed out on all devices.',
      );
    });
  }
  function saveName(e) {
    e.preventDefault();
    const name = new FormData(e.currentTarget).get('name').trim();
    run('profile', async () => {
      if (await updateProfile({ name })) toast.success('Profile updated');
    });
  }
  return (
    <div className="max-w-5xl space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Profile" icon={UserRound}>
          <form onSubmit={saveName} className="space-y-3">
            <Input
              label="Full name"
              defaultValue={user.name}
              autoComplete="name"
              required
              name="name"
              minLength={2}
              maxLength={60}
            />
            <Button type="submit" loading={busy === 'profile'} disabled={!!busy}>
              Save name
            </Button>
          </form>
          <div className="border-t border-slate-100 pt-4 text-sm">
            <p className="break-all font-medium">{user.email}</p>
            <p className="mb-2 text-slate-500">
              {user.emailVerified
                ? 'Verified'
                : support === 'disabled'
                  ? 'Unverified. Email delivery is not configured.'
                  : support === 'offline'
                    ? 'Unable to check email availability.'
                    : 'Unverified'}
            </p>
            {!user.emailVerified && support === 'enabled' && (
              <Button
                variant="secondary"
                loading={busy === 'verification'}
                disabled={!!busy}
                onClick={() =>
                  run('verification', async () => {
                    await api.post('/auth/verification', {});
                    toast.success('Verification requested. Check your email.');
                  })
                }
              >
                Request verification email
              </Button>
            )}
          </div>
        </Panel>
        <Panel title="Workspace" icon={SlidersHorizontal}>
          <label className="field-label">
            Appearance
            <select className="field-input mt-2" value={theme} onChange={(e) => changeTheme(e.target.value)}>
              <option value="system">Use device theme</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input
              className="accent-brand-600"
              type="checkbox"
              checked={compact}
              onChange={() => changeWidth(!compact)}
            />
            Collapse desktop sidebar
          </label>
          <AiModeBadge />
          {(ai?.mock === false || user.preferences?.allowAI) && (
            <label className="flex items-start gap-3 text-sm">
              <input
                className="mt-1 accent-brand-600"
                type="checkbox"
                checked={!!user.preferences?.allowAI}
                onChange={(e) => updateProfile({ preferences: { allowAI: e.target.checked } })}
              />
              <span>
                Allow live AI suggestions
                <span className="mt-1 block text-xs leading-5 text-slate-600">
                  When live AI is active and you request a suggestion, TaskFlow sends the task title, category and
                  relevant description to Anthropic. Avoid sensitive details. You can turn this off anytime.
                </span>
              </span>
            </label>
          )}
        </Panel>
        <Panel title="Security" icon={ShieldCheck}>
          <p className="text-sm text-slate-600">Changing your password signs you out on all devices.</p>
          <div className="flex flex-wrap gap-2">
            {['password', 'logout-all'].map((key) => (
              <Button key={key} disabled={!!busy} variant="secondary" onClick={() => show(key)}>
                {actions[key]}
              </Button>
            ))}
          </div>
        </Panel>
        <Panel title="Your data" icon={Download}>
          <p className="text-sm text-slate-600">
            Download a private JSON copy of your task data. Store it securely.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              loading={busy === 'export'}
              disabled={!!busy}
              variant="secondary"
              onClick={() => run('export', download)}
            >
              Export data
            </Button>
            <Button variant="ghost" className="text-red-700" disabled={!!busy} onClick={() => show('account')}>
              Delete account
            </Button>
          </div>
        </Panel>
      </div>
      <div className="flex gap-4 text-sm font-medium text-brand-600">
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms of use</Link>
      </div>
      {action && (
        <Modal open onClose={() => show('')} closeDisabled={!!busy} title={actions[action]}>
          <form onSubmit={submit} className="space-y-4">
            {action === 'logout-all' ? (
              <p>End all sessions, including this one?</p>
            ) : (
              <>
                {action === 'account' && (
                  <p>
                    This permanently removes your account and all tasks. Export your data first if you need a copy.
                  </p>
                )}
                <Input
                  type="password"
                  label="Current password"
                  name="currentPassword"
                  autoComplete="current-password"
                  required
                />
                {action === 'password' ? (
                  <Input
                    type="password"
                    label="New password"
                    name="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    hint="At least 8 characters, with a letter and a number."
                  />
                ) : (
                  <Input
                    label="Type DELETE to confirm"
                    pattern="DELETE"
                    name="confirmation"
                    required
                    autoComplete="off"
                  />
                )}
              </>
            )}
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" disabled={!!busy} onClick={() => show('')}>
                Cancel
              </Button>
              <Button type="submit" loading={!!busy} variant={action === 'account' ? 'danger' : 'primary'}>
                {actions[action]}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
