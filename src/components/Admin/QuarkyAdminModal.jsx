import { useState, useEffect } from 'react';
import { X, Bot, ShieldCheck, Cpu, Check, AlertCircle, RefreshCw, ListFilter, Trash2, Zap, Clock, CheckCircle2, Search, Layers } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { queryQuarkyFactCheck, subscribeQuarkyQueue, clearQuarkyQueue, removeQuarkyQueueItem, fetchAvailableLlmModels } from '../../services/quarkyFactCheckService';

export default function QuarkyAdminModal({ isOpen, onClose }) {
  const { isHiggsDaoFounder, profile, quarkyEndpoint, quarkyToken, quarkyModel, comfyUiEndpoint, updateQuarkyConfig } = useWallet();

  const [activeTab, setActiveTab] = useState('config'); // 'config' | 'queue'
  const [endpointInput, setEndpointInput] = useState(quarkyEndpoint || 'http://quarky.higgs.global:1234/v1/chat/completions');
  const [tokenInput, setTokenInput] = useState(quarkyToken || '');
  const [modelInput, setModelInput] = useState(quarkyModel || 'qwen2.5-27b-instruct');
  const [comfyEndpointInput, setComfyEndpointInput] = useState(comfyUiEndpoint || 'http://quarky.higgs.global:8188');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  // Dynamic Model Discovery State
  const [availableModels, setAvailableModels] = useState([]);
  const [isFetchingModels, setIsFetchingModels] = useState(false);
  const [modelFetchMsg, setModelFetchMsg] = useState(null);

  // Queue Telemetry State
  const [queueItems, setQueueItems] = useState([]);

  useEffect(() => {
    if (quarkyEndpoint) setEndpointInput(quarkyEndpoint);
    if (quarkyToken !== undefined) setTokenInput(quarkyToken);
    if (quarkyModel) setModelInput(quarkyModel);
    if (comfyUiEndpoint) setComfyEndpointInput(comfyUiEndpoint);
  }, [quarkyEndpoint, quarkyToken, quarkyModel, comfyUiEndpoint]);

  useEffect(() => {
    if (!isOpen) return;
    const unsubscribe = subscribeQuarkyQueue((items) => {
      setQueueItems([...items]);
    });
    return () => unsubscribe();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = (e) => {
    e.preventDefault();
    updateQuarkyConfig(endpointInput.trim(), tokenInput.trim(), comfyEndpointInput.trim(), modelInput.trim());
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
    }, 1500);
  };

  const handleFetchModels = async () => {
    setIsFetchingModels(true);
    setModelFetchMsg(null);
    try {
      const models = await fetchAvailableLlmModels(endpointInput.trim(), tokenInput.trim());
      if (models && models.length > 0) {
        setAvailableModels(models);
        setModelFetchMsg({ type: 'success', text: `Found ${models.length} model(s) from endpoint.` });
        if (!models.includes(modelInput) && models[0]) {
          setModelInput(models[0]);
        }
      } else {
        setModelFetchMsg({ type: 'warn', text: 'No models found or /v1/models returned empty. Check server & CORS.' });
      }
    } catch (err) {
      setModelFetchMsg({ type: 'error', text: `Failed to fetch models: ${err.message}` });
    } finally {
      setIsFetchingModels(false);
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    const start = Date.now();
    try {
      const reply = await queryQuarkyFactCheck({
        postContent: 'Testing zero-latency quantum superposition state sync on testnet11.',
        postAuthor: profile?.displayName || 'Admin',
        endpoint: endpointInput.trim(),
        token: tokenInput.trim(),
        model: modelInput.trim(),
        comfyUiEndpoint: comfyEndpointInput.trim(),
        postType: 'Boson Test',
        timeoutMs: 60000,
        maxRetries: 0
      });
      const elapsed = Date.now() - start;
      if (reply && !reply.includes('Quarky Authentication Notice') && !reply.includes('Offline')) {
        updateQuarkyConfig(endpointInput.trim(), tokenInput.trim(), comfyEndpointInput.trim(), modelInput.trim());
      }
      setTestResult({ success: true, text: reply, latencyMs: elapsed });
    } catch (err) {
      setTestResult({ success: false, text: err.message || 'Connection failed' });
    } finally {
      setIsTesting(false);
    }
  };

  const pendingCount = queueItems.filter(i => i.status === 'QUEUED' || i.status === 'PROCESSING').length;
  const completedCount = queueItems.filter(i => i.status === 'COMPLETED').length;

  return (
    <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="holographic-panel w-full max-w-2xl p-6 sm:p-8 rounded-3xl space-y-6 border-cyan-400/60 shadow-[0_0_30px_rgba(0,255,255,0.3)] relative font-mono mt-4 max-h-[90vh] flex flex-col">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-black/60 border border-cyan-500/30 text-slate-400 hover:text-white cursor-pointer z-20"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Rising Badge Header */}
        <div className="absolute -top-3.5 left-8 z-20 px-4 py-1 rounded-t-xl rounded-b-md bg-amber-950 border border-amber-400 text-amber-300 shadow-[0_-4px_12px_rgba(245,158,11,0.3)] flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4 text-amber-400" />
          <span>Higgs.global DAO Founder Authority</span>
        </div>

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-4 pt-2 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-cyan-950/80 border border-cyan-400 flex items-center justify-center text-cyan-300 text-2xl shadow-[0_0_15px_rgba(0,255,255,0.3)] shrink-0">
              ⚛️
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-white font-sans flex items-center gap-2">
                <span>Quarky AI Agent Control Center</span>
              </h3>
              <p className="text-xs text-cyan-400 font-mono mt-0.5">
                AMD Ryzen Stryx AI HALO • Autonomous Fact-Checker Monitor
              </p>
            </div>
          </div>
        </div>

        {/* Sub-Tab Navigation Bar */}
        <div className="flex items-center gap-2 border-b border-cyan-500/20 pb-2 shrink-0">
          <button
            onClick={() => setActiveTab('config')}
            className={`px-4 py-2 rounded-xl text-xs font-bold font-mono transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'config'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 shadow-[0_0_12px_rgba(0,255,255,0.3)]'
                : 'text-slate-400 hover:text-white hover:bg-black/40'
            }`}
          >
            <Cpu className="w-4 h-4 text-cyan-400" />
            <span>AI Agent Config</span>
          </button>

          <button
            onClick={() => setActiveTab('queue')}
            className={`px-4 py-2 rounded-xl text-xs font-bold font-mono transition-all flex items-center gap-2 cursor-pointer relative ${
              activeTab === 'queue'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 shadow-[0_0_12px_rgba(0,255,255,0.3)]'
                : 'text-slate-400 hover:text-white hover:bg-black/40'
            }`}
          >
            <ListFilter className="w-4 h-4 text-violet-400" />
            <span>Live Query Queue</span>
            {pendingCount > 0 ? (
              <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-amber-400 text-black font-extrabold animate-pulse">
                {pendingCount}
              </span>
            ) : (
              <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-cyan-950 border border-cyan-500/40 text-cyan-300">
                {queueItems.length}
              </span>
            )}
          </button>
        </div>

        {!isHiggsDaoFounder ? (
          <div className="p-4 rounded-2xl bg-red-950/40 border border-red-500/40 text-red-300 text-xs space-y-2 font-sans shrink-0">
            <div className="font-bold flex items-center gap-2 text-sm text-red-400">
              <AlertCircle className="w-5 h-5" />
              <span>Founder Authority Required</span>
            </div>
            <p>
              Only founding members of the official <strong>Higgs.global DAO</strong> (e.g. <code>@drquantum</code> or <code>@demo</code>) are authorized to inspect the Quarky AI HALO query queue or adjust Bearer credentials.
            </p>
          </div>
        ) : activeTab === 'config' ? (
          <form onSubmit={handleSave} className="space-y-4 overflow-y-auto pr-1 flex-1">
            <div className="p-3 rounded-2xl bg-black/60 border border-cyan-500/20 text-[11px] text-slate-300 font-sans leading-relaxed">
              Logged in as <strong className="text-cyan-300 font-mono">{profile?.username || '@DrQuantum'}</strong> (Official Higgs.global DAO Founder). Mentions of <strong className="text-cyan-300">@quarky</strong> in Bosons & Fermions will query your local AMD Ryzen Stryx AI HALO endpoint using this Bearer token.
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-cyan-300 font-bold font-mono flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                <span>AMD Stryx AI API Endpoint URL</span>
              </label>
              <input
                type="text"
                value={endpointInput}
                onChange={(e) => setEndpointInput(e.target.value)}
                placeholder="http://quarky.higgs.global:1234/v1/chat/completions"
                className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
                required
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs text-cyan-300 font-bold font-mono flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-cyan-400" />
                  <span>LLM Model Identifier</span>
                </label>
                <button
                  type="button"
                  onClick={handleFetchModels}
                  disabled={isFetchingModels}
                  className="px-2.5 py-1 rounded-lg bg-cyan-950/80 border border-cyan-500/40 text-[10px] font-mono text-cyan-300 hover:bg-cyan-900/60 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  title="Query /v1/models from the endpoint"
                >
                  <Search className={`w-3 h-3 text-cyan-400 ${isFetchingModels ? 'animate-spin' : ''}`} />
                  <span>{isFetchingModels ? 'Scanning...' : 'Scan Endpoint Models'}</span>
                </button>
              </div>

              <div className="relative">
                <input
                  type="text"
                  value={modelInput}
                  onChange={(e) => setModelInput(e.target.value)}
                  placeholder="e.g. qwen2.5-27b-instruct or loaded model ID"
                  list="quarky-available-models-list"
                  className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
                  required
                />
                <datalist id="quarky-available-models-list">
                  {availableModels.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>

              {modelFetchMsg && (
                <p className={`text-[10px] font-mono ${
                  modelFetchMsg.type === 'success' ? 'text-emerald-400' : modelFetchMsg.type === 'warn' ? 'text-amber-400' : 'text-red-400'
                }`}>
                  {modelFetchMsg.text}
                </p>
              )}

              {availableModels.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[10px] text-slate-400 font-mono self-center">Available:</span>
                  {availableModels.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModelInput(m)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono border transition-all cursor-pointer ${
                        modelInput === m
                          ? 'bg-cyan-500/30 border-cyan-400 text-cyan-200 font-bold shadow-[0_0_8px_rgba(0,255,255,0.4)]'
                          : 'bg-black/50 border-cyan-500/20 text-slate-400 hover:text-white hover:border-cyan-500/40'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-cyan-300 font-bold font-mono flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-cyan-400" />
                <span>Quarky AI Bearer Token</span>
              </label>
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Paste Bearer Token (e.g. sk-stryx-halo-secret-key)..."
                className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
              />
              <p className="text-[10px] text-slate-400 font-mono">
                {tokenInput ? '✓ Bearer token configured' : 'ℹ️ Optional if endpoint does not require authorization'}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-cyan-300 font-bold font-mono flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>ComfyUI Image Generation Endpoint URL</span>
              </label>
              <input
                type="text"
                value={comfyEndpointInput}
                onChange={(e) => setComfyEndpointInput(e.target.value)}
                placeholder="http://quarky.higgs.global:8188"
                className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
                required
              />
              <p className="text-[10px] text-slate-400 font-mono">
                Mentions of @quarky asking to generate/draw an image route prompts to this ComfyUI API.
              </p>
            </div>

            {testResult && (
              <div className={`p-3 rounded-xl text-xs font-mono space-y-1.5 ${
                testResult.success ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300' : 'bg-red-950/60 border border-red-500/40 text-red-300'
              }`}>
                <div className="font-bold flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-1.5">
                    {testResult.success ? <Check className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4 text-red-400" />}
                    <span>{testResult.success ? 'Quarky AI Test Response Received' : 'API Connection Warning'}</span>
                  </div>
                  {testResult.latencyMs !== undefined && (
                    <span className="text-[10px] text-cyan-300 bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-500/30 font-mono">
                      {testResult.latencyMs} ms
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-sans text-slate-200 leading-relaxed">{testResult.text}</p>
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={isTesting}
                className="flex-1 py-3 rounded-xl bg-black/80 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-950/60 transition-all text-xs font-bold font-mono flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isTesting ? 'animate-spin' : ''}`} />
                <span>{isTesting ? 'Querying LLM...' : 'Test Connection'}</span>
              </button>

              <button
                type="submit"
                className="flex-1 btn-quantum-primary py-3 rounded-xl text-xs uppercase font-extrabold cursor-pointer shadow-[0_0_15px_rgba(0,255,255,0.3)] text-black flex items-center justify-center gap-1.5"
              >
                {saveSuccess ? <Check className="w-4 h-4 text-black" /> : null}
                <span>{saveSuccess ? 'Config Saved!' : 'Save AI Config'}</span>
              </button>
            </div>
          </form>
        ) : (
          /* Live Query Queue View */
          <div className="space-y-4 overflow-y-auto pr-1 flex-1">
            {/* Queue Telemetry Cards */}
            <div className="grid grid-cols-3 gap-3 font-mono">
              <div className="p-3 rounded-2xl bg-black/60 border border-cyan-500/20 space-y-1">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Queue Telemetry</span>
                <div className="text-sm font-bold text-amber-400 flex items-center gap-1">
                  <Zap className="w-4 h-4 text-amber-400 animate-pulse" />
                  <span>{pendingCount} Pending / {completedCount} Done</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-black/60 border border-cyan-500/20 space-y-1">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Target Host</span>
                <div className="text-xs font-bold text-emerald-400 flex items-center gap-1 truncate" title={endpointInput}>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
                  <span className="truncate">{endpointInput ? (() => { try { return new URL(endpointInput).hostname; } catch { return 'quarky.higgs.global'; } })() : 'quarky.higgs.global'}</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-black/60 border border-cyan-500/20 space-y-1">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Active Model</span>
                <div className="text-xs font-bold text-cyan-300 flex items-center gap-1 truncate" title={modelInput}>
                  <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="truncate">{modelInput || 'qwen2.5-27b-instruct'}</span>
                </div>
              </div>
            </div>

            {/* Queue Table Header & Clear Button */}
            <div className="flex items-center justify-between pt-1 font-mono text-xs">
              <span className="text-slate-300 font-bold flex items-center gap-1.5">
                <span>Active Queries</span>
                <span className="text-[11px] text-slate-400 font-normal">({queueItems.length} total)</span>
              </span>
              {queueItems.length > 0 && (
                <button
                  onClick={clearQuarkyQueue}
                  className="px-3 py-1 rounded-xl bg-red-950/40 border border-red-500/30 text-red-300 hover:bg-red-900/60 transition-colors text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-400" />
                  <span>Clear Queue</span>
                </button>
              )}
            </div>

            {/* Queue Items List */}
            {queueItems.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-black/40 border border-cyan-500/10 text-xs text-slate-400 font-sans">
                No active queries in @quarky queue. Post a boson or fermion comment mentioning <strong className="text-cyan-300 font-mono">@quarky</strong> to see live processing!
              </div>
            ) : (
              <div className="space-y-3">
                {queueItems.map((item) => (
                  <div
                    key={item.id}
                    className={`p-4 rounded-2xl border transition-all relative ${
                      item.status === 'PROCESSING'
                        ? 'bg-cyan-950/40 border-cyan-400/80 shadow-[0_0_15px_rgba(0,255,255,0.25)]'
                        : item.status === 'QUEUED'
                        ? 'bg-amber-950/30 border-amber-500/40'
                        : 'bg-black/50 border-cyan-500/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center flex-wrap gap-2 text-xs">
                          {/* Status Pill */}
                          {item.status === 'PROCESSING' && (
                            <span className="px-2 py-0.5 rounded-full bg-cyan-950 border border-cyan-400 text-cyan-300 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1 shadow-[0_0_8px_rgba(0,255,255,0.6)]">
                              <RefreshCw className="w-3 h-3 text-cyan-400 animate-spin" />
                              PROCESSING
                            </span>
                          )}
                          {item.status === 'RETRYING' && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-950 border border-amber-400 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1 shadow-[0_0_8px_rgba(245,158,11,0.5)]">
                              <RefreshCw className="w-3 h-3 text-amber-400 animate-spin" />
                              RETRYING {item.retryCount ? `(#${item.retryCount})` : ''}
                            </span>
                          )}
                          {item.status === 'QUEUED' && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-950 border border-amber-400 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                              <Clock className="w-3 h-3 text-amber-400" />
                              QUEUED
                            </span>
                          )}
                          {item.status === 'COMPLETED' && (
                            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1 ${
                              item.isSimulated
                                ? 'bg-amber-950/80 border-amber-500/60 text-amber-300'
                                : 'bg-emerald-950 border-emerald-400 text-emerald-300'
                            }`}>
                              <CheckCircle2 className="w-3 h-3" />
                              {item.isSimulated ? `SIMULATED (${item.latencyMs}ms)` : `LIVE INFERENCE (${item.latencyMs}ms)`}
                            </span>
                          )}
                          {item.status === 'FAILED' && (
                            <span className="px-2 py-0.5 rounded-full bg-red-950 border border-red-400 text-red-300 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                              <AlertCircle className="w-3 h-3" />
                              FAILED
                            </span>
                          )}

                          <span className="font-bold text-cyan-300">{item.postAuthor}</span>
                          <span className="text-[10px] text-slate-400">• {item.postType}</span>
                          {item.model && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-black/60 border border-cyan-500/30 text-cyan-400 font-mono">
                              {item.model}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-200 font-sans italic pt-0.5">
                          &quot;{item.postContent}&quot;
                        </p>

                        {item.response && (
                          <div className="mt-2 p-2.5 rounded-xl bg-black/60 border border-cyan-500/20 text-[11px] text-cyan-200 font-sans">
                            <strong className="text-cyan-400 font-mono block text-[10px] uppercase">Quarky AI Output:</strong>
                            {item.response}
                          </div>
                        )}
                      </div>

                      <button
                        onClick={() => removeQuarkyQueueItem(item.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-white/5 transition-colors cursor-pointer"
                        title="Remove queue entry"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
