import React, { useState } from 'react';
import { Eye, ShieldAlert, CheckCircle2, RefreshCw, ChevronRight, X } from 'lucide-react';

/**
 * Non-censoring inline `Higgs Aegis` Trajectory Advisory callout (`role="status"` polite live region).
 * Preserves censorship-resistant DataLayer speech while warning citizens of off-protocol `.offer`
 * escrow lures, authority spoofing, or coercive urgency framing.
 */
export function AegisTrajectoryBanner({ advisory, itemKey = 'item' }) {
  const [dismissed, setDismissed] = useState(false);

  if (!advisory || dismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="p-3 rounded-xl bg-amber-950/50 border border-amber-500/40 text-xs space-y-1.5 font-sans"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-amber-300 font-bold font-mono text-[11px]">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
          <span>{advisory.title || 'Higgs Aegis Trajectory Advisory'}</span>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={`Dismiss advisory for ${itemKey}`}
          className="px-2 py-1 min-h-6 rounded-lg bg-black/50 hover:bg-black/80 border border-amber-500/30 text-amber-200 text-[10px] font-mono flex items-center gap-1 cursor-pointer"
        >
          <X className="w-3 h-3" aria-hidden="true" />
          <span>Dismiss Advisory</span>
        </button>
      </div>
      <p className="text-amber-100 leading-relaxed">{advisory.summary}</p>
      {advisory.verifiableAction && (
        <p className="text-slate-300 font-mono text-[11px]">
          Recommended check: {advisory.verifiableAction}
        </p>
      )}
    </div>
  );
}

/**
 * Adaptive Observer Scope pill, 3-part Perspective & Ground-Truth breakdown, native `<details>`
 * Fact Sheet disclosure, and clickable Stateless Clarification Chips for `@quarky` & `@observer`.
 */
export default function ObserverReplyInsight({
  observerMeta,
  onSelectClarificationChip = null,
  contextLabel = 'thread'
}) {
  if (!observerMeta) return null;

  const isFullObserver = observerMeta.scopeLevel === 'FULL_OBSERVER';
  const hypotheses = Array.isArray(observerMeta.competingHypotheses)
    ? observerMeta.competingHypotheses
    : [];
  const facts = Array.isArray(observerMeta.observableFacts)
    ? observerMeta.observableFacts
    : [];
  const chips = Array.isArray(observerMeta.clarificationChips)
    ? observerMeta.clarificationChips
    : [];

  return (
    <div className="mt-2.5 pt-2.5 border-t border-cyan-500/20 space-y-2.5 text-xs font-sans">
      {/* Compact Observer Scope Provenance Pill */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold border ${
            isFullObserver
              ? 'bg-emerald-950/70 border-emerald-400/50 text-emerald-300'
              : 'bg-slate-900/80 border-slate-600/60 text-slate-300'
          }`}
        >
          <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{observerMeta.scopeSummaryPill}</span>
        </span>

        {observerMeta.statelessRescore && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-950/80 border border-cyan-400/40 text-cyan-200 font-mono text-[10px]">
            <CheckCircle2 className="w-3 h-3 text-cyan-300 shrink-0" aria-hidden="true" />
            <span>Stateless Observer Re-Score</span>
          </span>
        )}
      </div>

      {/* 3-Part Perspective & Ground-Truth View on Social / Trade / DAO Dispute Queries */}
      {observerMeta.isPerspectiveMode && (hypotheses.length > 0 || observerMeta.verifiableNextStep) && (
        <div className="p-3 rounded-xl bg-black/50 border border-emerald-500/30 space-y-2">
          {facts.length > 0 && (
            <div className="space-y-1">
              <p className="font-mono font-bold text-[11px] text-emerald-300">
                Observable Ground Truth ({facts.length})
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-200">
                {facts.slice(0, 3).map((fact, idx) => (
                  <li key={`obs-fact-${idx}`}>{fact}</li>
                ))}
              </ul>
            </div>
          )}

          {hypotheses.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {hypotheses.map((hyp, idx) => (
                <div
                  key={`obs-hyp-${idx}`}
                  className="p-2 rounded-lg bg-slate-950/80 border border-slate-700/70 space-y-0.5"
                >
                  <p className="font-mono font-bold text-[10px] text-cyan-300">{hyp.label}</p>
                  <p className="text-[11px] text-slate-300 leading-snug">{hyp.detail}</p>
                </div>
              ))}
            </div>
          )}

          {observerMeta.verifiableNextStep && (
            <p className="text-[11px] text-emerald-200 font-mono pt-0.5">
              Verifiable next step: {observerMeta.verifiableNextStep}
            </p>
          )}
        </div>
      )}

      {/* Collapsible Native <details> Disclosure for Raw Unmediated Fact Sheet */}
      {observerMeta.factSheetText && (
        <details className="group rounded-xl bg-black/40 border border-slate-700/60 px-3 py-1.5">
          <summary className="list-none cursor-pointer flex items-center gap-1.5 font-mono text-[11px] text-slate-300 hover:text-white select-none min-h-6">
            <ChevronRight
              className="w-3.5 h-3.5 text-cyan-400 transition-transform group-open:rotate-90 shrink-0"
              aria-hidden="true"
            />
            <span>Inspect Fly-on-the-Wall Fact Sheet ({observerMeta.factSheetId || 'OBS'})</span>
          </summary>
          <pre
            tabIndex={0}
            role="region"
            aria-label={`Observer Fact Sheet ${observerMeta.factSheetId || 'details'}`}
            className="mt-2 p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 text-[10px] text-slate-300 font-mono whitespace-pre-wrap overflow-x-auto"
          >
            <code>{observerMeta.factSheetText}</code>
          </pre>
        </details>
      )}

      {/* Clickable Stateless Clarification Chips (Defeating Narrative-Detail & Anchoring Bias) */}
      {chips.length > 0 && typeof onSelectClarificationChip === 'function' && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[10px] font-mono text-slate-300">Disambiguate without anchoring:</span>
          {chips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => onSelectClarificationChip(chip)}
              aria-label={`${chip.label} for ${contextLabel}`}
              className="px-2.5 py-1 min-h-6 rounded-full bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-200 text-[11px] font-mono flex items-center gap-1 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3 h-3 text-cyan-300 shrink-0" aria-hidden="true" />
              <span>{chip.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
