import { CheckCheck } from 'lucide-react';

export default function Logo({ className = '', light = false }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 shadow-sm">
        <CheckCheck className="h-5 w-5 text-white" aria-hidden="true" />
      </span>
      <span className={`text-base font-semibold tracking-tight ${light ? 'text-white' : 'text-slate-900'}`}>
        TaskFlow <span className={light ? 'text-brand-200' : 'text-brand-600'}>AI</span>
      </span>
    </span>
  );
}
