import { useAuth } from '../../context/AuthContext';
import { useAiStatus } from '../../hooks/useAiStatus';

function LiveAccess({ children }) {
  const { user } = useAuth();
  return (
    <>
      <p className="my-2 text-xs leading-5 text-slate-700">
        Live suggestions send the title, category and description to Anthropic, including unsaved edits.
      </p>
      {user?.preferences?.allowAI === true ? (
        children
      ) : (
        <p className="text-sm font-medium text-brand-700">To enable live AI, opt in under Settings.</p>
      )}
    </>
  );
}

export default function AiAccess({ children }) {
  const status = useAiStatus();
  if (status?.provider === 'anthropic') return <LiveAccess>{children}</LiveAccess>;
  return (
    <fieldset disabled={!status?.mock} className="min-w-0">
      {!status?.mock && (
        <legend className="text-xs text-slate-600">Suggestions require a confirmed AI provider.</legend>
      )}
      {children}
    </fieldset>
  );
}
