import { STATUS_LABEL, PRIORITY_LABEL } from '../../utils/constants';

const TONES = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  brand: 'bg-brand-50 text-brand-700 ring-brand-200',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200',
};

export default function Badge({ tone = 'slate', className = '', children, ...props }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone]} ${className}`} {...props}>
      {children}
    </span>
  );
}

const STATUS_TONE = { todo: 'slate', in_progress: 'blue', completed: 'green' };
export const STATUS_DOT = { todo: 'bg-amber-600', in_progress: 'bg-blue-600', completed: 'bg-emerald-600' };

export function StatusBadge({ status }) {
  return (
    <Badge tone={STATUS_TONE[status]}>
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[status]}`} aria-hidden="true" />
      {STATUS_LABEL[status]}
    </Badge>
  );
}

const PRIORITY_TONE = { low: 'slate', medium: 'amber', high: 'red' };

export function PriorityBadge({ priority }) {
  return (
    <Badge tone={PRIORITY_TONE[priority]} title={`${PRIORITY_LABEL[priority]} priority`}>
      {PRIORITY_LABEL[priority]}
      <span className="sr-only"> priority</span>
    </Badge>
  );
}
