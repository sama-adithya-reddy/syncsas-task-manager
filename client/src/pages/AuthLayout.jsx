import { CheckCircle2, Sparkles, BarChart3 } from 'lucide-react';
import Logo from '../components/ui/Logo';

const POINTS = [
  { icon: CheckCircle2, title: 'Organise everything', text: 'Priorities, deadlines, categories and subtasks in one place.' },
  { icon: Sparkles, title: 'AI-assisted planning', text: 'Draft descriptions and break big tasks into steps. You review before anything is saved.' },
  { icon: BarChart3, title: 'See your progress', text: 'A live dashboard of what is done, in progress and overdue.' },
];

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-brand-700 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/40 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-violet-500/30 blur-3xl" aria-hidden="true" />
        <Logo light className="relative" />
        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-white">Plan less. Finish more.</h2>
          <p className="mt-3 text-brand-100">A focused workspace for your tasks, with an AI assistant that helps you get started.</p>
          <ul className="mt-10 space-y-6">
            {POINTS.map(({ icon: Icon, title: t, text }) => (
              <li key={t} className="flex gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/20">
                  <Icon className="h-5 w-5 text-white" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-medium text-white">{t}</p>
                  <p className="text-sm text-brand-100">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-brand-200">Built for the SyncSaS Technologies practical assignment.</p>
      </div>

      <div className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <Logo className="mb-8 lg:hidden" />
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <p className="mt-6 text-center text-sm text-slate-500">{footer}</p>}
        </div>
      </div>
    </div>
  );
}
