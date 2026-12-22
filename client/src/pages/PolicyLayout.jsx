import { Link } from 'react-router-dom';
import Logo from '../components/ui/Logo';

const address = import.meta.env.VITE_SUPPORT_EMAIL?.trim();
const contact = /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(address) ? address : null;
const link = 'font-medium text-brand-700 underline underline-offset-4';

export default function PolicyLayout({ title, sections }) {
  return (
    <main className="enter mx-auto max-w-3xl px-5 py-10">
      <Link to="/" aria-label="Open TaskFlow">
        <Logo />
      </Link>
      <article className="card my-6 space-y-6 p-6 sm:p-9">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-2 text-sm font-medium text-amber-800">
            Draft · Owner review required before publication
          </p>
        </header>
        {sections.map(([heading, body]) => (
          <section key={heading}>
            <h2 className="font-semibold text-slate-900">{heading}</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">{body}</p>
          </section>
        ))}
        <section className="border-t border-slate-200 pt-5 text-sm text-slate-600">
          <h2 className="mb-2 font-semibold text-slate-900">Questions and feedback</h2>
          {contact ? (
            <a className={link + ' break-all'} href={'mailto:' + contact}>
              {contact}
            </a>
          ) : (
            'Contact the person who invited you. This installation has no public support address configured.'
          )}
        </section>
      </article>
      <nav className="flex flex-wrap gap-5 text-sm">
        <Link className={link} to="/">
          Open TaskFlow
        </Link>
        <Link className={link} to="/privacy">
          Privacy
        </Link>
        <Link className={link} to="/terms">
          Terms of use
        </Link>
      </nav>
    </main>
  );
}
