const STATUS_DOT = { todo: 'bg-amber-600', in_progress: 'bg-blue-600', completed: 'bg-emerald-600' };

import { STATUSES } from '../../utils/constants';

/**
 * Stacked bar of tasks by status. Palette (amber-600 / blue-600 / emerald-600)
 * was checked for colour-blind separation and 3:1 contrast. Identity is never
 * colour-only: the legend below names each segment with its count and share,
 * and each segment has a native tooltip.
 */
export default function StatusBreakdown({ breakdown, total }) {
  const rows = STATUSES.map((s) => ({ ...s, count: breakdown[s.value] || 0 }));
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0);

  return (
    <div>
      <div className="insight-progress flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-slate-100" role="img" aria-label={rows.map((r) => `${r.label}: ${r.count}`).join(', ')}>
        {total > 0 &&
          rows
            .filter((r) => r.count > 0)
            .map((r) => (
              <div key={r.value} className={`h-full ${STATUS_DOT[r.value]}`} style={{ width: `${(r.count / total) * 100}%` }} title={`${r.label}: ${r.count} (${pct(r.count)}%)`} />
            ))}
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3">
        {rows.map((r) => (
          <div key={r.value}>
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <span className={`h-2 w-2 rounded-full ${STATUS_DOT[r.value]}`} aria-hidden="true" />
              {r.label}
            </dt>
            <dd className="mt-1 text-lg font-semibold tabular-nums text-slate-900">
              {r.count} <span className="text-xs font-normal text-slate-500">{pct(r.count)}%</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
