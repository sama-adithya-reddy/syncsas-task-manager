import { Link } from 'react-router-dom';

/** A single headline number. Text stays in text colors; the icon chip carries the accent. */
export default function StatTile({ label, value, icon: Icon, accent = 'bg-slate-100 text-slate-600', hint, to, className = '' }) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        {Icon && (
          <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${accent}`}>
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight text-slate-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </>
  );
  if (to) {
    return (
      <Link to={to} className={`card block p-4 transition-shadow hover:shadow-md sm:p-5 ${className}`} aria-label={`${label}: ${value}. View tasks`}>
        {body}
      </Link>
    );
  }
  return <div className={`card p-4 sm:p-5 ${className}`}>{body}</div>;
}
