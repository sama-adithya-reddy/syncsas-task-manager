import { Link } from 'react-router-dom';
import PlannerScene from '../components/scene/PlannerScene';
import Logo from '../components/ui/Logo';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden auth-art lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Link to="/" className="w-fit">
          <Logo light />
        </Link>
        <div className="my-7">
          <div className="relative mx-auto aspect-[1.2] w-full max-w-xl">
            <PlannerScene />
          </div>
          <h2 className="mt-4 text-center text-3xl font-semibold tracking-tight text-white">
            Plan less. Finish more.
          </h2>
          <p className="mx-auto mt-3 max-w-sm text-center text-indigo-100">
            A focused workspace for your tasks, with an AI assistant that helps you get started.
          </p>
        </div>
        <p className="text-sm text-indigo-100">AI drafts a plan. You decide what to keep.</p>
      </div>

      <div className="flex items-center justify-center bg-white px-4 py-12 sm:px-8">
        <div className="auth-form enter w-full max-w-sm">
          <Link to="/" className="mb-8 block w-fit lg:hidden">
            <Logo />
          </Link>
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
