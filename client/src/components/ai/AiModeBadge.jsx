import { Sparkles } from 'lucide-react';
import { useAiStatus } from '../../hooks/useAiStatus';

/** Tells the user whether AI suggestions come from the mock provider or a real model. */
export default function AiModeBadge({ compact = false }) {
  const status = useAiStatus();
  if (!status) return null;

  if (status.mock) {
    return (
      <div className={`rounded-lg border border-amber-200 bg-amber-50 ${compact ? 'px-2 py-1' : 'px-3 py-2.5'}`} data-testid="ai-mode-mock">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> AI: Mock mode
        </p>
        {!compact && <p className="mt-0.5 text-xs text-amber-700">Suggestions are rule-based templates, not a language model.</p>}
      </div>
    );
  }
  return (
    <div className={`rounded-lg border border-brand-200 bg-brand-50 ${compact ? 'px-2 py-1' : 'px-3 py-2.5'}`} data-testid="ai-mode-live">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-800">
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> AI: {status.provider}
      </p>
      {!compact && <p className="mt-0.5 truncate text-xs text-brand-700">Model: {status.model}</p>}
    </div>
  );
}
