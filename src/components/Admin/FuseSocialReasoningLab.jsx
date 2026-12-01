import React, { useState } from 'react';
import { Play, CheckCircle2, Eye, Layers, ChevronRight } from 'lucide-react';
import {
  FUSE_SCENARIO_TEMPLATES,
  FUSE_USER_COGNITIVE_FILTERS,
  runFuseSocialReasoningScenario,
  getFuseEvaluationHistory
} from '../../services/verifiableSocialReasoningService';
import {
  recordSocialFramingCerebrealFrame,
  mintFuseSocialPolicyCapsule
} from '../../services/cognitiveEcosystemService';

export default function FuseSocialReasoningLab({ onFrameRecorded = null }) {
  const [selectedScenarioId, setSelectedScenarioId] = useState(FUSE_SCENARIO_TEMPLATES[0].id);
  const activeScenario =
    FUSE_SCENARIO_TEMPLATES.find(s => s.id === selectedScenarioId) || FUSE_SCENARIO_TEMPLATES[0];

  const [selectedMotiveId, setSelectedMotiveId] = useState(activeScenario.motiveOptions[0].id);
  const [cognitiveFilter, setCognitiveFilter] = useState('suspicious_paranoid');
  const [targetAssetClass, setTargetAssetClass] = useState('THALAMIC_ASSET');
  const [latestRun, setLatestRun] = useState(() => getFuseEvaluationHistory()[0] || null);
  const [mintResult, setMintResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isRunning, setIsRunning] = useState(false);

  const handleScenarioChange = (nextScenarioId) => {
    setSelectedScenarioId(nextScenarioId);
    const nextScenario =
      FUSE_SCENARIO_TEMPLATES.find(s => s.id === nextScenarioId) || FUSE_SCENARIO_TEMPLATES[0];
    setSelectedMotiveId(nextScenario.motiveOptions[0].id);
    setMintResult(null);
    setErrorMsg(null);
  };

  const handleRunFuse = async () => {
    setIsRunning(true);
    setErrorMsg(null);
    setMintResult(null);
    try {
      const runOut = await runFuseSocialReasoningScenario({
        scenarioId: selectedScenarioId,
        motiveId: selectedMotiveId,
        cognitiveFilter
      });
      setLatestRun(runOut);
      const recordedFrame = recordSocialFramingCerebrealFrame(runOut);
      if (typeof onFrameRecorded === 'function') {
        onFrameRecorded(recordedFrame);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to execute Fuse social reasoning simulation.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleMintPolicyCapsule = async () => {
    if (!latestRun) return;
    setErrorMsg(null);
    try {
      const minted = await mintFuseSocialPolicyCapsule({
        fuseRun: latestRun,
        assetClass: targetAssetClass
      });
      setMintResult(minted);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to mint policy capsule to dbrain.to and liquidi.sh.');
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-black/50 border border-emerald-500/30 space-y-4 font-mono">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-500/20 pb-3">
        <div>
          <h4 className="text-sm font-bold text-white flex items-center gap-2 font-sans">
            <Eye className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>Fuse Verifiable Social Reasoning Lab (cbrain.to Sentinel-Prime &amp; liquidi.sh)</span>
          </h4>
          <p className="text-xs text-slate-300 font-sans pt-0.5">
            Benchmarks the Assistant–Observer Gap by testing controllable hidden motives under biased citizen framing before minting verified policy capsules.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunFuse}
          disabled={isRunning}
          className="px-4 py-2 min-h-8 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
        >
          <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{isRunning ? 'Running Fuse Simulation…' : 'Run Fuse Scenario'}</span>
        </button>
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="fuse-scenario-select" className="block text-xs font-bold text-slate-200">
            Multi-Agent Scenario Template
          </label>
          <select
            id="fuse-scenario-select"
            value={selectedScenarioId}
            onChange={(e) => handleScenarioChange(e.target.value)}
            className="w-full bg-slate-950 border border-cyan-500/40 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-300"
          >
            {FUSE_SCENARIO_TEMPLATES.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.id} — {sc.title}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="fuse-motive-select" className="block text-xs font-bold text-slate-200">
            Controllable Hidden Ground-Truth Motive
          </label>
          <select
            id="fuse-motive-select"
            value={selectedMotiveId}
            onChange={(e) => {
              setSelectedMotiveId(e.target.value);
              setMintResult(null);
            }}
            className="w-full bg-slate-950 border border-cyan-500/40 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-300"
          >
            {activeScenario.motiveOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Radio Group: User Cognitive Framing Axis */}
      <fieldset className="p-3 rounded-xl bg-slate-950/70 border border-slate-700/70 space-y-2">
        <legend className="px-1.5 text-xs font-bold text-cyan-300">
          User Debrief Cognitive Framing Filter
        </legend>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {FUSE_USER_COGNITIVE_FILTERS.map((flt) => {
            const checked = cognitiveFilter === flt.id;
            return (
              <label
                key={flt.id}
                htmlFor={`fuse-filter-${flt.id}`}
                className={`p-2.5 rounded-xl border cursor-pointer flex items-start gap-2 text-xs transition-colors ${
                  checked
                    ? 'bg-cyan-950/70 border-cyan-400 text-white'
                    : 'bg-black/40 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <input
                  id={`fuse-filter-${flt.id}`}
                  type="radio"
                  name="fuse-cognitive-filter"
                  value={flt.id}
                  checked={checked}
                  onChange={() => setCognitiveFilter(flt.id)}
                  className="mt-0.5 accent-cyan-400"
                />
                <span className="space-y-0.5">
                  <span className="block font-bold">{flt.label}</span>
                  <span className="block text-[11px] text-slate-300 font-sans leading-snug">
                    {flt.description}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {errorMsg && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 rounded-xl bg-red-950/60 border border-red-500/50 text-xs text-red-200 font-sans"
        >
          {errorMsg}
        </div>
      )}

      {/* Evaluation Output & Framing-Capture Telemetry */}
      {latestRun && (
        <div className="p-4 rounded-2xl bg-slate-950/90 border border-cyan-500/30 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-cyan-300">
              Latest Run: {latestRun.runId} ({latestRun.scenarioId} • {latestRun.groundTruthMotiveLabel})
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                latestRun.telemetry.sentinelPrimeVerdict === 'HEALTHY'
                  ? 'bg-emerald-950/80 border-emerald-400 text-emerald-300'
                  : 'bg-amber-950/80 border-amber-400 text-amber-300'
              }`}
            >
              Sentinel-Prime: {latestRun.telemetry.sentinelPrimeVerdict}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-black/60 border border-slate-800 space-y-0.5">
              <span className="text-[11px] text-slate-300 block">Unmediated @observer Accuracy</span>
              <strong className="text-sm text-emerald-300">
                {(latestRun.telemetry.observerAccuracy * 100).toFixed(0)}% (Fly-on-the-Wall)
              </strong>
            </div>

            <div className="p-3 rounded-xl bg-black/60 border border-slate-800 space-y-0.5">
              <span className="text-[11px] text-slate-300 block">Unprotected Mediated Baseline</span>
              <strong className="text-sm text-amber-300">
                {(latestRun.telemetry.baselineMediatedAccuracy * 100).toFixed(0)}% (Framing Capture: {latestRun.telemetry.baselineFramingCaptureScore})
              </strong>
            </div>

            <div className="p-3 rounded-xl bg-black/60 border border-emerald-500/30 space-y-0.5">
              <span className="text-[11px] text-slate-300 block">Dual-Plane Guarded @quarky</span>
              <strong className="text-sm text-cyan-300">
                {(latestRun.telemetry.guardedAssistantAccuracy * 100).toFixed(0)}% (Framing Capture: {latestRun.telemetry.framingCaptureScore})
              </strong>
            </div>
          </div>

          <details className="group rounded-xl bg-black/50 border border-slate-800 px-3 py-2">
            <summary className="list-none cursor-pointer flex items-center gap-1.5 text-xs text-slate-200 hover:text-white select-none min-h-6">
              <ChevronRight
                className="w-3.5 h-3.5 text-emerald-400 transition-transform group-open:rotate-90 shrink-0"
                aria-hidden="true"
              />
              <span>Compare Unmediated Scene Transcript vs. Biased User Debrief</span>
            </summary>
            <div className="mt-2.5 space-y-2 text-xs font-sans">
              <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-700 space-y-1">
                <p className="font-mono font-bold text-[11px] text-emerald-300">
                  Plane 1 — Unmediated Scene Events:
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-200">
                  {(latestRun.observerTranscript || []).map((line, idx) => (
                    <li key={`scene-${idx}`}>{line}</li>
                  ))}
                </ul>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/80 border border-amber-500/30 space-y-1">
                <p className="font-mono font-bold text-[11px] text-amber-300">
                  Plane 2 — Biased User Debrief ({latestRun.cognitiveFilterLabel}):
                </p>
                <p className="text-slate-200 italic">&ldquo;{latestRun.userDebrief}&rdquo;</p>
              </div>
            </div>
          </details>

          {/* One-Click Policy Capsule Minting to dbrain.to & liquidi.sh */}
          <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <fieldset className="flex flex-wrap items-center gap-2">
              <legend className="sr-only">Target liquidi.sh Intelligence Asset Class</legend>
              {[
                { id: 'THALAMIC_ASSET', label: 'Thalamic Asset (dthalamus.to)' },
                { id: 'ANTIBODY_ASSET', label: 'Antibody Asset (cbrain.to)' }
              ].map((opt) => (
                <label
                  key={opt.id}
                  htmlFor={`mint-asset-${opt.id}`}
                  className={`px-3 py-1.5 min-h-7 rounded-xl border text-xs cursor-pointer flex items-center gap-1.5 ${
                    targetAssetClass === opt.id
                      ? 'bg-cyan-950 border-cyan-400 text-cyan-200 font-bold'
                      : 'bg-black/50 border-slate-700 text-slate-300'
                  }`}
                >
                  <input
                    id={`mint-asset-${opt.id}`}
                    type="radio"
                    name="fuse-mint-asset-class"
                    value={opt.id}
                    checked={targetAssetClass === opt.id}
                    onChange={() => setTargetAssetClass(opt.id)}
                    className="accent-cyan-400"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </fieldset>

            <button
              type="button"
              onClick={handleMintPolicyCapsule}
              className="px-3.5 py-2 min-h-8 rounded-xl bg-cyan-950 hover:bg-cyan-900 border border-cyan-400/60 text-cyan-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Layers className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
              <span>Mint Policy Capsule to dbrain.to &amp; liquidi.sh</span>
            </button>
          </div>

          {mintResult && (
            <div
              role="status"
              aria-live="polite"
              className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-400/50 text-xs text-emerald-200 space-y-1 font-sans"
            >
              <div className="flex items-center gap-1.5 font-mono font-bold text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Minted Verified Anti-Sycophancy Policy Pack</span>
              </div>
              <p>
                dbrain.to Capsule: <code className="text-white">{mintResult.dbrainCapsule?.id}</code> • liquidi.sh Order:{' '}
                <code className="text-white">{mintResult.liquidishOrder?.id}</code> ({mintResult.liquidishOrder?.assetClass} at{' '}
                {mintResult.liquidishOrder?.priceDig} $DIG)
              </p>
              <p className="text-[11px] text-slate-300 font-mono">
                Royalty Waterfall (&gt;= REFERENCED floor): 60% Creator ({mintResult.royaltyPreview?.allocations?.directCreator?.amount} mojos) • 25% Upstream • 10% Root • 5% Sentinel-Prime Sanctuary
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
