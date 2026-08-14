import React, { useState, useEffect } from 'react';
import { ShieldCheck, Activity, Cpu, HardDrive, Server, AlertTriangle, CheckCircle2, Clock, Users, RefreshCw, Bot, Check, AlertCircle, ListFilter, Trash2, Zap, ShieldAlert, ArrowUp, ArrowDown } from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { queryQuarkyFactCheck, subscribeQuarkyQueue, clearQuarkyQueue, removeQuarkyQueueItem } from '../../services/quarkyFactCheckService';
import { subscribeAegisLogs, clearAegisLogs, overrideContentRating } from '../../services/quarkyAegisModeratorService';
import { formatDisplayHandle } from '../../services/xcHandleService';

export default function AdminDashboard() {
  const { isConnected, address, profile, isHiggsDaoFounder, quarkyEndpoint, quarkyToken, comfyUiEndpoint, updateQuarkyConfig, quarkyWorkflowConfig, updateQuarkyWorkflowConfig } = useWallet();
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'quarky' | 'nodes' | 'audit'

  // Quarky Config Form State
  const [endpointInput, setEndpointInput] = useState(quarkyEndpoint || 'http://192.168.1.70:1234/v1/chat/completions');
  const [tokenInput, setTokenInput] = useState(quarkyToken || '');
  const [comfyEndpointInput, setComfyEndpointInput] = useState(comfyUiEndpoint || 'http://quarky.higgs.global:8188');

  // Quarky Workflow Selector & Fallback Priority State
  const [primaryTxt2Img, setPrimaryTxt2Img] = useState(quarkyWorkflowConfig?.primaryTxt2ImgWorkflow || 'z_image_turbo');
  const [primaryImg2Img, setPrimaryImg2Img] = useState(quarkyWorkflowConfig?.primaryImg2ImgWorkflow || 'z_image_turbo');
  const [fallbackPriority, setFallbackPriority] = useState(quarkyWorkflowConfig?.workflowFallbackPriority || ['z_image_turbo', 'qwen_image', 'flux2_klein', 'standard_checkpoint']);
  const [enableFallback, setEnableFallback] = useState(quarkyWorkflowConfig?.enableWorkflowFallback !== false);
  const [samplingSteps, setSamplingSteps] = useState(quarkyWorkflowConfig?.samplingSteps || 40);
  const [cfgScale, setCfgScale] = useState(quarkyWorkflowConfig?.cfgScale || 7.0);
  const [denoiseStrength, setDenoiseStrength] = useState(quarkyWorkflowConfig?.denoiseStrength || 0.55);
  const [negativePromptInput, setNegativePromptInput] = useState(
    quarkyWorkflowConfig?.negativePrompt ?? 'deformed, bad anatomy:1.4, extra limbs, missing fingers, blurry, low quality, cartoon, painting, illustration, CGI, 3d render, watermark, text, oversaturated'
  );

  useEffect(() => {
    if (quarkyWorkflowConfig) {
      setPrimaryTxt2Img(quarkyWorkflowConfig.primaryTxt2ImgWorkflow || 'z_image_turbo');
      setPrimaryImg2Img(quarkyWorkflowConfig.primaryImg2ImgWorkflow || 'z_image_turbo');
      setFallbackPriority(quarkyWorkflowConfig.workflowFallbackPriority || ['z_image_turbo', 'qwen_image', 'flux2_klein', 'standard_checkpoint']);
      setEnableFallback(quarkyWorkflowConfig.enableWorkflowFallback !== false);
      setSamplingSteps(quarkyWorkflowConfig.samplingSteps || 40);
      setCfgScale(quarkyWorkflowConfig.cfgScale || 7.0);
      setDenoiseStrength(quarkyWorkflowConfig.denoiseStrength || 0.55);
      setNegativePromptInput(
        quarkyWorkflowConfig.negativePrompt ?? 'deformed, bad anatomy:1.4, extra limbs, missing fingers, blurry, low quality, cartoon, painting, illustration, CGI, 3d render, watermark, text, oversaturated'
      );
    }
  }, [quarkyWorkflowConfig]);

  const movePriorityUp = (index) => {
    if (index <= 0) return;
    const newArr = [...fallbackPriority];
    const temp = newArr[index - 1];
    newArr[index - 1] = newArr[index];
    newArr[index] = temp;
    setFallbackPriority(newArr);
  };

  const movePriorityDown = (index) => {
    if (index >= fallbackPriority.length - 1) return;
    const newArr = [...fallbackPriority];
    const temp = newArr[index + 1];
    newArr[index + 1] = newArr[index];
    newArr[index] = temp;
    setFallbackPriority(newArr);
  };

  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  // Live Quarky Queue State
  const [queueItems, setQueueItems] = useState([]);
  const [quarkySubTab, setQuarkySubTab] = useState('queue'); // 'queue' | 'config'

  // Live Aegis Safety Moderator Logs
  const [aegisLogs, setAegisLogs] = useState([]);

  useEffect(() => {
    const unsubQuarky = subscribeQuarkyQueue((items) => {
      setQueueItems([...items]);
    });
    const unsubAegis = subscribeAegisLogs((logs) => {
      setAegisLogs([...logs]);
    });
    return () => {
      unsubQuarky();
      unsubAegis();
    };
  }, []);

  const handleSaveQuarkyConfig = (e) => {
    e.preventDefault();
    updateQuarkyConfig(endpointInput.trim(), tokenInput.trim(), comfyEndpointInput.trim());
    updateQuarkyWorkflowConfig({
      primaryTxt2ImgWorkflow: primaryTxt2Img,
      primaryImg2ImgWorkflow: primaryImg2Img,
      workflowFallbackPriority: fallbackPriority,
      enableWorkflowFallback: enableFallback,
      samplingSteps: Number(samplingSteps) || 40,
      cfgScale: Number(cfgScale) || 7.0,
      denoiseStrength: Number(denoiseStrength) || 0.55,
      negativePrompt: negativePromptInput.trim()
    });
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const reply = await queryQuarkyFactCheck({
        postContent: 'Testing zero-latency quantum superposition state sync on testnet11.',
        postAuthor: profile?.displayName || 'Admin',
        endpoint: endpointInput.trim(),
        token: tokenInput.trim(),
        comfyUiEndpoint: comfyEndpointInput.trim(),
        postType: 'Boson Test'
      });
      setTestResult({ success: true, text: reply });
    } catch (err) {
      setTestResult({ success: false, text: err.message || 'Connection failed' });
    } finally {
      setIsTesting(false);
    }
  };

  const pendingCount = queueItems.filter(i => i.status === 'QUEUED' || i.status === 'PROCESSING').length;
  const completedCount = queueItems.filter(i => i.status === 'COMPLETED').length;

  const [auditLogs, setAuditLogs] = useState([
    { id: 'log_1', type: 'INFO', message: 'DIG Mirror Node 192.168.2.208 synced Merkle root 0x4b12...8c90', timestamp: '2 minutes ago' },
    { id: 'log_2', type: 'WARN', message: 'Rate limit threshold reached for unverified IP 45.33.12.90', timestamp: '15 minutes ago' },
    { id: 'log_3', type: 'INFO', message: 'DataLayer Store 0x9a8f...4e12 updated spending height to #421,900', timestamp: '1 hour ago' }
  ]);

  const [queues, setQueues] = useState([
    { name: 'DataLayer Delta Sync Queue', pending: 0, processed: 14200, status: 'Active' },
    { name: 'DIG Mirror Replication Worker', pending: 2, processed: 8940, status: 'Active' },
    { name: 'Offer File Expiry Monitor', pending: 0, processed: 2310, status: 'Idle' }
  ]);

  const [managedNodes, setManagedNodes] = useState([
    { id: 'n1', ip: '192.168.2.208:8888', region: 'US-East', status: 'Verified', bandwidth: '1.2 GB/s' },
    { id: 'n2', ip: '96.231.135.166:8889', region: 'EU-Central', status: 'Verified', bandwidth: '850 MB/s' },
    { id: 'n3', ip: '172.16.42.10:8888', region: 'JP-East', status: 'Pending', bandwidth: '420 MB/s' }
  ]);

  const handleToggleNodeStatus = (id) => {
    setManagedNodes(managedNodes.map(n => {
      if (n.id === id) {
        return { ...n, status: n.status === 'Verified' ? 'Pending' : 'Verified' };
      }
      return n;
    }));
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-16 font-sans relative">
      {/* Rising Badge Header */}
      {isHiggsDaoFounder && (
        <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-amber-950 border border-amber-400 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.3)] text-xs font-mono font-extrabold uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4 text-amber-400" />
          <span>Higgs.global DAO Founder Authority</span>
          <span className="text-[10px] text-amber-400/80">({formatDisplayHandle(address, profile?.username)})</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-cyan-400" />
            Protocol Admin & Audit Dashboard
          </h2>
          <p className="text-xs font-mono text-slate-400">Monitor protocol health, background queues, security logs & DIG node operators</p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-3 py-1 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-500/40 font-bold flex items-center gap-1">
            <Activity className="w-3.5 h-3.5 animate-pulse" />
            System Normal
          </span>
        </div>
      </div>

      {/* Overview Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono">
        <div className="holographic-panel p-4 rounded-2xl border-cyan-500/30 text-center space-y-1">
          <div className="text-2xl font-extrabold text-cyan-300">18%</div>
          <div className="text-[10px] text-slate-400 uppercase font-bold flex items-center justify-center gap-1">
            <Cpu className="w-3.5 h-3.5 text-cyan-400" /> CPU Load
          </div>
        </div>
        <div className="holographic-panel p-4 rounded-2xl border-violet-500/30 text-center space-y-1">
          <div className="text-2xl font-extrabold text-violet-300">2.4 GB</div>
          <div className="text-[10px] text-slate-400 uppercase font-bold flex items-center justify-center gap-1">
            <HardDrive className="w-3.5 h-3.5 text-violet-400" /> Memory Used
          </div>
        </div>
        <div className="holographic-panel p-4 rounded-2xl border-emerald-500/30 text-center space-y-1">
          <div className="text-2xl font-extrabold text-emerald-300">842</div>
          <div className="text-[10px] text-slate-400 uppercase font-bold flex items-center justify-center gap-1">
            <Server className="w-3.5 h-3.5 text-emerald-400" /> Active Nodes
          </div>
        </div>
        <div className="holographic-panel p-4 rounded-2xl border-pink-500/30 text-center space-y-1">
          <div className="text-2xl font-extrabold text-pink-300">#421,900</div>
          <div className="text-[10px] text-slate-400 uppercase font-bold flex items-center justify-center gap-1">
            <Clock className="w-3.5 h-3.5 text-pink-400" /> Spend Height
          </div>
        </div>
      </div>

      {/* Tab Filter Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 font-mono">
        {[
          { id: 'quarky', label: '⚛️ @quarky AI HALO Center' },
          { id: 'aegis', label: '🛡️ Aegis AI Safety Logs' },
          { id: 'overview', label: 'Protocol Queues' },
          { id: 'nodes', label: 'DIG Node Operators' },
          { id: 'audit', label: 'Security Audit Logs' }
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === t.id
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 shadow-[0_0_12px_rgba(0,255,255,0.2)]'
                : 'bg-black/40 text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* VIEW: QUARKY AI AGENT CONTROL CENTER */}
      {activeTab === 'quarky' && (
        <div className="holographic-panel p-6 sm:p-8 rounded-3xl space-y-6 border-cyan-400/60 font-mono">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-cyan-500/20 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-cyan-950/80 border border-cyan-400 flex items-center justify-center text-cyan-300 text-2xl shadow-[0_0_15px_rgba(0,255,255,0.3)] shrink-0">
                ⚛️
              </div>
              <div>
                <h3 className="text-xl font-extrabold text-white font-sans flex items-center gap-2">
                  <span>@quarky AI HALO Control Center</span>
                </h3>
                <p className="text-xs text-cyan-400 mt-0.5">
                  AMD Ryzen Stryx AI HALO • Autonomous Fact-Checker & Live Queue Monitor
                </p>
              </div>
            </div>

            {/* Sub-tab switches */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setQuarkySubTab('queue')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  quarkySubTab === 'queue' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50' : 'bg-black/40 text-slate-400'
                }`}
              >
                <ListFilter className="w-3.5 h-3.5 text-violet-400" />
                <span>Live Queue ({queueItems.length})</span>
              </button>
              <button
                onClick={() => setQuarkySubTab('config')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  quarkySubTab === 'config' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50' : 'bg-black/40 text-slate-400'
                }`}
              >
                <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                <span>Bearer Token Config</span>
              </button>
            </div>
          </div>

          {quarkySubTab === 'config' ? (
            <form onSubmit={handleSaveQuarkyConfig} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-black/60 border border-cyan-500/20 text-xs text-slate-300 font-sans leading-relaxed">
                Mentions of <strong className="text-cyan-300 font-mono">@quarky</strong> in Bosons or Fermions trigger an automatic AI query to your local neural cluster at <code className="text-cyan-300 font-mono">http://192.168.1.70:1234/v1/chat/completions</code> for answering questions, research assistance, and fact-checking on any topic.
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-cyan-300 font-bold flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                  <span>AMD Stryx AI API Endpoint URL</span>
                </label>
                <input
                  type="text"
                  value={endpointInput}
                  onChange={(e) => setEndpointInput(e.target.value)}
                  placeholder="http://192.168.1.70:1234/v1/chat/completions"
                  className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-cyan-300 font-bold flex items-center gap-1.5">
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
                <p className="text-[10px] text-slate-400">
                  {tokenInput ? '✓ Bearer token configured' : '⚠️ No token set — using local Stryx HALO simulation fallback'}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-cyan-300 font-bold flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span>ComfyUI Image Generation API Endpoint</span>
                </label>
                <input
                  type="text"
                  value={comfyEndpointInput}
                  onChange={(e) => setComfyEndpointInput(e.target.value)}
                  placeholder="http://quarky.higgs.global:8188"
                  className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
                  required
                />
                <p className="text-[10px] text-slate-400">
                  Mentions of @quarky asking to generate/draw an image will route prompts directly to this ComfyUI API.
                </p>
              </div>

              {/* Quarky AI Workflow Presets & Fallback Priority Panel */}
              <div className="p-4 rounded-2xl bg-cyan-950/30 border border-cyan-500/30 space-y-4">
                <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2">
                  <h4 className="text-xs font-extrabold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                    <Zap className="w-4 h-4 text-amber-400" />
                    <span>@quarky ComfyUI Workflow Configurator</span>
                  </h4>
                  <span className="text-[10px] bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded font-mono font-bold">
                    DAO Admin Panel
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-sans text-xs">
                  {/* Primary txt2img Workflow */}
                  <div className="space-y-1.5 font-mono">
                    <label className="text-[11px] text-slate-300 font-bold block">
                      Primary Text-to-Image (txt2img) Workflow:
                    </label>
                    <select
                      value={primaryTxt2Img}
                      onChange={(e) => setPrimaryTxt2Img(e.target.value)}
                      className="w-full bg-black/80 border border-cyan-500/40 rounded-xl p-2.5 text-xs text-cyan-200 focus:outline-none focus:border-cyan-400 font-mono cursor-pointer"
                    >
                      <option value="z_image_turbo">⚡ Z-Image-Turbo (AuraFlow 8-step Fast Model)</option>
                      <option value="qwen_image">🎨 Official Qwen-Image (Qwen2.5-VL + edit LoRAs)</option>
                      <option value="flux2_klein">🔷 FLUX.2 Klein Base 9B (FP8)</option>
                      <option value="standard_checkpoint">📦 Standard Checkpoint Fallback (SDXL / SD1.5)</option>
                    </select>
                  </div>

                  {/* Primary img2img Workflow */}
                  <div className="space-y-1.5 font-mono">
                    <label className="text-[11px] text-slate-300 font-bold block">
                      Primary Image-to-Image (img2img) Workflow:
                    </label>
                    <select
                      value={primaryImg2Img}
                      onChange={(e) => setPrimaryImg2Img(e.target.value)}
                      className="w-full bg-black/80 border border-cyan-500/40 rounded-xl p-2.5 text-xs text-cyan-200 focus:outline-none focus:border-cyan-400 font-mono cursor-pointer"
                    >
                      <option value="qwen_image">🎨 Official Qwen-Image Pipeline (qwen_image_workflow.json)</option>
                      <option value="z_image_turbo">⚡ Z-Image-Turbo img2img (turbo-image-to-image.json)</option>
                      <option value="flux2_klein">🔷 FLUX.2 Klein Base 9B img2img</option>
                    </select>
                  </div>
                </div>

                {/* Global Diffusion KSampler Parameters (Steps, CFG Scale & Denoise Strength) */}
                <div className="p-4 rounded-2xl bg-black/60 border border-cyan-500/30 font-mono space-y-4 shadow-[0_0_15px_rgba(0,255,255,0.05)]">
                  <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2">
                    <span className="text-xs text-cyan-300 font-bold uppercase tracking-wider block">Global Diffusion Sampling Parameters</span>
                    <span className="text-[10px] text-cyan-400 font-mono font-bold">Applies to All Models</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    {/* Sampling Steps Slider */}
                    <div className="space-y-1.5 bg-black/40 p-3 rounded-xl border border-cyan-500/20">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] text-slate-300 font-bold block">Sampling Steps:</label>
                        <span className="text-cyan-300 font-bold text-[11px]">{samplingSteps} Steps</span>
                      </div>
                      <input
                        type="range"
                        min="10"
                        max="80"
                        step="2"
                        value={samplingSteps}
                        onChange={(e) => setSamplingSteps(Number(e.target.value))}
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                      <span className="text-[9px] text-slate-400 block">Higher steps increase visual detail & fidelity (Default: 40).</span>
                    </div>

                    {/* CFG Scale Slider */}
                    <div className="space-y-1.5 bg-black/40 p-3 rounded-xl border border-cyan-500/20">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] text-slate-300 font-bold block">CFG / Guidance Scale:</label>
                        <span className="text-cyan-300 font-bold text-[11px]">{Number(cfgScale).toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min="1.0"
                        max="20.0"
                        step="0.1"
                        value={cfgScale}
                        onChange={(e) => setCfgScale(Number(e.target.value))}
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                      <span className="text-[9px] text-slate-400 block">Prompt adherence strength (.1 increments, Default: 7.0).</span>
                    </div>

                    {/* Denoise Strength Slider */}
                    <div className="space-y-1.5 bg-black/40 p-3 rounded-xl border border-cyan-500/20">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] text-slate-300 font-bold block">img2img Denoise:</label>
                        <span className="text-cyan-300 font-bold text-[11px]">{Number(denoiseStrength).toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min="0.0"
                        max="1.0"
                        step="0.1"
                        value={denoiseStrength}
                        onChange={(e) => setDenoiseStrength(Number(e.target.value))}
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                      <span className="text-[9px] text-slate-400 block">Image transformation variance (.1 increments, Default: 0.55).</span>
                    </div>
                  </div>
                </div>

                {/* Global Negative Prompts Configuration */}
                <div className="p-4 rounded-2xl bg-black/60 border border-cyan-500/30 font-mono space-y-2 shadow-[0_0_15px_rgba(0,255,255,0.05)]">
                  <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2">
                    <label className="text-xs text-cyan-300 font-bold uppercase tracking-wider block">
                      Global Negative Prompts
                    </label>
                    <button
                      type="button"
                      onClick={() => setNegativePromptInput('deformed, bad anatomy:1.4, extra limbs, missing fingers, blurry, low quality, cartoon, painting, illustration, CGI, 3d render, watermark, text, oversaturated')}
                      className="text-[10px] text-cyan-400 hover:text-cyan-200 underline cursor-pointer font-bold"
                    >
                      Reset to Default
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={negativePromptInput}
                    onChange={(e) => setNegativePromptInput(e.target.value)}
                    placeholder="deformed, bad anatomy:1.4, extra limbs, missing fingers, blurry, low quality, cartoon, painting, illustration, CGI, 3d render, watermark, text, oversaturated"
                    className="w-full bg-black/80 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono leading-relaxed resize-y"
                  />
                  <span className="text-[10px] text-slate-400 block font-sans">
                    These negative prompt tags are automatically injected into ComfyUI CLIP conditioning nodes across all supported image generation requests.
                  </span>
                </div>

                {/* Fallback Enable Toggle */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-black/50 border border-cyan-500/20 font-mono">
                  <div>
                    <span className="text-xs text-white font-bold block">Enable Automatic Multi-Workflow Fallback</span>
                    <span className="text-[10px] text-slate-400 block">If primary workflow encounters an execution error, automatically try secondary workflows in priority order.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={enableFallback}
                    onChange={(e) => setEnableFallback(e.target.checked)}
                    className="w-4 h-4 accent-cyan-400 cursor-pointer"
                  />
                </div>

                {/* Fallback Priority Ordering */}
                <div className="space-y-2 font-mono">
                  <label className="text-[11px] text-cyan-300 font-bold block">
                    Workflow Fallback Priority Ordering:
                  </label>
                  <div className="space-y-1.5">
                    {fallbackPriority.map((wfKey, idx) => {
                      const labels = {
                        qwen_image: '🎨 Official Qwen-Image Pipeline',
                        z_image_turbo: '⚡ Z-Image-Turbo Pipeline',
                        flux2_klein: '🔷 FLUX.2 Klein Base 9B',
                        standard_checkpoint: '📦 Standard Checkpoint Loader (SDXL / SD1.5)'
                      };
                      return (
                        <div key={wfKey} className="flex items-center justify-between p-2.5 rounded-xl bg-black/60 border border-cyan-500/20 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-300 text-[10px] font-bold flex items-center justify-center border border-cyan-500/40">
                              #{idx + 1}
                            </span>
                            <span className="text-slate-200 font-bold">{labels[wfKey] || wfKey}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => movePriorityUp(idx)}
                              disabled={idx === 0}
                              className="p-1 rounded bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/30 text-cyan-300 disabled:opacity-30 cursor-pointer"
                              title="Move Up in Priority"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => movePriorityDown(idx)}
                              disabled={idx === fallbackPriority.length - 1}
                              className="p-1 rounded bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/30 text-cyan-300 disabled:opacity-30 cursor-pointer"
                              title="Move Down in Priority"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {testResult && (
                <div className={`p-3.5 rounded-xl text-xs space-y-1 ${
                  testResult.success ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300' : 'bg-red-950/60 border border-red-500/40 text-red-300'
                }`}>
                  <div className="font-bold flex items-center gap-1.5">
                    {testResult.success ? <Check className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4 text-red-400" />}
                    <span>{testResult.success ? 'Quarky AI Test Response Received' : 'API Connection Warning'}</span>
                  </div>
                  <p className="text-xs font-sans text-slate-200">{testResult.text}</p>
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={isTesting}
                  className="flex-1 py-3 rounded-xl bg-black/80 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-950/60 transition-all text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isTesting ? 'animate-spin' : ''}`} />
                  <span>{isTesting ? 'Testing HALO...' : 'Test Connection'}</span>
                </button>

                <button
                  type="submit"
                  className="flex-1 btn-quantum-primary py-3 rounded-xl text-xs uppercase font-extrabold cursor-pointer text-black flex items-center justify-center gap-1.5 shadow-[0_0_15px_rgba(0,255,255,0.3)]"
                >
                  {saveSuccess ? <Check className="w-4 h-4 text-black" /> : null}
                  <span>{saveSuccess ? 'Config Saved!' : 'Save AI Config'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Queue Telemetry Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-black/60 border border-cyan-500/20 space-y-1">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Queue Telemetry</span>
                  <div className="text-sm font-bold text-amber-400 flex items-center gap-1">
                    <Zap className="w-4 h-4 text-amber-400 animate-pulse" />
                    <span>{pendingCount} Pending / {completedCount} Done</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-black/60 border border-cyan-500/20 space-y-1">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Local HALO Node</span>
                  <div className="text-sm font-bold text-emerald-400 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    <span>192.168.1.70</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-black/60 border border-cyan-500/20 space-y-1">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Avg Latency</span>
                  <div className="text-sm font-bold text-cyan-300 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    <span>22 ms</span>
                  </div>
                </div>
              </div>

              {/* Queue Table Header & Clear Button */}
              <div className="flex items-center justify-between pt-2">
                <span className="text-slate-300 font-bold text-xs flex items-center gap-1.5">
                  <span>Active @quarky Query Stream</span>
                  <span className="text-slate-400 font-normal">({queueItems.length} total)</span>
                </span>
                {queueItems.length > 0 && (
                  <button
                    onClick={clearQuarkyQueue}
                    className="px-3 py-1.5 rounded-xl bg-red-950/40 border border-red-500/30 text-red-300 hover:bg-red-900/60 transition-colors text-xs font-bold flex items-center gap-1 cursor-pointer"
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
                          <div className="flex items-center gap-2 text-xs">
                            {item.status === 'PROCESSING' && (
                              <span className="px-2 py-0.5 rounded-full bg-cyan-950 border border-cyan-400 text-cyan-300 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1 shadow-[0_0_8px_rgba(0,255,255,0.6)]">
                                <RefreshCw className="w-3 h-3 text-cyan-400 animate-spin" />
                                PROCESSING
                              </span>
                            )}
                            {item.status === 'QUEUED' && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-950 border border-amber-400 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                                <Clock className="w-3 h-3 text-amber-400" />
                                QUEUED
                              </span>
                            )}
                            {item.status === 'COMPLETED' && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-400 text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                COMPLETED ({item.latencyMs}ms)
                              </span>
                            )}

                            <span className="font-bold text-cyan-300">{item.postAuthor}</span>
                            <span className="text-[10px] text-slate-400">• {item.postType}</span>
                          </div>

                          <p className="text-xs text-slate-200 font-sans italic pt-0.5">
                            "{item.postContent}"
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
      )}

      {/* View: Queues */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-white font-sans">Background Job Queues</h3>
          <div className="space-y-3 font-mono">
            {queues.map((q, idx) => (
              <div key={idx} className="holographic-panel p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-cyan-500/20 text-xs">
                <div className="space-y-0.5">
                  <div className="font-bold text-white text-sm font-sans">{q.name}</div>
                  <div className="text-[10px] text-slate-400">Processed: {q.processed} jobs • Pending: {q.pending}</div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="px-3 py-1 rounded-full bg-emerald-950 text-emerald-400 text-[10px] font-bold border border-emerald-500/30">
                    {q.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* View: Nodes */}
      {activeTab === 'nodes' && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-white font-sans">DIG Node Operator Registry</h3>
          <div className="space-y-3 font-mono">
            {managedNodes.map((node) => (
              <div key={node.id} className="holographic-panel p-4 rounded-2xl flex items-center justify-between gap-4 border-cyan-500/20 text-xs">
                <div>
                  <div className="font-bold text-white text-sm font-sans">{node.ip}</div>
                  <div className="text-[10px] text-slate-400">{node.region} • Bandwidth: {node.bandwidth}</div>
                </div>
                <button
                  onClick={() => handleToggleNodeStatus(node.id)}
                  className={`px-4 py-1.5 rounded-full font-bold text-[10px] transition-colors cursor-pointer ${
                    node.status === 'Verified'
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                      : 'bg-yellow-950 text-yellow-300 border border-yellow-500/40'
                  }`}
                >
                  {node.status}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* View: Aegis AI Safety Logs */}
      {activeTab === 'aegis' && (
        <div className="space-y-4 font-mono">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-white font-sans flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-pink-400" />
                Quarky Aegis AI Safety Moderator Audit Logs
              </h3>
              <p className="text-xs text-slate-400">Multi-category AI content classification & automated age-gating log feed</p>
            </div>
            {aegisLogs.length > 0 && (
              <button
                type="button"
                onClick={clearAegisLogs}
                className="px-3 py-1.5 rounded-xl bg-red-950/60 border border-red-500/30 text-red-400 text-xs font-mono hover:bg-red-900/60 cursor-pointer"
              >
                Clear Audit Logs
              </button>
            )}
          </div>

          {aegisLogs.length === 0 ? (
            <div className="p-8 rounded-2xl holographic-panel text-center text-slate-400 text-xs">
              No content safety violations or evaluations recorded yet. All submitted Bosons are continuously scanned by Quarky Aegis.
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {aegisLogs.map((item) => (
                <div key={item.contentId} className="holographic-panel p-4 rounded-2xl border-pink-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-cyan-300 font-bold">{item.author}</span>
                    <span className="text-[10px] text-slate-400">{item.timestamp}</span>
                  </div>

                  {item.textSnippet && (
                    <p className="text-xs text-slate-200 font-sans italic">
                      "{item.textSnippet}"
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      item.contentRating === 'mature_18' ? 'bg-pink-950 text-pink-300 border border-pink-500/40' : 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                    }`}>
                      {item.contentRating}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-black/60 border border-slate-700 text-slate-300 text-[10px]">
                      Category: {item.safetyCategory}
                    </span>
                    {item.requiresAgeVerification && (
                      <span className="px-2 py-0.5 rounded bg-violet-950 text-violet-300 border border-violet-500/30 text-[10px]">
                        🔞 Age Verification Required
                      </span>
                    )}
                  </div>

                  {item.supportCard && (
                    <div className="p-2.5 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-200 text-[11px]">
                      🆘 Crisis Intervention Card Triggered ({item.supportCard.helpline})
                    </div>
                  )}

                  {isHiggsDaoFounder && (
                    <div className="pt-2 flex items-center gap-2 border-t border-cyan-500/10">
                      <span className="text-[10px] text-slate-400">Founder Override:</span>
                      <button
                        type="button"
                        onClick={() => overrideContentRating(item.contentId, 'general', 'general')}
                        className="px-2 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold hover:bg-emerald-900 cursor-pointer"
                      >
                        Mark as General
                      </button>
                      <button
                        type="button"
                        onClick={() => overrideContentRating(item.contentId, 'mature_18', item.safetyCategory)}
                        className="px-2 py-1 rounded bg-pink-950 text-pink-300 border border-pink-500/40 text-[10px] font-bold hover:bg-pink-900 cursor-pointer"
                      >
                        Mark as Mature 18+
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* View: Audit */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-white font-sans">Security & System Audit Feed</h3>
          <div className="space-y-3 font-mono text-xs">
            {auditLogs.map((log) => (
              <div key={log.id} className="holographic-panel p-4 rounded-2xl flex items-center justify-between gap-4 border-cyan-500/20">
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    log.type === 'INFO' ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/30' : 'bg-amber-950 text-amber-300 border border-amber-500/30'
                  }`}>
                    {log.type}
                  </span>
                  <span className="text-slate-200">{log.message}</span>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">{log.timestamp}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
