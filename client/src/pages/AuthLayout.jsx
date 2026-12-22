import { Link } from 'react-router-dom';
import { CheckCircle2, Sparkles, Circle } from 'lucide-react';
import Logo from '../components/ui/Logo';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden auth-art lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/40 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-violet-500/30 blur-3xl"
          aria-hidden="true"
        />
        <Logo light className="relative" />
        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-white">
            Plan less. Finish more.
          </h2>
          <p className="mt-3 text-brand-100">
            A focused workspace for your tasks, with an AI assistant that helps you get started.
          </p>
          <div className="enter mt-10 rounded-2xl bg-white p-5 text-slate-900 shadow-xl">
            <div className="mb-4 flex items-center justify-between text-sm font-semibold">
              Launch plan
              <Sparkles className="text-brand-600" size={18} />
            </div>
            {['Review the brief', 'Build a prototype', 'Schedule user interviews'].map((step, i) => (
              <div key={step} className="flex items-center gap-3 border-t border-slate-100 py-3 text-sm">
                {i === 0 ? (
                  <CheckCircle2 size={18} className="text-emerald-600" />
                ) : (
                  <Circle size={18} className="text-slate-400" />
                )}
                <span className={i === 0 ? 'text-slate-500 line-through' : ''}>{step}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-sm text-brand-200">AI drafts a plan. You decide what to keep.</p>
      </div>

      <div className="flex items-center justify-center bg-white px-4 py-12 sm:px-8">
        <div className="auth-form enter w-full max-w-sm">
          <Logo className="mb-8 lg:hidden" />
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <p className="mt-6 text-center text-sm text-slate-500">{footer}</p>}
          <nav className="mt-5 flex justify-center gap-4 text-xs text-slate-600">
            <Link to="/privacy" className="hover:underline">
              Privacy
            </Link>
            <Link to="/terms" className="hover:underline">
              Terms of use
            </Link>
          </nav>
        </div>
      </div>
    </div>
  );
}
