import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

function Counter({ value }) {
  const node = useRef(null);
  const last = useRef(0);
  useLayoutEffect(() => {
    const element = node.current;
    const preference = window.matchMedia?.('(prefers-reduced-motion: no-preference)');
    let frame;
    function finish() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      element.textContent = value;
      last.current = value;
    }
    if (!preference?.matches) {
      finish();
      return;
    }
    const start = performance.now();
    const from = last.current;

    function tick(now) {
      const progress = Math.min(1, Math.max(0, now - start) / 400);
      last.current = Math.round(value + (from - value) * (1 - progress) ** 3);
      element.textContent = last.current;
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    tick(start);
    preference.addEventListener?.('change', finish);
    return () => {
      cancelAnimationFrame(frame);
      preference.removeEventListener?.('change', finish);
    };
  }, [value]);
  return (
    <span ref={node} aria-hidden="true">
      {value}
    </span>
  );
}

export default function StatTile({ label, value, icon: Icon, accent, hint, to }) {
  return (
    <Link
      to={to}
      className="insight-tile group card block p-3 transition duration-200 hover:border-brand-300 hover:shadow-md sm:p-5"
      aria-label={`${label}: ${value}. View tasks`}
    >
      <div className="flex items-center justify-between gap-1">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        <span
          className={`grid size-8 shrink-0 place-items-center rounded-lg transition motion-safe:group-hover:scale-110 ${accent}`}
        >
          <Icon size={17} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight text-slate-900">
        <Counter value={value} />
      </p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </Link>
  );
}
