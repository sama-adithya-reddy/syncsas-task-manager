import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const SIZES = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };
const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input:not([disabled]), select, [tabindex]:not([tabindex="-1"])';

// Let focus return immediately while an inert visual copy fades away.
function fadeOut(panel) {
  if (!panel?.animate || !window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) return;
  const overlay = panel.parentElement;
  const snapshot = overlay.cloneNode(true);
  snapshot.inert = true;
  snapshot.setAttribute('aria-hidden', 'true');
  snapshot.classList.add('dialog-exit');
  snapshot.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
  const copy = snapshot.querySelector('[role="dialog"]');
  copy.removeAttribute('role');
  document.body.append(snapshot);
  copy.children[1].scrollTop = panel.children[1].scrollTop;
  const side = panel.classList.contains('side-panel');
  const shift = panel.classList.contains('navigation') ? -22 : 22;
  const transform = side ? 'translateX(' + shift + 'px)' : 'translateY(6px) scale(.99)';
  copy.animate([{ transform: getComputedStyle(panel).transform }, { transform }], 135);
  const exit = snapshot.animate([{ opacity: getComputedStyle(overlay).opacity }, { opacity: 0 }], {
    duration: 135, easing: 'ease-out', fill: 'forwards',
  });
  exit.onfinish = exit.oncancel = () => snapshot.remove();
}

/**
 * Accessible dialog: focus moves into the dialog, Tab is trapped inside,
 * Escape closes it, and focus returns to the opener when it closes.
 */
export default function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  children,
  footer,
  closeDisabled = false,
}) {
  const panelRef = useRef(null);
  const titleId = useId();
  const descId = useId();
  const onCloseRef = useRef(onClose);
  const closeDisabledRef = useRef(closeDisabled);
  useLayoutEffect(() => {
    if (!open) return;
    document.querySelectorAll('.dialog-exit').forEach((node) => node.remove());
    const panel = panelRef.current;
    return () => fadeOut(panel);
  }, [open]);

  useLayoutEffect(() => {
    onCloseRef.current = onClose;
    closeDisabledRef.current = closeDisabled;
  });

  useEffect(() => {
    if (!open) return undefined;
    const previouslyFocused = document.activeElement;
    const panel = panelRef.current;
    const first = panel?.querySelector('[data-autofocus]') || panel?.querySelector(FOCUSABLE);
    first?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(e) {
      if (e.key === 'Escape' && !closeDisabledRef.current) {
        e.stopPropagation();
        onCloseRef.current();
      }
      if (e.key === 'Tab' && panel) {
        const items = [...panel.querySelectorAll(FOCUSABLE)];
        if (!items.length) return;
        const firstItem = items[0];
        const lastItem = items[items.length - 1];
        if (e.shiftKey && document.activeElement === firstItem) {
          e.preventDefault();
          lastItem.focus();
        } else if (!e.shiftKey && document.activeElement === lastItem) {
          e.preventDefault();
          firstItem.focus();
        }
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  const side = size === 'navigation' || size === 'drawer';

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4 dialog-overlay">
      <div
        className="absolute inset-0 bg-black/50"
        aria-hidden="true"
        onClick={() => !closeDisabled && onClose()}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={`relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl ${side ? 'side-panel ' + size : SIZES[size]}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-slate-900">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-0.5 text-sm text-slate-500">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            className="-mr-1 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && (
          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
