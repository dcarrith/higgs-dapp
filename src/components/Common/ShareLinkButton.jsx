import { useState, useRef, useEffect } from 'react';
import { Share2, Check, AlertCircle } from 'lucide-react';
import { buildShareUrl } from '../../utils/urlUtils';

let lastAnnouncedShareMessage = '';

function legacyCopyText(text) {
  if (typeof document === 'undefined') return false;
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return typeof document.execCommand === 'function' && document.execCommand('copy');
  } finally {
    field.remove();
  }
}

/**
 * Accessible rich social share link button (`modern-web-guidance` `copy-button` compliant).
 * Copies the crawler-ready `/s/:tab/:slug` URL (or invokes Web Share when explicitly requested)
 * with sibling `role="status"` live-region feedback, icon state swap, and VoiceOver repeat support.
 */
export default function ShareLinkButton({
  tab = 'home',
  slug = '',
  url = '',
  label = 'Share',
  className = ''
}) {
  const [statusState, setStatusState] = useState('idle'); // 'idle' | 'copied' | 'failed'
  const [statusMessage, setStatusMessage] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const reportOutcome = (ok) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    let msg = ok ? 'Copied' : 'Copy failed';
    if (msg === lastAnnouncedShareMessage) {
      msg += '\u00A0';
    }
    lastAnnouncedShareMessage = msg;

    setStatusState(ok ? 'copied' : 'failed');
    setStatusMessage(msg);

    timerRef.current = setTimeout(() => {
      setStatusState('idle');
      setStatusMessage('');
    }, 2000);
  };

  const handleCopyShareLink = async () => {
    const shareHref = url || buildShareUrl(tab, slug);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareHref);
        reportOutcome(true);
        return;
      }
      if (legacyCopyText(shareHref)) {
        reportOutcome(true);
        return;
      }
      reportOutcome(false);
    } catch {
      if (legacyCopyText(shareHref)) {
        reportOutcome(true);
      } else {
        reportOutcome(false);
      }
    }
  };

  return (
    <span className="inline-flex items-center gap-1.5 relative">
      <button
        type="button"
        onClick={handleCopyShareLink}
        data-copied={statusState === 'copied' ? '' : undefined}
        data-failed={statusState === 'failed' ? '' : undefined}
        className={`min-w-6 min-h-6 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
          statusState === 'copied'
            ? 'text-emerald-300'
            : statusState === 'failed'
            ? 'text-rose-300'
            : 'hover:text-cyan-300'
        } ${className}`}
      >
        {statusState === 'copied' ? (
          <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
        ) : statusState === 'failed' ? (
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
        ) : (
          <Share2 className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
        )}
        <span>{label}</span>
      </button>
      <span
        role="status"
        className={`text-[10px] font-mono px-1.5 py-0.5 rounded bg-violet-950/90 border border-violet-500/40 text-cyan-200 transition-opacity motion-reduce:transition-opacity whitespace-nowrap ${
          statusMessage ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {statusMessage}
      </span>
    </span>
  );
}
