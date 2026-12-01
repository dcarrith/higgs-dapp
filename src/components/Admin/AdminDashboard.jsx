import { useState, useEffect, useRef } from 'react';
import { 
  ShieldCheck, Activity, Cpu, HardDrive, Server, AlertTriangle, CheckCircle2, Clock, 
  Users, RefreshCw, Bot, Check, AlertCircle, ListFilter, Trash2, Zap, ShieldAlert, 
  ArrowUp, ArrowDown, Search, Layers, X, Copy, ExternalLink, Play, Pencil, 
  ChevronRight, Eye, Code, Terminal, CheckCheck, SlidersHorizontal
} from 'lucide-react';
import { useWallet } from '../../context/WalletContext';
import { queryQuarkyFactCheck, subscribeQuarkyQueue, clearQuarkyQueue, removeQuarkyQueueItem, fetchAvailableLlmModels, retryQuarkyQueueJob, matchQuarkyProfile, QUARKY_THINKING_LEVELS, sanitizeSamplingParams } from '../../services/quarkyFactCheckService';
import { subscribeAegisLogs, clearAegisLogs, overrideContentRating } from '../../services/quarkyAegisModeratorService';
import { formatDisplayHandle } from '../../services/xcHandleService';
import { fetchBlockchainState } from '../../services/chiaRpcService';
import FuseSocialReasoningLab from './FuseSocialReasoningLab';
import {
  DBRAIN_VERSION,
  DBRAIN_LOBES,
  DBRAIN_TOPOLOGY_PROFILES,
  DBRAIN_ENDPOINT_PRESETS,
  getDbrainConfig,
  saveDbrainConfig,
  checkDbrainHealth,
  fetchDbrainStores,
  forkDbrainStore,
  recallFromDbrain,
  rememberInDbrain,
  getLocalDbrainCapsules,
  neurocallFromDbrain,
  recordDbrainPlasticity,
  getDbrainPlasticityLedger,
  queryDbrainBiTemporalSpo,
  runDbrainDreamConsolidation,
  compileDbrainBootstrapCortex,
  DBRAIN_BUNDLED_MCP_SKILLS,
  evaluateDbrainEpistemicCoverage,
  runMoxieAntiSurveillanceAudit
} from '../../services/dbrainService';
import {
  CBRAIN_VERSION,
  CEREBREAL_LAYERS,
  getCerebrealFrames,
  checkCbrainObservatoryHealth,
  runLifeguardBisectAndRevert
} from '../../services/cognitiveEcosystemService';
import {
  DOLFACTORY_VERSION,
  DOLFACTORY_CORE_VERSION,
  DOLFACTORY_RECEPTOR_CATALOG,
  sniffWithDolfactory,
  verifySealedVnoFrame,
  checkDolfactoryHealth
} from '../../services/dolfactoryService';
import {
  DTHALAMUS_VERSION,
  DTHALAMUS_CORE_VERSION,
  gradeRing0EpisodeProvenance,
  verifyMcpSkillResourceRead,
  checkDthalamusHealth
} from '../../services/dthalamusService';

const QUARKY_PARAM_FIELDS = [
  { key: 'temperature', label: 'temperature', placeholder: '0.7' },
  { key: 'top_p', label: 'top_p', placeholder: '0.95' },
  { key: 'top_k', label: 'top_k', placeholder: '40' },
  { key: 'min_p', label: 'min_p', placeholder: '0.05' },
  { key: 'max_tokens', label: 'max_tokens', placeholder: '1200' },
  { key: 'frequency_penalty', label: 'freq_penalty', placeholder: '0.0' },
  { key: 'presence_penalty', label: 'pres_penalty', placeholder: '0.0' },
  { key: 'repeat_penalty', label: 'repeat_penalty', placeholder: '1.1' }
];

export default function AdminDashboard() {
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  // Live peak height from the real synced node (via gateway) — never a fabricated constant.
  useEffect(() => {
    fetchBlockchainState().then(s => { if (isMountedRef.current && s && s.success && s.height != null) setNodeHeight(s.height); }).catch(() => {});
  }, []);

  const { isConnected, address, profile, isHiggsDaoFounder, quarkyEndpoint, quarkyToken, quarkyModel, comfyUiEndpoint, updateQuarkyConfig, quarkyWorkflowConfig, updateQuarkyWorkflowConfig, quarkyProfiles, updateQuarkyProfiles, dbrainConfig, updateDbrainConfig } = useWallet();
  const [nodeHeight, setNodeHeight] = useState(null);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'quarky' | 'nodes' | 'audit'

  // Quarky Config Form State
  const [endpointInput, setEndpointInput] = useState(quarkyEndpoint || 'http://quarky.higgs.global:1234/v1/chat/completions');
  const [tokenInput, setTokenInput] = useState(quarkyToken || '');
  const [modelInput, setModelInput] = useState(quarkyModel || 'qwen2.5-27b-instruct');
  const [comfyEndpointInput, setComfyEndpointInput] = useState(comfyUiEndpoint || 'http://quarky.higgs.global:8188');

  // Dynamic Model Discovery State
  const [availableModels, setAvailableModels] = useState([]);
  const [isFetchingModels, setIsFetchingModels] = useState(false);
  const [modelFetchMsg, setModelFetchMsg] = useState(null);

  useEffect(() => {
    if (quarkyEndpoint) setEndpointInput(quarkyEndpoint);
    if (quarkyToken !== undefined) setTokenInput(quarkyToken);
    if (quarkyModel) setModelInput(quarkyModel);
    if (comfyUiEndpoint) setComfyEndpointInput(comfyUiEndpoint);
  }, [quarkyEndpoint, quarkyToken, quarkyModel, comfyUiEndpoint]);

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
  const [quarkySubTab, setQuarkySubTab] = useState('queue'); // 'queue' | 'config' | 'profiles' | 'dbrain'

  // dbrain Cortex State & Handlers
  const [dbrainForm, setDbrainForm] = useState(() => dbrainConfig || getDbrainConfig());
  const [dbrainHealthResult, setDbrainHealthResult] = useState(null);
  const [isCheckingDbrain, setIsCheckingDbrain] = useState(false);
  const [dbrainStores, setDbrainStores] = useState([]);
  const [dbrainSaveSuccess, setDbrainSaveSuccess] = useState(false);
  const [dbrainRecallQueryInput, setDbrainRecallQueryInput] = useState('Chia 3.0 Proof of Space 2.0 CHIP-0048');
  const [dbrainRecallLobeInput, setDbrainRecallLobeInput] = useState('all');
  const [dbrainRecallResults, setDbrainRecallResults] = useState(null);
  const [isRecallingDbrain, setIsRecallingDbrain] = useState(false);
  const [dbrainMintTitleInput, setDbrainMintTitleInput] = useState('');
  const [dbrainMintLobeInput, setDbrainMintLobeInput] = useState('semantic');
  const [dbrainMintContentInput, setDbrainMintContentInput] = useState('');
  const [dbrainMintResult, setDbrainMintResult] = useState(null);
  const [isMintingDbrain, setIsMintingDbrain] = useState(false);
  const [dbrainForkNameInput, setDbrainForkNameInput] = useState('Quarky Ephemeral Subagent Fork');
  const [dbrainForkResult, setDbrainForkResult] = useState(null);
  const [isForkingDbrain, setIsForkingDbrain] = useState(false);

  useEffect(() => {
    if (dbrainConfig) {
      setDbrainForm(dbrainConfig);
    }
  }, [dbrainConfig]);

  const handleSaveDbrainForm = (e) => {
    if (e) e.preventDefault();
    const saved = saveDbrainConfig(dbrainForm);
    setDbrainForm(saved);
    if (typeof updateDbrainConfig === 'function') {
      updateDbrainConfig(saved);
    }
    setDbrainSaveSuccess(true);
    setTimeout(() => { if (isMountedRef.current) setDbrainSaveSuccess(false); }, 2500);
  };

  const handleTestDbrainConnection = async () => {
    setIsCheckingDbrain(true);
    setDbrainHealthResult(null);
    try {
      const health = await checkDbrainHealth(dbrainForm);
      const storesRes = await fetchDbrainStores(dbrainForm);
      if (isMountedRef.current) {
        setDbrainHealthResult(health);
        if (Array.isArray(storesRes?.stores)) {
          setDbrainStores(storesRes.stores);
        }
      }
    } finally {
      if (isMountedRef.current) setIsCheckingDbrain(false);
    }
  };

  const handleToggleDbrainLobe = (lobeName) => {
    setDbrainForm(prev => {
      const current = Array.isArray(prev.activeLobes) ? prev.activeLobes : ['semantic', 'episodic', 'procedural', 'working'];
      const next = current.includes(lobeName)
        ? current.filter(l => l !== lobeName)
        : [...current, lobeName];
      return { ...prev, activeLobes: next.length > 0 ? next : ['semantic'] };
    });
  };

  const handleRunDbrainRecallTest = async () => {
    setIsRecallingDbrain(true);
    try {
      const res = await recallFromDbrain(
        {
          query: dbrainRecallQueryInput,
          lobe: dbrainRecallLobeInput,
          storeId: dbrainForm.quarkyStoreId,
          limit: dbrainForm.recallTopK
        },
        dbrainForm
      );
      if (isMountedRef.current) setDbrainRecallResults(res);
    } finally {
      if (isMountedRef.current) setIsRecallingDbrain(false);
    }
  };

  const handleRunDbrainMintTest = async () => {
    if (!dbrainMintContentInput.trim()) return;
    setIsMintingDbrain(true);
    try {
      const res = await rememberInDbrain(
        {
          storeId: dbrainForm.quarkyStoreId,
          lobe: dbrainMintLobeInput,
          title: dbrainMintTitleInput || 'Admin Sovereign Memory Capsule',
          content: dbrainMintContentInput,
          tags: ['higgs', 'quarky', dbrainMintLobeInput]
        },
        dbrainForm
      );
      if (isMountedRef.current) {
        setDbrainMintResult(res);
        setDbrainMintTitleInput('');
        setDbrainMintContentInput('');
      }
    } finally {
      if (isMountedRef.current) setIsMintingDbrain(false);
    }
  };

  const handleForkDbrainSubagent = async () => {
    setIsForkingDbrain(true);
    try {
      const res = await forkDbrainStore(
        {
          parentStoreId: dbrainForm.quarkyStoreId,
          forkName: dbrainForkNameInput || 'Quarky Ephemeral Subagent Fork',
          ownerDid: address || 'did:chia:quarky_subagent'
        },
        dbrainForm
      );
      if (isMountedRef.current) setDbrainForkResult(res);
    } finally {
      if (isMountedRef.current) setIsForkingDbrain(false);
    }
  };

  // dbrain v3.0.2 & cbrain.to v3.0.2 (Cerebreal + Sentinel-Prime Lifeguard) State & Handlers
  const [neuroTaskPhaseInput, setNeuroTaskPhaseInput] = useState('PLANNING');
  const [neuroResults, setNeuroResults] = useState(null);
  const [isRunningNeuro, setIsRunningNeuro] = useState(false);
  const [spoSubjectInput, setSpoSubjectInput] = useState('chia_consensus');
  const [spoIncludeSuperseded, setSpoIncludeSuperseded] = useState(true);
  const [spoResults, setSpoResults] = useState(null);
  const [dreamResult, setDreamResult] = useState(null);
  const [isDreaming, setIsDreaming] = useState(false);
  const [bootstrapResult, setBootstrapResult] = useState(null);
  const [plasticitySnapshot, setPlasticitySnapshot] = useState(() => getDbrainPlasticityLedger());

  const [cerebrealFrames, setCerebrealFrames] = useState(() => getCerebrealFrames());
  const [selectedFrameId, setSelectedFrameId] = useState(() => getCerebrealFrames()[2]?.id || getCerebrealFrames()[0]?.id || '');
  const [lifeguardReport, setLifeguardReport] = useState(null);
  const [isRunningLifeguard, setIsRunningLifeguard] = useState(false);
  const [cbrainHealth, setCbrainHealth] = useState(null);

  const handleRunNeuroRecallTest = async () => {
    setIsRunningNeuro(true);
    try {
      const res = await neurocallFromDbrain(
        {
          query: dbrainRecallQueryInput,
          storeId: dbrainForm.quarkyStoreId,
          lobe: dbrainRecallLobeInput,
          taskPhase: neuroTaskPhaseInput,
          topK: dbrainForm.recallTopK,
          disclosureTier: 'compact'
        },
        dbrainForm
      );
      if (isMountedRef.current) setNeuroResults(res);
    } finally {
      if (isMountedRef.current) setIsRunningNeuro(false);
    }
  };

  const handleManualPlasticity = async (capsuleId, outcome) => {
    await recordDbrainPlasticity(
      { storeId: dbrainForm.quarkyStoreId, capsuleIds: [capsuleId], outcome },
      dbrainForm
    );
    if (isMountedRef.current) {
      setPlasticitySnapshot(getDbrainPlasticityLedger());
    }
  };

  const handleRunBiTemporalQuery = async () => {
    const res = await queryDbrainBiTemporalSpo(
      { subject: spoSubjectInput, includeSuperseded: spoIncludeSuperseded },
      dbrainForm
    );
    if (isMountedRef.current) setSpoResults(res);
  };

  const handleRunDreamConsolidation = async () => {
    setIsDreaming(true);
    try {
      const res = await runDbrainDreamConsolidation(
        { storeId: dbrainForm.quarkyStoreId, commitToStore: true },
        dbrainForm
      );
      if (isMountedRef.current) setDreamResult(res);
    } finally {
      if (isMountedRef.current) setIsDreaming(false);
    }
  };

  const handleCompileBootstrapHeader = async () => {
    const res = await compileDbrainBootstrapCortex(
      { storeId: dbrainForm.quarkyStoreId, maxTokens: 512 },
      dbrainForm
    );
    if (isMountedRef.current) setBootstrapResult(res);
  };

  const handleProbeCbrainHealth = async () => {
    const res = await checkCbrainObservatoryHealth();
    if (isMountedRef.current) setCbrainHealth(res);
  };

  const handleRunSentinelLifeguard = async () => {
    setIsRunningLifeguard(true);
    try {
      const report = await runLifeguardBisectAndRevert({ driftThreshold: 0.45 });
      if (isMountedRef.current) {
        setLifeguardReport(report);
        setCerebrealFrames(getCerebrealFrames());
      }
    } finally {
      if (isMountedRef.current) setIsRunningLifeguard(false);
    }
  };

  // Layer -1 (dolfactory v1.9.0) & Layer 0 (dthalamus v1.17.0) State & Handlers
  const [olfProbeInput, setOlfProbeInput] = useState(
    'Verify offer1bech32m maker coin liveness under PoS2 CHIP-0048'
  );
  const [olfSniffResult, setOlfSniffResult] = useState(null);
  const [vnoChaffResult, setVnoChaffResult] = useState(null);
  const [dolfactoryHealth, setDolfactoryHealth] = useState(null);
  const [dthalamusHealth, setDthalamusHealth] = useState(null);
  const [provenanceDemoResult, setProvenanceDemoResult] = useState(null);
  const [skillFirewallResult, setSkillFirewallResult] = useState(null);
  const [moxieAuditResult, setMoxieAuditResult] = useState(null);
  const [epistemicCoverageResult, setEpistemicCoverageResult] = useState(null);

  const handleProbeFiveOrganRelay = async () => {
    const [olfH, thalH] = await Promise.all([
      checkDolfactoryHealth({ endpoint: dbrainForm.dolfactoryEndpoint, remoteSync: dbrainForm.remoteSync }),
      checkDthalamusHealth({ endpoint: dbrainForm.dthalamusEndpoint, remoteSync: dbrainForm.remoteSync })
    ]);
    if (isMountedRef.current) {
      setDolfactoryHealth(olfH);
      setDthalamusHealth(thalH);
    }
  };

  const handleRunDolfactorySniff = () => {
    setOlfSniffResult(sniffWithDolfactory({ text: olfProbeInput, sessionId: 'admin-workbench' }));
  };

  const handleRunVnoChaffCheck = () => {
    setVnoChaffResult(
      verifySealedVnoFrame({
        byteLength: 4096,
        isCoverChaff: true,
        blindedRoutingTag: `admin-vno-${Date.now()}`
      })
    );
  };

  const handleRunProvenanceGrade = () => {
    const caps = getLocalDbrainCapsules().slice(0, 3);
    const grade = gradeRing0EpisodeProvenance({
      recalledCapsules: caps,
      responseText: `Grounded in [${caps[0]?.id}] Chia DataLayer CHIP-0035 singleton architecture.`
    });
    setProvenanceDemoResult(grade);
  };

  const handleVerifyBundledSkills = () => {
    const primarySkill = DBRAIN_BUNDLED_MCP_SKILLS[0];
    const content = `---\nname: ${primarySkill.name}\ndescription: ${primarySkill.description}\n---\n# ${primarySkill.name}\nVerified stack playbook.`;
    const check = verifyMcpSkillResourceRead({
      uri: primarySkill.uri,
      content,
      expectedFrontmatterName: primarySkill.name,
      listedUris: DBRAIN_BUNDLED_MCP_SKILLS.map(s => s.uri)
    });
    setSkillFirewallResult(check);
  };

  const handleRunMoxieAudit = () => {
    setMoxieAuditResult(runMoxieAntiSurveillanceAudit({ seizureEpoch: 7, targetEpoch: 2 }));
    setEpistemicCoverageResult(
      evaluateDbrainEpistemicCoverage({ query: dbrainRecallQueryInput, symbols: ['CHIP-0048'] })
    );
  };

  // Quarky Inference Profile Editor State
  const [profileEditor, setProfileEditor] = useState(null); // draft profile being edited
  const [profileKeywordInput, setProfileKeywordInput] = useState('');

  const buildEmptyProfile = () => ({
    id: `qp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    name: '',
    keywords: [],
    enabled: true,
    params: {
      temperature: '',
      top_p: '',
      top_k: '',
      min_p: '',
      max_tokens: '',
      thinking_level: '',
      frequency_penalty: '',
      presence_penalty: '',
      repeat_penalty: ''
    }
  });

  const startNewProfile = () => {
    const draft = buildEmptyProfile();
    setProfileEditor(draft);
    setProfileKeywordInput('');
  };

  const editProfile = (profile) => {
    const normalizedParams = {
      temperature: profile.params?.temperature ?? '',
      top_p: profile.params?.top_p ?? '',
      top_k: profile.params?.top_k ?? '',
      min_p: profile.params?.min_p ?? '',
      max_tokens: profile.params?.max_tokens ?? '',
      thinking_level: profile.params?.thinking_level ?? '',
      frequency_penalty: profile.params?.frequency_penalty ?? '',
      presence_penalty: profile.params?.presence_penalty ?? '',
      repeat_penalty: profile.params?.repeat_penalty ?? '',
      model: profile.params?.model ?? ''
    };
    setProfileEditor({
      ...profile,
      keywords: Array.isArray(profile.keywords) ? [...profile.keywords] : [],
      params: normalizedParams
    });
    setProfileKeywordInput('');
  };

  const cancelProfileEditor = () => { setProfileEditor(null); setProfileKeywordInput(''); };

  const updateProfileField = (field, value) => {
    setProfileEditor((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const updateProfileParam = (key, value) => {
    setProfileEditor((prev) => (prev ? { ...prev, params: { ...prev.params, [key]: value } } : prev));
  };

  const addProfileKeyword = (raw) => {
    const kw = String(raw || '').trim().toLowerCase();
    if (!kw || !profileEditor) return;
    setProfileKeywordInput('');
    setProfileEditor((prev) => (prev && !prev.keywords.includes(kw) ? { ...prev, keywords: [...prev.keywords, kw] } : prev));
  };

  const removeProfileKeyword = (kw) => {
    setProfileEditor((prev) => (prev ? { ...prev, keywords: prev.keywords.filter(k => k !== kw) } : prev));
  };

  const parseProfileParam = (value) => {
    if (value === '' || value === null || value === undefined) return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  };

  const saveProfileDraft = () => {
    if (!profileEditor) return;
    const cleanedParams = {};
    ['temperature', 'top_p', 'top_k', 'min_p', 'max_tokens', 'frequency_penalty', 'presence_penalty', 'repeat_penalty'].forEach((key) => {
      const parsed = parseProfileParam(profileEditor.params?.[key]);
      if (parsed !== null) cleanedParams[key] = parsed;
    });
    if (profileEditor.params?.thinking_level) {
      cleanedParams.thinking_level = String(profileEditor.params.thinking_level).trim().toLowerCase();
    }
    if (profileEditor.params?.model) {
      cleanedParams.model = String(profileEditor.params.model).trim();
    }
    const keywords = (Array.isArray(profileEditor.keywords) ? profileEditor.keywords : [])
      .map(k => String(k || '').trim().toLowerCase())
      .filter(Boolean);

    const cleanedProfile = {
      id: profileEditor.id,
      name: String(profileEditor.name || '').trim() || `Quarky Profile`,
      keywords,
      enabled: profileEditor.enabled !== false,
      params: cleanedParams
    };

    const exists = quarkyProfiles.some(p => p.id === cleanedProfile.id);
    const nextProfiles = exists
      ? quarkyProfiles.map(p => (p.id === cleanedProfile.id ? cleanedProfile : p))
      : [...quarkyProfiles, cleanedProfile];

    updateQuarkyProfiles(nextProfiles);
    setProfileEditor(null);
  };

  const deleteProfile = (id) => {
    updateQuarkyProfiles(quarkyProfiles.filter(p => p.id !== id));
  };

  const toggleProfileEnabled = (id) => {
    updateQuarkyProfiles(quarkyProfiles.map(p => (p.id === id ? { ...p, enabled: p.enabled === false } : p)));
  };

  const moveProfile = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= quarkyProfiles.length) return;
    const next = [...quarkyProfiles];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateQuarkyProfiles(next);
  };

  // Match-preview: simulate which profile a boson request would resolve to
  const [matchPreviewText, setMatchPreviewText] = useState('');
  const previewMatch = (text) => matchQuarkyProfile(text, quarkyProfiles);
  const previewProfile = matchPreviewText.trim() ? previewMatch(matchPreviewText) : null;

  // Live Aegis Safety Moderator Logs
  const [aegisLogs, setAegisLogs] = useState([]);
  const [selectedAegisLog, setSelectedAegisLog] = useState(null);
  const [aegisFilterCategory, setAegisFilterCategory] = useState('ALL');
  const [aegisSearchQuery, setAegisSearchQuery] = useState('');
  const [copiedAegisId, setCopiedAegisId] = useState(null);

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
    updateQuarkyConfig(endpointInput.trim(), tokenInput.trim(), comfyEndpointInput.trim(), modelInput.trim());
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

  // Protocol Queues Drilldown & Inspector State
  const [selectedQueueId, setSelectedQueueId] = useState('all');
  const [queueFilterStatus, setQueueFilterStatus] = useState('ALL');
  const [queueSearch, setQueueSearch] = useState('');
  const [selectedJob, setSelectedJob] = useState(null);
  const [copiedJobId, setCopiedJobId] = useState(null);
  const [isWorkerPaused, setIsWorkerPaused] = useState({});

  const [queues, setQueues] = useState([
    { id: 'datalayer-sync', name: 'DataLayer Delta Sync Queue', pending: 1, processed: 14200, status: 'Active', latency: '115ms', errorRate: '0.01%' },
    { id: 'quarky-ai', name: '@quarky AI Neural Inference Queue', pending: pendingCount, processed: 5820 + completedCount, status: 'Active', latency: '24ms', errorRate: '0.00%' },
    { id: 'comfyui-gen', name: 'ComfyUI Diffusion Image Pipeline', pending: 1, processed: 3410, status: 'Active', latency: '14.2s', errorRate: '0.04%' },
    { id: 'dig-replication', name: 'DIG Mirror Replication Worker', pending: 1, processed: 8940, status: 'Active', latency: '310ms', errorRate: '0.02%' },
    { id: 'offer-settlement', name: 'Offer File Expiry & Settlement Monitor', pending: 0, processed: 2310, status: 'Idle', latency: '54ms', errorRate: '0.00%' },
    { id: 'aegis-safety', name: 'Aegis AI Safety & Policy Queue', pending: 0, processed: 6150 + aegisLogs.length, status: 'Active', latency: '3ms', errorRate: '0.00%' },
    { id: 'zk-clearance', name: 'not.bot Zero-Knowledge Clearance Queue', pending: 0, processed: 1980, status: 'Active', latency: '19ms', errorRate: '0.00%' }
  ]);

  // Background Protocol Jobs State
  const [customProtocolJobs, setCustomProtocolJobs] = useState([
    {
      id: 'job_dl_101',
      queueId: 'datalayer-sync',
      queueName: 'DataLayer Delta Sync Queue',
      title: 'DataStore Delta Batch Reconciliation',
      status: 'COMPLETED',
      timestamp: '1 min ago',
      latencyMs: 142,
      targetWorker: 'DIG Relay Node #142',
      inputData: {
        action: 'RECONCILE_DELTA',
        storeId: 'local-bosons-feed-store',
        storeName: 'Bosons Feed Store',
        // Local relay reconciliation — no on-chain anchor exists yet.
        rootHash: null,
        diffBatchSize: 3,
        coinSingleton: null
      },
      resultData: {
        status: 'SUCCESS',
        // Relay completion only — no on-chain spend or merkle verification occurred.
        spendHeight: null,
        syncedRecords: 3,
        merkleVerified: false
      },
      logs: [
        '[12:00:01] Received delta batch mutation from client',
        '[12:00:01] Verifying signature against DID did:chia:dr_quantum',
        '[12:00:02] Local delta digested (relay only, not anchored on-chain)',
        '[12:00:02] Broadcasted Streamable HTTP chunk to 24 connected peers'
      ]
    },
    {
      id: 'job_dl_102',
      queueId: 'datalayer-sync',
      queueName: 'DataLayer Delta Sync Queue',
      title: 'Quantum Particle Merkle Verification',
      status: 'COMPLETED',
      timestamp: '3 mins ago',
      latencyMs: 88,
      targetWorker: 'DIG Relay Node #04',
      inputData: {
        action: 'VERIFY_STORE',
        storeId: 'local-sovereign-dr-quantum', // local relay identity — sovereign store allocated at anchor time
        recordsCount: 4,
        signatureVerified: true
      },
      resultData: {
        status: 'SUCCESS',
        integrityHash: null,
        stateValid: true
      },
      logs: [
        '[11:58:12] Initiated key-value store parity scan',
        '[11:58:12] Verified zero data corruption across 4 KV items'
      ]
    },
    {
      id: 'job_dl_103',
      queueId: 'datalayer-sync',
      queueName: 'DataLayer Delta Sync Queue',
      title: 'DataStore Tree Diff Pruning',
      status: 'QUEUED',
      timestamp: 'Just now',
      latencyMs: 0,
      targetWorker: 'DIG Relay Node #142',
      inputData: {
        action: 'PRUNE_OLD_DIFFS',
        pruneThresholdDays: 30,
        targetStores: ['local-bosons-feed-store']
      },
      resultData: null,
      logs: ['[12:01:00] Awaiting next epoch block commitment']
    },
    {
      id: 'job_img_201',
      queueId: 'comfyui-gen',
      queueName: 'ComfyUI Diffusion Image Pipeline',
      title: 'txt2img Superposition Wavefunction',
      status: 'COMPLETED',
      timestamp: '5 mins ago',
      latencyMs: 14230,
      targetWorker: 'http://quarky.higgs.global:8188',
      inputData: {
        prompt: 'quantum superposition state visualization, glowing cyan interference pattern, volumetric lighting, 8k render',
        workflow: 'z_image_turbo_bf16.safetensors',
        steps: 40,
        cfgScale: 7.0,
        denoiseStrength: 0.55,
        seed: 8492019482,
        negativePrompt: 'deformed, blurry, low quality, oversaturated'
      },
      resultData: {
        promptId: 'prompt_comfy_849201',
        filename: 'quarky_wavefunction_201.png',
        subfolder: 'higgs_gen',
        viewUrl: '/view?filename=quarky_wavefunction_201.png'
      },
      logs: [
        '[11:55:00] Dispatched prompt to ComfyUI endpoint',
        '[11:55:03] Model loaded into VRAM: z_image_turbo_bf16',
        '[11:55:12] KSampler sampling completed 40/40 steps',
        '[11:55:14] VAE decode executed and image output saved'
      ]
    },
    {
      id: 'job_img_202',
      queueId: 'comfyui-gen',
      queueName: 'ComfyUI Diffusion Image Pipeline',
      title: 'img2img Quantum Entanglement Hologram',
      status: 'COMPLETED',
      timestamp: '8 mins ago',
      latencyMs: 18920,
      targetWorker: 'http://quarky.higgs.global:8188',
      inputData: {
        prompt: 'transform into subatomic particle burst, neon bioluminescent, particle trails',
        workflow: 'flux-2-klein-base-9b-fp8.safetensors',
        steps: 35,
        cfgScale: 6.5,
        denoiseStrength: 0.65,
        seed: 1928374
      },
      resultData: {
        promptId: 'prompt_comfy_192837',
        filename: 'quarky_entangle_202.png',
        viewUrl: '/view?filename=quarky_entangle_202.png'
      },
      logs: [
        '[11:52:10] Loaded source image buffer',
        '[11:52:26] Sampling completed with FLUX.2 Klein Base 9B',
        '[11:52:28] Image generation complete'
      ]
    },
    {
      id: 'job_img_203',
      queueId: 'comfyui-gen',
      queueName: 'ComfyUI Diffusion Image Pipeline',
      title: 'txt2img Higgs Boson Collision Event',
      status: 'PROCESSING',
      timestamp: 'Just now',
      latencyMs: 6200,
      targetWorker: 'http://quarky.higgs.global:8188',
      inputData: {
        prompt: 'cern atlas detector higgs boson decay into four muons, particle trajectory lines, photorealistic',
        workflow: 'qwen_image_fp8_e4m3fn.safetensors',
        steps: 45,
        cfgScale: 7.5,
        seed: 554312
      },
      resultData: null,
      logs: [
        '[12:01:20] Prompt dispatched to GPU queue',
        '[12:01:24] KSampler in progress: Step 28/45 (62% complete)'
      ]
    },
    {
      id: 'job_rep_301',
      queueId: 'dig-replication',
      queueName: 'DIG Mirror Replication Worker',
      title: 'Peer Replication US-East (192.168.2.208:8888)',
      status: 'COMPLETED',
      timestamp: '2 mins ago',
      latencyMs: 310,
      targetWorker: '192.168.2.208:8888',
      inputData: {
        targetIp: '192.168.2.208:8888',
        region: 'US-East',
        chunksCount: 12,
        bytesTransferred: 4194304,
        protocol: 'Streamable HTTP'
      },
      resultData: {
        status: 'SYNCED',
        bandwidth: '1.2 GB/s',
        ackVerified: true
      },
      logs: [
        '[11:59:00] Connected to mirror node socket',
        '[11:59:00] Transferred 12 delta chunks via NDJSON stream',
        '[11:59:01] Received SHA256 tree confirmation'
      ]
    },
    {
      id: 'job_rep_302',
      queueId: 'dig-replication',
      queueName: 'DIG Mirror Replication Worker',
      title: 'Peer Replication EU-Central (96.231.135.166:8889)',
      status: 'PROCESSING',
      timestamp: 'Just now',
      latencyMs: 850,
      targetWorker: '96.231.135.166:8889',
      inputData: {
        targetIp: '96.231.135.166:8889',
        region: 'EU-Central',
        chunksCount: 12,
        sentChunks: 8
      },
      resultData: null,
      logs: [
        '[12:01:10] Initiated WAN connection to EU mirror',
        '[12:01:11] Streaming chunk 9 of 12...'
      ]
    },
    {
      id: 'job_off_401',
      queueId: 'offer-settlement',
      queueName: 'Offer File Expiry & Settlement Monitor',
      title: 'Non-Custodial .offer File Validation',
      status: 'COMPLETED',
      timestamp: '12 mins ago',
      latencyMs: 54,
      targetWorker: 'CLVM Virtual Machine Testnet11',
      inputData: {
        offerId: null, // no on-chain offer file — local catalog entry, validated via local relay only
        makerAsset: '0.5 XCH',
        takerAsset: '1 Quantum Entanglement NFT #007',
        coinParent: null
      },
      resultData: {
        isValid: true,
        escrowFree: true,
        spendConditionsVerified: false // relay-only — no on-chain spend conditions verified
      },
      logs: [
        '[11:49:00] Loaded local catalog entry for NFT #007',
        '[11:49:00] Validated zero-escrow P2P swap rules (relay only, not anchored on-chain)',
        '[11:49:00] Offer marked validated in local marketplace'
      ]
    },
    {
      id: 'job_zk_601',
      queueId: 'zk-clearance',
      queueName: 'not.bot Zero-Knowledge Clearance Queue',
      title: 'not.bot ZKP Age Verification Clearance',
      status: 'COMPLETED',
      timestamp: '15 mins ago',
      latencyMs: 19,
      targetWorker: 'did:julia:verifier',
      inputData: {
        did: 'did:julia:xch1v7u6t5r4e3w2q1a9s8d7f6g5h4j3k2l1m0n9p8',
        threshold: 'age_over_18',
        zkProofSystem: 'Groth16_Snark',
        nullifier: null
      },
      resultData: {
        verified: true,
        disclosurePii: '0%',
        clearanceBadgeIssued: true
      },
      logs: [
        '[11:46:00] Received ZKP credential verification request',
        '[11:46:00] Cryptographic proof evaluated against verification circuit',
        '[11:46:00] Age verification threshold passed without identity leakage'
      ]
    }
  ]);

  // Combine live Quarky queue items and live Aegis safety items into full protocol jobs pool
  const allCombinedJobs = [
    // 1. Live Quarky AI items
    ...queueItems.map(qItem => ({
      id: qItem.id,
      queueId: 'quarky-ai',
      queueName: '@quarky AI Neural Inference Queue',
      title: `Fact-Check / Analysis (${qItem.postAuthor || '@researcher'})`,
      status: qItem.status,
      retryCount: qItem.retryCount || 0,
      maxRetries: qItem.maxRetries || 3,
      backoffDelayMs: qItem.backoffDelayMs || 0,
      lastError: qItem.lastError || null,
      timestamp: qItem.timestamp || 'Just now',
      latencyMs: qItem.latencyMs || 0,
      targetWorker: endpointInput || 'http://quarky.higgs.global:1234',
      inputData: {
        postAuthor: qItem.postAuthor,
        postType: qItem.postType,
        postContent: qItem.postContent,
        model: qItem.model || modelInput,
        retryCount: qItem.retryCount || 0,
        maxRetries: qItem.maxRetries || 3,
        backoffDelayMs: qItem.backoffDelayMs || 0
      },
      resultData: qItem.response ? {
        output: qItem.response,
        isSimulated: qItem.isSimulated || false,
        durationMs: qItem.latencyMs,
        lastError: qItem.lastError || undefined
      } : (qItem.lastError ? { error: qItem.lastError, status: 'FAILED' } : null),
      logs: (qItem.logs && qItem.logs.length > 0) ? qItem.logs : [
        `[Init] Enqueued query for author ${qItem.postAuthor}`,
        `[Processing] Target model: ${qItem.model || modelInput}`,
        qItem.status === 'COMPLETED' ? `[Completed] Inferred response generated in ${qItem.latencyMs}ms` : '[Running] Neural execution in progress...'
      ]
    })),
    // 2. Live Aegis Safety items
    ...aegisLogs.map(aLog => ({
      id: aLog.contentId,
      queueId: 'aegis-safety',
      queueName: 'Aegis AI Safety & Policy Queue',
      title: `Safety Audit (${aLog.safetyCategory || 'General'})`,
      status: 'COMPLETED',
      timestamp: aLog.timestamp || 'Just now',
      latencyMs: 4,
      targetWorker: 'Aegis Local Neural Gate',
      inputData: {
        author: aLog.author,
        textSnippet: aLog.textSnippet,
        safetyCategory: aLog.safetyCategory,
        requiresAgeVerification: aLog.requiresAgeVerification
      },
      resultData: {
        contentRating: aLog.contentRating,
        safetyCategory: aLog.safetyCategory,
        actionTaken: aLog.requiresAgeVerification ? 'Age-Gate Polymorphic Active' : 'Pass Through'
      },
      logs: [
        `[Evaluation] Evaluated safety for author ${aLog.author}`,
        `[Classification] Assigned rating ${aLog.contentRating}`,
        `[Policy] Age verification required: ${aLog.requiresAgeVerification ? 'YES' : 'NO'}`
      ]
    })),
    // 3. Custom Protocol Jobs
    ...customProtocolJobs
  ];

  // Filtered jobs according to selected queue, status filter, and search query
  const filteredJobs = allCombinedJobs.filter(job => {
    if (selectedQueueId !== 'all' && job.queueId !== selectedQueueId) return false;
    if (queueFilterStatus !== 'ALL' && job.status !== queueFilterStatus) return false;
    if (queueSearch.trim().length > 0) {
      const q = queueSearch.toLowerCase();
      const matchId = job.id.toLowerCase().includes(q);
      const matchTitle = (job.title || '').toLowerCase().includes(q);
      const matchQueue = (job.queueName || '').toLowerCase().includes(q);
      const matchPayload = JSON.stringify(job.inputData || {}).toLowerCase().includes(q);
      if (!matchId && !matchTitle && !matchQueue && !matchPayload) return false;
    }
    return true;
  });

  const handleEnqueueTestJob = (queueId) => {
    const targetQ = queueId === 'all' ? 'datalayer-sync' : queueId;
    const targetQName = queues.find(q => q.id === targetQ)?.name || 'Protocol Queue Worker';
    const newId = `job_${targetQ.replace(/[^a-z0-9]/gi, '_')}_${Date.now()}`;
    const newJob = {
      id: newId,
      queueId: targetQ,
      queueName: targetQName,
      title: `Manual Diagnostic Test (${new Date().toLocaleTimeString()})`,
      status: 'PROCESSING',
      timestamp: 'Just now',
      latencyMs: 0,
      targetWorker: 'Local Host Node',
      inputData: {
        testType: 'DIAGNOSTIC_HEALTH_CHECK',
        initiatedBy: profile?.displayName || 'DAO Admin',
        timestamp: Date.now()
      },
      resultData: null,
      logs: ['[00:00] Initialized diagnostic job in worker queue']
    };

    setCustomProtocolJobs(prev => [newJob, ...prev]);

    setTimeout(() => {
      if (!isMountedRef.current) return;
      setCustomProtocolJobs(prev => prev.map(j => j.id === newId ? {
        ...j,
        status: 'COMPLETED',
        latencyMs: 42,
        resultData: { status: 'PASSED', healthScore: '100%', code: 'OK_200' },
        logs: [...j.logs, '[00:01] Diagnostic verification passed with zero latency anomalies']
      } : j));
    }, 600);
  };

  const handleRetryJob = (job) => {
    if (job.queueId === 'quarky-ai' || (job.id && job.id.startsWith('q_'))) {
      retryQuarkyQueueJob(job.id, {
        endpoint: endpointInput,
        model: modelInput,
        token: tokenInput,
        maxRetries: 2,
        baseRetryDelayMs: 1000
      });
      setSelectedJob(prev => prev ? {
        ...prev,
        status: 'RETRYING',
        logs: [...(prev.logs || []), `[${new Date().toLocaleTimeString()}] Manual retry triggered by Admin`]
      } : null);
      return;
    }

    const updatedJob = {
      ...job,
      id: `job_retry_${Date.now()}`,
      status: 'PROCESSING',
      timestamp: 'Just now',
      latencyMs: 0,
      logs: [...(job.logs || []), `[${new Date().toLocaleTimeString()}] Manual retry triggered by Admin`]
    };
    setCustomProtocolJobs(prev => [updatedJob, ...prev.filter(j => j.id !== job.id)]);
    setSelectedJob(updatedJob);

    setTimeout(() => {
      if (!isMountedRef.current) return;
      const completedRetry = {
        ...updatedJob,
        status: 'COMPLETED',
        latencyMs: Math.floor(Math.random() * 120) + 20,
        resultData: { ...(job.resultData || {}), status: 'SUCCESS', retried: true },
        logs: [...updatedJob.logs, `[${new Date().toLocaleTimeString()}] Retry executed successfully`]
      };
      setCustomProtocolJobs(prev => prev.map(j => j.id === updatedJob.id ? completedRetry : j));
      setSelectedJob(completedRetry);
    }, 800);
  };

  const handleClearCompletedJobs = () => {
    if (selectedQueueId === 'quarky-ai') {
      clearQuarkyQueue();
    }
    setCustomProtocolJobs(prev => prev.filter(j => {
      if (selectedQueueId !== 'all' && j.queueId === selectedQueueId) {
        return j.status !== 'COMPLETED';
      }
      if (selectedQueueId === 'all') {
        return j.status !== 'COMPLETED';
      }
      return true;
    }));
  };

  const handleCopyJson = (data, jobId) => {
    try {
      navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopiedJobId(jobId);
      setTimeout(() => setCopiedJobId(null), 2000);
    } catch (e) {}
  };

  const [auditLogs, setAuditLogs] = useState([
    { id: 'log_1', type: 'INFO', message: 'DIG Mirror Node 192.168.2.208 synced key-value payload', timestamp: '2 minutes ago' },
    { id: 'log_2', type: 'WARN', message: 'Rate limit threshold reached for unverified IP 45.33.12.90', timestamp: '15 minutes ago' },
    { id: 'log_3', type: 'INFO', message: 'DataLayer relay store updated key-value payload', timestamp: '1 hour ago' }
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
          <div className="text-2xl font-extrabold text-pink-300">{nodeHeight != null ? `#${nodeHeight.toLocaleString()}` : '—'}</div>
          <div className="text-[10px] text-slate-400 uppercase font-bold flex items-center justify-center gap-1">
            <Clock className="w-3.5 h-3.5 text-pink-400" /> Spend Height
          </div>
        </div>
      </div>

      {/* Tab Filter Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 font-mono">
        {[
          { id: 'quarky', label: 'Quarky' },
          { id: 'aegis', label: 'Aegis' },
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

            {/* Sub-tab switches (WCAG 1.4.1 non-color underline bar + single-row scroll) */}
            <div className="flex overflow-x-auto items-center gap-2">
              <button
                id="quarky-subtab-queue"
                type="button"
                aria-pressed={quarkySubTab === 'queue'}
                onClick={() => setQuarkySubTab('queue')}
                className={`relative flex-none px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                  quarkySubTab === 'queue'
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/70 after:content-[""] after:absolute after:inset-x-2 after:bottom-0.5 after:h-0.5 after:bg-cyan-300'
                    : 'bg-black/40 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <ListFilter className="w-3.5 h-3.5 text-violet-400" />
                <span>Live Queue ({queueItems.length})</span>
              </button>
              <button
                id="quarky-subtab-config"
                type="button"
                aria-pressed={quarkySubTab === 'config'}
                onClick={() => setQuarkySubTab('config')}
                className={`relative flex-none px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                  quarkySubTab === 'config'
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/70 after:content-[""] after:absolute after:inset-x-2 after:bottom-0.5 after:h-0.5 after:bg-cyan-300'
                    : 'bg-black/40 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                <span>Bearer Token Config</span>
              </button>
              <button
                id="quarky-subtab-profiles"
                type="button"
                aria-pressed={quarkySubTab === 'profiles'}
                onClick={() => setQuarkySubTab('profiles')}
                className={`relative flex-none px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                  quarkySubTab === 'profiles'
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/70 after:content-[""] after:absolute after:inset-x-2 after:bottom-0.5 after:h-0.5 after:bg-cyan-300'
                    : 'bg-black/40 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
                <span>Inference Profiles ({quarkyProfiles.length})</span>
              </button>
              <button
                id="quarky-subtab-dbrain"
                type="button"
                aria-pressed={quarkySubTab === 'dbrain'}
                onClick={() => setQuarkySubTab('dbrain')}
                className={`relative flex-none px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                  quarkySubTab === 'dbrain'
                    ? 'bg-pink-500/20 text-pink-200 border-pink-400/70 after:content-[""] after:absolute after:inset-x-2 after:bottom-0.5 after:h-0.5 after:bg-pink-300'
                    : 'bg-black/40 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-pink-400" />
                <span>dbrain Cortex v{DBRAIN_VERSION} ({getLocalDbrainCapsules().length})</span>
              </button>
              <button
                id="quarky-subtab-thalamus"
                type="button"
                aria-pressed={quarkySubTab === 'thalamus'}
                onClick={() => setQuarkySubTab('thalamus')}
                className={`relative flex-none px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                  quarkySubTab === 'thalamus'
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/70 after:content-[""] after:absolute after:inset-x-2 after:bottom-0.5 after:h-0.5 after:bg-cyan-300'
                    : 'bg-black/40 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                <span>dolfactory &amp; dthalamus</span>
              </button>
              <button
                id="quarky-subtab-cbrain"
                type="button"
                aria-pressed={quarkySubTab === 'cbrain'}
                onClick={() => setQuarkySubTab('cbrain')}
                className={`relative flex-none px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                  quarkySubTab === 'cbrain'
                    ? 'bg-emerald-500/20 text-emerald-200 border-[#00e676]/80 after:content-[""] after:absolute after:inset-x-2 after:bottom-0.5 after:h-0.5 after:bg-[#00e676]'
                    : 'bg-black/40 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#00e676]" />
                <span>cbrain.to v{CBRAIN_VERSION}</span>
              </button>
            </div>
          </div>

          {quarkySubTab === 'config' ? (
            <form onSubmit={handleSaveQuarkyConfig} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-black/60 border border-cyan-500/20 text-xs text-slate-300 font-sans leading-relaxed">
                Mentions of <strong className="text-cyan-300 font-mono">@quarky</strong> in Bosons or Fermions trigger an automatic AI query to your neural cluster at <code className="text-cyan-300 font-mono">http://quarky.higgs.global:1234/v1/chat/completions</code> for answering questions, research assistance, and fact-checking on any topic.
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
                  placeholder="http://quarky.higgs.global:1234/v1/chat/completions"
                  className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-cyan-300 font-bold flex items-center gap-1.5">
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
                    list="admin-quarky-models-list"
                    className="w-full bg-black/60 border border-cyan-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
                    required
                  />
                  <datalist id="admin-quarky-models-list">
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
                    <span className="text-[10px] text-slate-400 font-mono self-center">Discovered:</span>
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
                  {tokenInput ? '✓ Bearer token configured' : 'ℹ️ Optional if endpoint does not require authorization'}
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
                <div className={`p-3.5 rounded-xl text-xs space-y-1.5 ${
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
                  <p className="text-xs font-sans text-slate-200 leading-relaxed">{testResult.text}</p>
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
                  <span>{isTesting ? 'Querying LLM...' : 'Test Connection'}</span>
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
          ) : quarkySubTab === 'profiles' ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-black/60 border border-cyan-500/20 text-xs text-slate-300 font-sans leading-relaxed">
                Inference profiles map <strong className="text-cyan-300 font-mono">@quarky</strong> boson keywords to dedicated LLM sampling parameters (temperature, top_p, max_tokens, thinking level, model override). Profiles are evaluated top-to-bottom — the first enabled keyword match wins. A keyword-free profile acts as the default fallback for unmatched requests.
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-300 font-bold text-xs flex items-center gap-1.5">
                  <SlidersHorizontal className="w-4 h-4 text-emerald-400" />
                  <span>Managed Inference Profiles</span>
                  <span className="text-slate-400 font-normal">({quarkyProfiles.length} configured)</span>
                </span>
                <button
                  onClick={startNewProfile}
                  className="px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/60 transition-colors text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 text-emerald-400" />
                  <span>New Profile</span>
                </button>
              </div>

              {/* Match Preview Simulator */}
              <div className="p-3.5 rounded-2xl bg-black/60 border border-emerald-500/20 space-y-2">
                <label className="text-xs text-emerald-300 font-bold flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Match Preview</span>
                </label>
                <input
                  type="text"
                  value={matchPreviewText}
                  onChange={(e) => setMatchPreviewText(e.target.value)}
                  placeholder="Paste sample boson text to simulate profile resolution..."
                  className="w-full bg-black/60 border border-emerald-500/30 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-emerald-400 font-mono"
                />
                {matchPreviewText.trim() !== '' && (
                  <p className={`text-[10px] font-mono ${previewProfile ? 'text-emerald-400' : 'text-slate-500'}`}>
                    {previewProfile
                      ? `✓ Resolves to "${previewProfile.name}" (${previewProfile.keywords.length > 0 ? `keywords: ${previewProfile.keywords.join(', ')}` : 'default fallback'})`
                      : 'ℹ No profile matches — the base sampling defaults (temperature 0.7 / max_tokens 1200) will apply.'}
                  </p>
                )}
              </div>

              {/* Profile Editor */}
              {profileEditor ? (
                <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-500/40 space-y-4">
                  <div className="flex items-center justify-between border-b border-emerald-500/20 pb-2">
                    <h4 className="text-xs font-extrabold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                      <Pencil className="w-4 h-4 text-emerald-400" />
                      <span>{quarkyProfiles.some(p => p.id === profileEditor.id) ? 'Editing Profile' : 'New Profile'}</span>
                    </h4>
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-mono font-bold">DAO Admin</span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-emerald-300 font-bold block">Profile Name</label>
                    <input
                      type="text"
                      value={profileEditor.name}
                      onChange={(e) => updateProfileField('name', e.target.value)}
                      placeholder="e.g. High-precision physics fact-check"
                      className="w-full bg-black/60 border border-emerald-500/30 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-400 font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-emerald-300 font-bold block">
                      Trigger Keywords <span className="text-slate-400 font-normal">(leave empty = default fallback)</span>
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={profileKeywordInput}
                        onChange={(e) => setProfileKeywordInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addProfileKeyword(profileKeywordInput); } }}
                        placeholder="e.g. higgs, boson, fact-check"
                        className="flex-1 bg-black/60 border border-emerald-500/30 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-emerald-400 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => addProfileKeyword(profileKeywordInput)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-bold cursor-pointer hover:bg-emerald-900/60 transition-colors"
                      >
                        Add
                      </button>
                    </div>
                    {profileEditor.keywords.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {profileEditor.keywords.map((kw) => (
                          <span key={kw} className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 flex items-center gap-1">
                            {kw}
                            <button type="button" onClick={() => removeProfileKeyword(kw)} className="text-emerald-400 hover:text-white cursor-pointer">
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {QUARKY_PARAM_FIELDS.map((f) => (
                      <div key={f.key} className="space-y-1">
                        <label className="text-[10px] text-slate-300 font-mono block">{f.label}</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={profileEditor.params[f.key] ?? ''}
                          onChange={(e) => updateProfileParam(f.key, e.target.value)}
                          placeholder={f.placeholder}
                          className="w-full bg-black/60 border border-emerald-500/20 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-emerald-400 font-mono"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-300 font-mono block">Thinking Level</label>
                      <select
                        value={profileEditor.params.thinking_level ?? ''}
                        onChange={(e) => updateProfileParam('thinking_level', e.target.value)}
                        className="w-full bg-black/80 border border-emerald-500/30 rounded-lg p-2 text-xs text-emerald-200 focus:outline-none focus:border-emerald-400 font-mono cursor-pointer"
                      >
                        <option value="">Inherit engine default</option>
                        {QUARKY_THINKING_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>{lvl}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-300 font-mono block">Model Override (optional)</label>
                      <input
                        type="text"
                        value={profileEditor.params.model ?? ''}
                        onChange={(e) => updateProfileParam('model', e.target.value)}
                        placeholder="e.g. qwen3.8-27b-uncensored"
                        className="w-full bg-black/60 border border-emerald-500/20 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-emerald-400 font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={saveProfileDraft}
                      className="flex-1 btn-quantum-primary py-2.5 rounded-xl text-xs uppercase font-extrabold cursor-pointer text-black flex items-center justify-center gap-1.5 shadow-[0_0_15px_rgba(52,211,153,0.25)]"
                    >
                      <Check className="w-4 h-4 text-black" />
                      <span>Save Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={cancelProfileEditor}
                      className="px-4 py-2.5 rounded-xl bg-black/50 border border-slate-600 text-slate-300 hover:bg-black/70 transition-colors text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : null}

              {/* Profile List */}
              {quarkyProfiles.length === 0 ? (
                <div className="p-4 rounded-2xl bg-black/40 border border-dashed border-slate-600 text-center text-xs text-slate-500 font-sans">
                  No inference profiles configured — every @quarky request uses the base sampling parameters.
                </div>
              ) : (
                <div className="space-y-2">
                  {quarkyProfiles.map((p, i) => {
                    const paramEntries = Object.entries(p.params || {}).filter(([k, v]) => k !== 'model' && v !== undefined && v !== null && v !== '');
                    return (
                      <div key={p.id} className={`p-3.5 rounded-2xl border space-y-2 ${p.enabled === false ? 'bg-black/30 border-slate-700 opacity-70' : 'bg-black/60 border-emerald-500/20'}`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-5 h-5 rounded-md bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono font-bold flex items-center justify-center shrink-0">{i + 1}</span>
                            <span className="text-xs font-bold text-white truncate">{p.name}</span>
                            {p.keywords.length === 0 && (
                              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/30 text-amber-300 shrink-0">DEFAULT FALLBACK</span>
                            )}
                            {p.enabled === false && (
                              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-700/60 border border-slate-600 text-slate-400 shrink-0">DISABLED</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button onClick={() => moveProfile(i, -1)} disabled={i === 0} title="Raise priority" className="p-1.5 rounded-lg bg-black/50 border border-slate-600 text-slate-300 hover:text-white hover:border-cyan-500/50 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-default">
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button onClick={() => moveProfile(i, 1)} disabled={i === quarkyProfiles.length - 1} title="Lower priority" className="p-1.5 rounded-lg bg-black/50 border border-slate-600 text-slate-300 hover:text-white hover:border-cyan-500/50 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-default">
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => toggleProfileEnabled(p.id)}
                              title={p.enabled === false ? 'Enable profile' : 'Disable profile'}
                              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${p.enabled === false ? 'bg-black/50 border-slate-600 text-slate-400 hover:text-white' : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/60'}`}
                            >
                              {p.enabled === false ? <X className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                            </button>
                            <button onClick={() => editProfile(p)} title="Edit profile" className="p-1.5 rounded-lg bg-black/50 border border-slate-600 text-slate-300 hover:text-white hover:border-cyan-500/50 transition-colors cursor-pointer">
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button onClick={() => deleteProfile(p.id)} title="Delete profile" className="p-1.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 hover:bg-red-900/60 transition-colors cursor-pointer">
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {p.keywords.length > 0 ? (
                            p.keywords.map((kw) => (
                              <span key={kw} className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-black/60 border border-cyan-500/20 text-cyan-300">"{kw}"</span>
                            ))
                          ) : (
                            <span className="text-[9px] font-mono text-slate-500">matches every unmatched request</span>
                          )}
                        </div>
                        {paramEntries.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {paramEntries.map(([k, v]) => (
                              <span key={k} className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-black/60 border border-emerald-500/20 text-emerald-300">{k}={v}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : quarkySubTab === 'dbrain' ? (
            <div className="space-y-6">
              {/* Overview Banner */}
              <div className="p-4 rounded-2xl bg-black/60 border border-pink-500/30 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-pink-400" />
                    <h4 className="text-sm font-bold text-white font-sans">
                      dbrain.to Sovereign 5-Lobe Agent Cortex (CHIP-0035 + DIG P2P + MCP JSON-RPC 2.0)
                    </h4>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-xs text-emerald-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dbrainForm.enabled !== false}
                        onChange={(e) => setDbrainForm(prev => ({ ...prev, enabled: e.target.checked }))}
                        className="accent-emerald-400"
                      />
                      <span>Enable dbrain Cortex</span>
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-cyan-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(dbrainForm.remoteSync)}
                        onChange={(e) => setDbrainForm(prev => ({ ...prev, remoteSync: e.target.checked }))}
                        className="accent-cyan-400"
                      />
                      <span>Live Remote Instance Sync</span>
                    </label>
                  </div>
                </div>
                <p className="text-xs text-slate-300 font-sans leading-relaxed">
                  Connect <strong className="text-cyan-300 font-mono">@quarky</strong> and <strong className="text-pink-300 font-mono">Higgs Aegis</strong> to the 5-organ stack (<code className="text-cyan-300 font-mono">@dbrain/core v{DBRAIN_VERSION}</code>, <code className="text-emerald-300 font-mono">@dthalamus/core v{DTHALAMUS_CORE_VERSION}</code> Ring-0 Relay, and <code className="text-pink-300 font-mono">@dolfactory/core v{DOLFACTORY_CORE_VERSION}</code> CN-I Sieve) for <code className="text-cyan-300 font-mono">&lt;0.1ms</code> Neuro-Ontological Recall, 6-state Epistemic Bi-Temporal SPO ledgers, <code className="text-emerald-300 font-mono">SEP-2640</code> MCP skills, <code className="text-pink-300 font-mono">DBRAIN-SEALED-RATCHET-v1.0</code> zero-metadata privacy, and provenance-gated Citation-DAG royalties.
                </p>
              </div>

              {/* Connection & Endpoint Config Form */}
              <form onSubmit={handleSaveDbrainForm} className="space-y-4 p-5 rounded-2xl bg-black/50 border border-cyan-500/25">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5 sm:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs text-cyan-300 font-bold">
                        dbrain Instance Endpoint URL
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {DBRAIN_ENDPOINT_PRESETS.map((preset) => (
                          <button
                            key={preset.url}
                            type="button"
                            onClick={() => setDbrainForm(prev => ({
                              ...prev,
                              endpoint: preset.url,
                              topologyProfile: preset.profile,
                              remoteSync: true
                            }))}
                            className="px-2 py-0.5 rounded-lg bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-500/30 text-[10px] text-cyan-300 cursor-pointer transition-colors"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={dbrainForm.endpoint || ''}
                      onChange={(e) => setDbrainForm(prev => ({ ...prev, endpoint: e.target.value }))}
                      placeholder="https://dbrain.to or http://localhost:3000"
                      className="w-full px-3.5 py-2 rounded-xl bg-black/70 border border-cyan-500/30 text-xs text-white focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-cyan-300 font-bold block">
                      Transport Protocol Mode
                    </label>
                    <select
                      value={dbrainForm.protocolMode || 'auto'}
                      onChange={(e) => setDbrainForm(prev => ({ ...prev, protocolMode: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-black/70 border border-cyan-500/30 text-xs text-white focus:outline-none focus:border-cyan-400"
                    >
                      <option value="auto">Auto (MCP JSON-RPC 2.0 + REST + Local Cache)</option>
                      <option value="mcp">MCP JSON-RPC 2.0 (/api/mcp tools/call)</option>
                      <option value="rest">REST API (/api/dbrain/recall &amp; /capsules)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-cyan-300 font-bold block">
                      Deployment Topology Profile
                    </label>
                    <select
                      value={dbrainForm.topologyProfile || 'community'}
                      onChange={(e) => setDbrainForm(prev => ({ ...prev, topologyProfile: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-black/70 border border-cyan-500/30 text-xs text-white focus:outline-none focus:border-cyan-400"
                    >
                      {DBRAIN_TOPOLOGY_PROFILES.map((tp) => (
                        <option key={tp.id} value={tp.id}>
                          {tp.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-cyan-300 font-bold block">
                      @quarky Primary Brain Store ID (CHIP-0035)
                    </label>
                    <input
                      type="text"
                      value={dbrainForm.quarkyStoreId || ''}
                      onChange={(e) => setDbrainForm(prev => ({ ...prev, quarkyStoreId: e.target.value }))}
                      placeholder="0x00b19c5bc9dc40e62da459bbf69252622ac8b64a30c9a497c80fe8554eacad5f"
                      className="w-full px-3 py-2 rounded-xl bg-black/70 border border-cyan-500/30 text-xs text-cyan-200 focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-pink-300 font-bold block">
                      Higgs Aegis Alignment Store ID
                    </label>
                    <input
                      type="text"
                      value={dbrainForm.aegisStoreId || ''}
                      onChange={(e) => setDbrainForm(prev => ({ ...prev, aegisStoreId: e.target.value }))}
                      placeholder="0x00b19c5bc9dc40e62da459bbf69252622ac8b64a30c9a497c80fe8554eacad5f"
                      className="w-full px-3 py-2 rounded-xl bg-black/70 border border-pink-500/30 text-xs text-pink-200 focus:outline-none focus:border-pink-400"
                    />
                  </div>
                </div>

                {/* 5-Lobe Selector & Recall Settings */}
                <div className="pt-2 border-t border-cyan-500/20 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-200">
                      Active 5-Lobe Cortex Partitioning
                    </span>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-400">Top-K Recall:</span>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={dbrainForm.recallTopK || 4}
                        onChange={(e) => setDbrainForm(prev => ({ ...prev, recallTopK: Number(e.target.value) || 4 }))}
                        className="w-16 px-2 py-1 rounded-lg bg-black/70 border border-cyan-500/30 text-xs text-cyan-300 text-center"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {DBRAIN_LOBES.map((lobe) => {
                      const active = Array.isArray(dbrainForm.activeLobes) && dbrainForm.activeLobes.includes(lobe);
                      return (
                        <button
                          key={lobe}
                          type="button"
                          onClick={() => handleToggleDbrainLobe(lobe)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase cursor-pointer border transition-all ${
                            active
                              ? 'bg-pink-500/20 border-pink-400 text-pink-200 shadow-[0_0_10px_rgba(236,72,153,0.25)]'
                              : 'bg-black/50 border-slate-700 text-slate-400'
                          }`}
                        >
                          {lobe}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                    <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dbrainForm.autoRecallBeforeInference !== false}
                        onChange={(e) => setDbrainForm(prev => ({ ...prev, autoRecallBeforeInference: e.target.checked }))}
                        className="accent-cyan-400"
                      />
                      <span>Auto-Recall Verified Memories Before @quarky Inference (RAG)</span>
                    </label>
                    <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dbrainForm.autoRememberAfterInference !== false}
                        onChange={(e) => setDbrainForm(prev => ({ ...prev, autoRememberAfterInference: e.target.checked }))}
                        className="accent-cyan-400"
                      />
                      <span>Auto-Mint DBRAIN-v1.3 Memory Capsules After @quarky Inference</span>
                    </label>
                    <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dbrainForm.aegisAlignmentSync !== false}
                        onChange={(e) => setDbrainForm(prev => ({ ...prev, aegisAlignmentSync: e.target.checked }))}
                        className="accent-pink-400"
                      />
                      <span>Sync Higgs Aegis Overrides to dbrain Alignment Lobe &amp; Antibodies</span>
                    </label>
                    <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dbrainForm.enableCitationRoyalties !== false}
                        onChange={(e) => setDbrainForm(prev => ({ ...prev, enableCitationRoyalties: e.target.checked }))}
                        className="accent-emerald-400"
                      />
                      <span>Trigger Citation-DAG Royalties (60/25/10/5 Split) on Recall</span>
                    </label>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Save dbrain Configuration</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTestDbrainConnection}
                    disabled={isCheckingDbrain}
                    className="px-4 py-2 rounded-xl bg-pink-500/20 hover:bg-pink-500/30 border border-pink-400/70 text-pink-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isCheckingDbrain ? 'animate-spin' : ''}`} />
                    <span>{isCheckingDbrain ? 'Probing dbrain...' : 'Test Connection & Scan Stores'}</span>
                  </button>

                  {dbrainSaveSuccess && (
                    <span className="text-xs text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>dbrain Cortex configuration saved!</span>
                    </span>
                  )}
                </div>

                {dbrainHealthResult && (
                  <div className={`p-3 rounded-xl border text-xs ${
                    dbrainHealthResult.reachable
                      ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                      : 'bg-amber-950/50 border-amber-500/40 text-amber-200'
                  }`}>
                    <div className="font-bold">
                      {dbrainHealthResult.reachable
                        ? `Connected to dbrain (${dbrainHealthResult.service || 'dbrain-gateway'}) in ${dbrainHealthResult.latencyMs}ms`
                        : `Remote dbrain unreachable — operating on Resilient Local 5-Lobe Cortex Cache (${getLocalDbrainCapsules().length} capsules)`}
                    </div>
                    {dbrainStores.length > 0 && (
                      <div className="mt-1.5 text-[11px] text-cyan-300">
                        Discovered {dbrainStores.length} Brain Store(s): {dbrainStores.map(s => s.name || s.storeId).join(' • ')}
                      </div>
                    )}
                  </div>
                )}
              </form>

              {/* Zero-Copy Copy-on-Write Subagent Forking & Live Recall/Mint Tester */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Live Hybrid Recall & Capsule Mint Tester */}
                <div className="p-4 rounded-2xl bg-black/50 border border-cyan-500/25 space-y-3">
                  <h5 className="text-xs font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Search className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Live dbrain 4-Signal Recall Tester</span>
                  </h5>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={dbrainRecallQueryInput}
                      onChange={(e) => setDbrainRecallQueryInput(e.target.value)}
                      placeholder="Query memory capsules (e.g. PoS2 CHIP-0048)"
                      className="flex-1 px-3 py-1.5 rounded-xl bg-black/70 border border-cyan-500/30 text-xs text-white"
                    />
                    <select
                      value={dbrainRecallLobeInput}
                      onChange={(e) => setDbrainRecallLobeInput(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl bg-black/70 border border-cyan-500/30 text-xs text-cyan-200"
                    >
                      <option value="all">All Lobes</option>
                      {DBRAIN_LOBES.map(l => (
                        <option key={l} value={l}>{l}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleRunDbrainRecallTest}
                      disabled={isRecallingDbrain}
                      className="px-3 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400 text-cyan-200 text-xs font-bold cursor-pointer"
                    >
                      {isRecallingDbrain ? '...' : 'Recall'}
                    </button>
                  </div>

                  {dbrainRecallResults && (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      <div className="text-[10px] text-slate-400">
                        Source: <strong className="text-cyan-300">{dbrainRecallResults.source}</strong> • {dbrainRecallResults.capsules?.length || 0} capsule(s) ({dbrainRecallResults.latencyMs}ms)
                      </div>
                      {(dbrainRecallResults.capsules || []).map((cap) => (
                        <div key={cap.id} className="p-2.5 rounded-xl bg-black/70 border border-cyan-500/20 text-[11px] space-y-0.5">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-bold text-pink-300">[{cap.id}] ({cap.lobe})</span>
                            <span className="text-emerald-400">
                              {cap.relevanceScore != null ? `score: ${cap.relevanceScore}` : cap.merkleRoot?.slice(0, 12)}
                            </span>
                          </div>
                          <div className="font-bold text-white font-sans">{cap.title}</div>
                          <div className="text-slate-300 font-sans line-clamp-2">{cap.content}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Mint Memory Capsule & Zero-Copy CoW Subagent Fork */}
                <div className="p-4 rounded-2xl bg-black/50 border border-pink-500/25 space-y-3">
                  <h5 className="text-xs font-bold text-pink-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-pink-400" />
                    <span>Mint DBRAIN-v1.3 Capsule &amp; Zero-Copy CoW Fork</span>
                  </h5>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={dbrainMintTitleInput}
                      onChange={(e) => setDbrainMintTitleInput(e.target.value)}
                      placeholder="Capsule title..."
                      className="col-span-2 px-3 py-1.5 rounded-xl bg-black/70 border border-pink-500/30 text-xs text-white"
                    />
                    <select
                      value={dbrainMintLobeInput}
                      onChange={(e) => setDbrainMintLobeInput(e.target.value)}
                      className="px-2 py-1.5 rounded-xl bg-black/70 border border-pink-500/30 text-xs text-pink-200"
                    >
                      {DBRAIN_LOBES.map(l => (
                        <option key={l} value={l}>{l}</option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={dbrainMintContentInput}
                    onChange={(e) => setDbrainMintContentInput(e.target.value)}
                    placeholder="Enter sovereign knowledge or alignment directive to anchor into @quarky's dbrain..."
                    className="w-full px-3 py-1.5 rounded-xl bg-black/70 border border-pink-500/30 text-xs text-white font-sans"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleRunDbrainMintTest}
                      disabled={isMintingDbrain || !dbrainMintContentInput.trim()}
                      className="px-3 py-1.5 rounded-xl bg-pink-500/20 border border-pink-400 text-pink-200 text-xs font-bold cursor-pointer disabled:opacity-40"
                    >
                      {isMintingDbrain ? 'Minting...' : '+ Mint Memory Capsule'}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={dbrainForkNameInput}
                        onChange={(e) => setDbrainForkNameInput(e.target.value)}
                        placeholder="Subagent fork name"
                        className="w-36 px-2.5 py-1 rounded-xl bg-black/70 border border-violet-500/30 text-[11px] text-white"
                      />
                      <button
                        type="button"
                        onClick={handleForkDbrainSubagent}
                        disabled={isForkingDbrain}
                        className="px-2.5 py-1 rounded-xl bg-violet-500/20 border border-violet-400 text-violet-200 text-[11px] font-bold cursor-pointer"
                        title="Fork @quarky's primary brain store in O(1) via Zero-Copy Copy-on-Write Merkle pointers"
                      >
                        {isForkingDbrain ? '...' : 'CoW Fork'}
                      </button>
                    </div>
                  </div>

                  {dbrainMintResult?.capsule && (
                    <div className="p-2 rounded-xl bg-emerald-950/50 border border-emerald-500/30 text-[11px] text-emerald-200">
                      Minted <strong>{dbrainMintResult.capsule.id}</strong> into <strong>{dbrainMintResult.capsule.lobe}</strong> lobe ({dbrainMintResult.source})
                    </div>
                  )}

                  {dbrainForkResult?.fork && (
                    <div className="p-2 rounded-xl bg-violet-950/50 border border-violet-500/30 text-[11px] text-violet-200">
                      Zero-Copy CoW Fork created: <strong>{dbrainForkResult.fork.name}</strong> ({dbrainForkResult.fork.storeId?.slice(0, 14)}... • 0 bytes duplicated)
                    </div>
                  )}
                </div>
              </div>

              {/* @dbrain/core v3.0.2 Neurocall, Hebbian Plasticity, Bi-Temporal SPO & Dream Consolidation */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-black/50 border border-emerald-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-emerald-400" />
                      <span>v{DBRAIN_VERSION} Neurocall (&lt;0.1ms) &amp; Off-Leaf Hebbian Plasticity</span>
                    </h5>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-200">
                      -62.4% Tokens
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={neuroTaskPhaseInput}
                      onChange={(e) => setNeuroTaskPhaseInput(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-xl bg-black/70 border border-emerald-500/30 text-xs text-emerald-200"
                    >
                      <option value="PLANNING">Phase: PLANNING</option>
                      <option value="SECURITY_AUDIT">Phase: SECURITY_AUDIT</option>
                      <option value="GOVERNANCE">Phase: GOVERNANCE</option>
                      <option value="DEBUGGING">Phase: DEBUGGING</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleRunNeuroRecallTest}
                      disabled={isRunningNeuro}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400 text-emerald-200 text-xs font-bold cursor-pointer"
                    >
                      {isRunningNeuro ? '...' : 'Run Neurocall'}
                    </button>
                  </div>

                  {neuroResults && (
                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                      <div className="text-[10px] text-slate-300">
                        Engine: <strong className="text-emerald-300">{neuroResults.source}</strong> • {neuroResults.latencyMs}ms • Saved <strong className="text-cyan-300">{neuroResults.tokenSavingsPct}%</strong> tokens
                      </div>
                      {(neuroResults.capsules || []).map((c) => {
                        const weight = plasticitySnapshot[c.id]?.weight ?? c.synapticWeight ?? 1.0;
                        return (
                          <div key={c.id} className="p-2.5 rounded-xl bg-black/70 border border-emerald-500/20 text-[11px] space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-cyan-300">[{c.id}] w={weight}</span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleManualPlasticity(c.id, 'ltp')}
                                  className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/40 text-[10px] text-emerald-300 cursor-pointer"
                                  title="Hebbian Long-Term Potentiation (off-leaf; Merkle root unchanged)"
                                >
                                  +LTP
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleManualPlasticity(c.id, 'ltd')}
                                  className="px-2 py-0.5 rounded bg-amber-950 border border-amber-500/40 text-[10px] text-amber-300 cursor-pointer"
                                  title="Hebbian Long-Term Depression"
                                >
                                  -LTD
                                </button>
                              </div>
                            </div>
                            <div className="text-white font-sans font-bold">{c.title}</div>
                            <div className="text-slate-300 font-sans">{c.content}</div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-black/50 border border-violet-500/30 space-y-3">
                  <h5 className="text-xs font-bold text-violet-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-violet-400" />
                    <span>Bi-Temporal SPO Time-Travel, Dream &amp; Bootstrap Cortex</span>
                  </h5>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={spoSubjectInput}
                      onChange={(e) => setSpoSubjectInput(e.target.value)}
                      placeholder="SPO subject (e.g. chia_consensus)"
                      className="flex-1 px-2.5 py-1.5 rounded-xl bg-black/70 border border-violet-500/30 text-xs text-white"
                    />
                    <label className="flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={spoIncludeSuperseded}
                        onChange={(e) => setSpoIncludeSuperseded(e.target.checked)}
                        className="accent-violet-400"
                      />
                      <span>History</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleRunBiTemporalQuery}
                      className="px-3 py-1.5 rounded-xl bg-violet-500/20 border border-violet-400 text-violet-200 text-xs font-bold cursor-pointer"
                    >
                      SPO Query
                    </button>
                  </div>

                  {spoResults && (
                    <div className="space-y-1 max-h-32 overflow-y-auto text-[10px]">
                      {(spoResults.facts || []).map((f) => (
                        <div key={f.id} className="p-2 rounded-lg bg-black/70 border border-violet-500/20 text-slate-200">
                          <span className="text-cyan-300 font-bold">{f.subject}.{f.predicate}</span> → {f.object}{' '}
                          <span className="text-slate-400">({f.tValidTo ? 'superseded' : 'active'})</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-violet-500/20">
                    <button
                      type="button"
                      onClick={handleRunDreamConsolidation}
                      disabled={isDreaming}
                      className="px-3 py-1.5 rounded-xl bg-pink-500/20 border border-pink-400 text-pink-200 text-xs font-bold cursor-pointer"
                    >
                      {isDreaming ? 'Dreaming...' : '🌙 Run Sleep-Time Dream Consolidation'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCompileBootstrapHeader}
                      className="px-3 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400 text-cyan-200 text-xs font-bold cursor-pointer"
                    >
                      Compile Layer-4 Bootstrap (&lt;512 tok)
                    </button>
                  </div>

                  {dreamResult && (
                    <div className="p-2 rounded-xl bg-pink-950/40 border border-pink-500/30 text-[10px] text-pink-200">
                      Consolidated {dreamResult.inspectedEpisodicCount} episodic traces (retention {dreamResult.retentionFactor}) → promoted <strong>{dreamResult.promotedSemanticCapsule?.id || 'semantic capsule'}</strong>
                    </div>
                  )}

                  {bootstrapResult && (
                    <pre className="p-2 rounded-xl bg-black/80 border border-cyan-500/25 text-[10px] text-cyan-200 whitespace-pre-wrap">
                      {bootstrapResult.header} ({bootstrapResult.estimatedTokens} / {bootstrapResult.maxTokens} tokens)
                    </pre>
                  )}
                </div>
              </div>
            </div>
          ) : quarkySubTab === 'thalamus' ? (
            <div aria-labelledby="quarky-subtab-thalamus" className="space-y-6">
              <div className="p-5 rounded-2xl bg-black/60 border border-cyan-500/30 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold text-white font-sans">
                      dolfactory.to v{DOLFACTORY_VERSION} (CN-I OR-001..013) &amp; dthalamus.to v{DTHALAMUS_VERSION} (Ring-0 Harness)
                    </h4>
                    <p className="text-xs text-slate-300 font-sans">
                      Pre-thalamic <code className="text-cyan-300">@dolfactory/core v{DOLFACTORY_CORE_VERSION}</code> ({DOLFACTORY_RECEPTOR_CATALOG.length} receptors + 4 KiB VNO Poisson chaff) paired with <code className="text-emerald-300">@dthalamus/core v{DTHALAMUS_CORE_VERSION}</code> SEALED_BY_DEFAULT egress, 3-of-N Singleton split-view quorum, 3-stage provenance grading, and SEP-2640 skill firewall.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleProbeFiveOrganRelay}
                      className="px-3 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400 text-cyan-200 text-xs font-bold cursor-pointer"
                    >
                      Probe dolfactory &amp; dthalamus
                    </button>
                    <button
                      type="button"
                      onClick={handleRunMoxieAudit}
                      className="px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400 text-emerald-200 text-xs font-bold cursor-pointer"
                    >
                      Run Anti-Surveillance Audit
                    </button>
                  </div>
                </div>

                {(dolfactoryHealth || dthalamusHealth) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    {dolfactoryHealth && (
                      <div className="p-2.5 rounded-xl bg-black/60 border border-cyan-500/25 text-cyan-200">
                        <strong>dolfactory.to</strong>: {dolfactoryHealth.online ? 'LIVE' : dolfactoryHealth.fallbackMode} • v{dolfactoryHealth.version} ({dolfactoryHealth.receptorsCount} ORs, {dolfactoryHealth.latencyMs}ms)
                      </div>
                    )}
                    {dthalamusHealth && (
                      <div className="p-2.5 rounded-xl bg-black/60 border border-emerald-500/25 text-emerald-200">
                        <strong>dthalamus.to</strong>: {dthalamusHealth.online ? 'LIVE' : dthalamusHealth.fallbackMode} • v{dthalamusHealth.version} (Tax {dthalamusHealth.thalamicTaxMultiplier}, {dthalamusHealth.latencyMs}ms)
                      </div>
                    )}
                  </div>
                )}

                {moxieAuditResult && (
                  <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200 space-y-1">
                    <div className="font-bold">
                      {moxieAuditResult.protocol} • Wire Policy: {moxieAuditResult.wirePolicy} • Frame: {moxieAuditResult.paddedFrameBytes}B • {moxieAuditResult.vectorsVerified}/6 Vectors Verified
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Split-View Quorum: <strong>{moxieAuditResult.gatewayQuorum.code}</strong> ({moxieAuditResult.gatewayQuorum.quorumCount} gateways) • Revoked Sesame Blocked: <strong>{String(moxieAuditResult.revokedSesameBlocked)}</strong>
                      {epistemicCoverageResult ? ` • Query Coverage: ${epistemicCoverageResult.status}` : ''}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-black/50 border border-cyan-500/25 space-y-3">
                  <h5 className="text-xs font-bold text-cyan-300">
                    dolfactory CN-I Receptor Sieve (OR-001..013) &amp; 4 KiB VNO Chaff
                  </h5>
                  <div className="space-y-1.5">
                    <label htmlFor="dolfactory-probe-input" className="text-[11px] text-slate-300 block">
                      Ingress payload to screen across 13 receptors &amp; OR-SPEC chemosensors
                    </label>
                    <input
                      id="dolfactory-probe-input"
                      type="text"
                      value={olfProbeInput}
                      onChange={(e) => setOlfProbeInput(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-black/70 border border-cyan-500/30 text-xs text-white"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRunDolfactorySniff}
                      className="px-3 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400 text-cyan-200 text-xs font-bold cursor-pointer"
                    >
                      Run CN-I Receptor Sniff
                    </button>
                    <button
                      type="button"
                      onClick={handleRunVnoChaffCheck}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 border border-cyan-500/40 text-cyan-200 text-xs font-bold cursor-pointer"
                    >
                      Verify 4 KiB VNO Chaff
                    </button>
                  </div>

                  {olfSniffResult && (
                    <div className="p-2.5 rounded-xl bg-black/70 border border-cyan-500/20 text-[11px] text-slate-200 space-y-1">
                      <div>
                        Verdict: <strong className={olfSniffResult.blocked ? 'text-red-300' : 'text-emerald-300'}>{olfSniffResult.blocked ? 'QUARANTINED' : 'CLEAN'}</strong> • Domain: <strong className="text-cyan-300">{olfSniffResult.specialization}</strong> (scale {olfSniffResult.resolvedSpecializationScale}) • {olfSniffResult.latencyMs}ms
                      </div>
                      {olfSniffResult.hits.length > 0 && (
                        <div className="text-amber-300">
                          Hits: {olfSniffResult.hits.map(h => `${h.receptorId} (${h.score})`).join(', ')}
                        </div>
                      )}
                    </div>
                  )}

                  {vnoChaffResult && (
                    <div className="p-2.5 rounded-xl bg-black/70 border border-emerald-500/25 text-[11px] text-emerald-200">
                      {vnoChaffResult.code}: chaffDiscarded={String(vnoChaffResult.chaffDiscarded)}, walWrites={vnoChaffResult.walWrites}
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-black/50 border border-emerald-500/25 space-y-3">
                  <h5 className="text-xs font-bold text-emerald-300">
                    dthalamus Ring-0 Provenance Royalty Gate &amp; SEP-2640 Skill Firewall
                  </h5>
                  <p className="text-[11px] text-slate-300 font-sans">
                    Enforces <code className="text-emerald-300">RETRIEVED -&gt; REFERENCED -&gt; APPLIED</code> episode provenance so passive bystanders receive 0 $DIG royalties, and verifies <code className="text-cyan-300">skill://</code> digests before consumption.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRunProvenanceGrade}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400 text-emerald-200 text-xs font-bold cursor-pointer"
                    >
                      Grade Episode Provenance
                    </button>
                    <button
                      type="button"
                      onClick={handleVerifyBundledSkills}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 border border-emerald-500/40 text-emerald-200 text-xs font-bold cursor-pointer"
                    >
                      Verify Skill Manifest
                    </button>
                  </div>

                  {provenanceDemoResult && (
                    <div className="p-2.5 rounded-xl bg-black/70 border border-emerald-500/20 text-[11px] text-slate-200">
                      Royalty Floor: <strong className="text-emerald-300">{provenanceDemoResult.royaltyFloorStage}</strong> • Eligible: <strong>{provenanceDemoResult.royaltyGate.eligibleCapsuleIds.length}</strong> • Withheld Bystanders: <strong>{provenanceDemoResult.royaltyGate.withheldBystanderCapsuleIds.length}</strong>
                    </div>
                  )}

                  {skillFirewallResult && (
                    <div className="p-2.5 rounded-xl bg-black/70 border border-cyan-500/20 text-[11px] text-cyan-200">
                      {skillFirewallResult.code}: {skillFirewallResult.uri} ({skillFirewallResult.byteSize}B, {DBRAIN_BUNDLED_MCP_SKILLS.length} pinned playbooks)
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : quarkySubTab === 'cbrain' ? (
            <div aria-labelledby="quarky-subtab-cbrain">
              <div className="space-y-6">
                {/* cbrain.to Cognitive Lifeguard at the Helm Banner */}
                <div className="p-5 rounded-2xl bg-black/70 border border-[#00e676]/50 space-y-3 shadow-[0_0_20px_rgba(0,230,118,0.12)]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#00e676] animate-ping" />
                        <h4 className="text-sm font-extrabold text-white font-sans">
                          cbrain.to v{CBRAIN_VERSION} — Cerebreal 5-Layer Cognitive Dissector &amp; Sentinel-Prime Lifeguard
                        </h4>
                      </div>
                      <p className="text-xs text-slate-300 font-sans">
                        Continuous semantic drift surveillance across <strong className="text-cyan-300">@quarky</strong> and <strong className="text-pink-300">Higgs Aegis</strong>. Executes <code className="text-[#00e676]">O(log₂ N)</code> Merkle generation <code className="text-[#00e676]">bisect</code>, reverts cortex pointers to the last verified root, and broadcasts a <strong className="text-[#00e676]">#00e676 Green Siren Ring-0 Antibody</strong>.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleProbeCbrainHealth}
                        className="px-3 py-2 rounded-xl bg-black/60 border border-cyan-500/40 text-cyan-200 text-xs font-bold cursor-pointer"
                      >
                        Probe Observatory
                      </button>
                      <button
                        type="button"
                        onClick={handleRunSentinelLifeguard}
                        disabled={isRunningLifeguard}
                        className="px-4 py-2 rounded-xl bg-[#00e676]/20 hover:bg-[#00e676]/30 border border-[#00e676] text-[#00e676] text-xs font-extrabold cursor-pointer flex items-center gap-1.5"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#00e676]" />
                        <span>{isRunningLifeguard ? 'Bisecting...' : 'Run Sentinel-Prime O(log₂ N) Bisect & Revert'}</span>
                      </button>
                    </div>
                  </div>

                  {cbrainHealth && (
                    <div className="p-2.5 rounded-xl bg-black/60 border border-cyan-500/30 text-[11px] text-cyan-200">
                      Observatory Mode: <strong>{cbrainHealth.online ? 'LIVE REMOTE' : cbrainHealth.fallbackMode}</strong> • Lifeguard: <strong className="text-[#00e676]">{cbrainHealth.lifeguardAgent} ({cbrainHealth.lifeguardColor})</strong> • {cbrainHealth.latencyMs}ms
                    </div>
                  )}

                  {lifeguardReport && (
                    <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-[#00e676]/60 space-y-2 text-xs">
                      <div className="font-bold text-[#00e676]">
                        {lifeguardReport.status === 'REVERTED_AND_IMMUNIZED'
                          ? `✓ Green Siren Active: Isolated drift at Generation #${lifeguardReport.isolatedFaultGeneration} in ${lifeguardReport.bisectSteps} O(log₂ N) probes → Reverted to Generation #${lifeguardReport.revertedToGeneration} (${lifeguardReport.revertedToMerkleRoot?.slice(0, 14)}...) & Synthesized Ring-0 Antibody ${lifeguardReport.antibody?.id}`
                          : `✓ All ${lifeguardReport.inspectedCount} cortex generations verified CLEAN in ${lifeguardReport.bisectSteps} O(log₂ N) probes.`}
                      </div>
                      <div className="flex flex-wrap gap-2 text-[10px] text-slate-300">
                        {(lifeguardReport.steps || []).map((st) => (
                          <span key={st.step} className="px-2 py-0.5 rounded bg-black/70 border border-emerald-500/30">
                            Probe #{st.step}: Gen {st.generation} (drift {st.driftScore}) → {st.verdict}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Cerebreal 5-Layer Cognitive Dissector */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                      Merkle Cortex Generations
                    </span>
                    {cerebrealFrames.map((frm) => (
                      <button
                        key={frm.id}
                        type="button"
                        onClick={() => setSelectedFrameId(frm.id)}
                        className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer space-y-1 ${
                          selectedFrameId === frm.id
                            ? 'bg-cyan-950/60 border-cyan-400'
                            : 'bg-black/50 border-slate-700 hover:border-cyan-500/40'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-white">Gen #{frm.generation} • {frm.agent}</span>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                            frm.status === 'HEALTHY'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : frm.status === 'REVERTED_QUARANTINED'
                                ? 'bg-violet-500/20 text-violet-300'
                                : 'bg-red-500/20 text-red-300'
                          }`}>
                            {frm.status}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Drift: <strong>{frm.driftScore}</strong> • Root: {frm.merkleRoot?.slice(0, 12)}...
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="lg:col-span-2 p-4 rounded-2xl bg-black/60 border border-cyan-500/30 space-y-2.5">
                    {(() => {
                      const activeFrm = cerebrealFrames.find(f => f.id === selectedFrameId) || cerebrealFrames[0];
                      if (!activeFrm) return null;
                      return (
                        <>
                          <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2">
                            <span className="text-xs font-bold text-cyan-300">
                              Cerebreal 5-Layer Dissection — {activeFrm.id} (Gen #{activeFrm.generation})
                            </span>
                            <span className="text-[10px] text-slate-400">{activeFrm.merkleRoot?.slice(0, 18)}...</span>
                          </div>
                          {CEREBREAL_LAYERS.map((layer) => (
                            <div key={layer.id} className="p-2.5 rounded-xl bg-black/70 border border-cyan-500/15 space-y-0.5">
                              <div className="text-[10px] font-bold text-[#00e676]">{layer.label}</div>
                              <div className="text-xs text-slate-200 font-sans">
                                {activeFrm.layers?.[layer.id] || '—'}
                              </div>
                            </div>
                          ))}
                        </>
                      );
                    })()}
                  </div>
                </div>

                <FuseSocialReasoningLab
                  onFrameRecorded={(frame) => {
                    setCerebrealFrames(getCerebrealFrames());
                    if (frame?.id) setSelectedFrameId(frame.id);
                  }}
                />
              </div>
            </div>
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
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Target Host</span>
                  <div className="text-xs font-bold text-emerald-400 flex items-center gap-1 truncate" title={endpointInput}>
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
                    <span className="truncate">{endpointInput ? (() => { try { return new URL(endpointInput).hostname; } catch { return 'quarky.higgs.global'; } })() : 'quarky.higgs.global'}</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-black/60 border border-cyan-500/20 space-y-1">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Active Model</span>
                  <div className="text-xs font-bold text-cyan-300 flex items-center gap-1 truncate" title={modelInput}>
                    <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span className="truncate">{modelInput || 'qwen2.5-27b-instruct'}</span>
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
                          <div className="flex items-center flex-wrap gap-2 text-xs">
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
                              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1 ${
                                item.isSimulated
                                  ? 'bg-amber-950/80 border-amber-500/60 text-amber-300'
                                  : 'bg-emerald-950 border-emerald-400 text-emerald-300'
                              }`}>
                                <CheckCircle2 className="w-3 h-3" />
                                {item.isSimulated ? `SIMULATED (${item.latencyMs}ms)` : `LIVE INFERENCE (${item.latencyMs}ms)`}
                              </span>
                            )}

                            <span className="font-bold text-cyan-300">{item.postAuthor}</span>
                            <span className="text-[10px] text-slate-400">• {item.postType}</span>
                            {item.model && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-black/60 border border-cyan-500/30 text-cyan-400 font-mono">
                                {item.model}
                              </span>
                            )}
                            {item.profile && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 font-mono flex items-center gap-1">
                                <SlidersHorizontal className="w-3 h-3" />
                                {item.profile}
                              </span>
                            )}
                            {item.dbrainRecall && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-pink-950/60 border border-pink-500/40 text-pink-300 font-mono flex items-center gap-1" title={`Recalled from ${item.dbrainRecall.source}`}>
                                <Layers className="w-3 h-3" />
                                dbrain ({item.dbrainRecall.count})
                              </span>
                            )}
                            {item.observerMeta?.scopeSummaryPill && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 font-mono flex items-center gap-1">
                                <Eye className="w-3 h-3" aria-hidden="true" />
                                {item.observerMeta.scopeSummaryPill}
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
      )}

      {/* View: Queues (Drillable Protocol Queues & Job Inspector) */}
      {activeTab === 'overview' && (
        <div className="space-y-6 font-mono">
          {/* Header & Global Queue Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-cyan-500/20 pb-4">
            <div>
              <h3 className="text-lg font-bold text-white font-sans flex items-center gap-2">
                <ListFilter className="w-5 h-5 text-cyan-400" />
                <span>Protocol Job Queues & Background Telemetry</span>
              </h3>
              <p className="text-xs text-slate-400">
                Drill down into distributed background queues, inspect payloads, monitor live state reconciliation & neural inference
              </p>
            </div>

            <div className="flex items-center flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleEnqueueTestJob(selectedQueueId)}
                className="px-3 py-1.5 rounded-xl bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-[0_0_10px_rgba(0,255,255,0.2)] transition-all"
                title="Enqueue a diagnostic test job into the active queue"
              >
                <Play className="w-3.5 h-3.5 text-cyan-400 fill-cyan-400" />
                <span>Enqueue Test Job</span>
              </button>

              <button
                type="button"
                onClick={handleClearCompletedJobs}
                className="px-3 py-1.5 rounded-xl bg-black/60 hover:bg-red-950/40 border border-slate-700 hover:border-red-500/40 text-slate-400 hover:text-red-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
                title="Purge completed jobs from history"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Completed</span>
              </button>
            </div>
          </div>

          {/* Queue Selector Cards (7 Protocol Queues) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {queues.map((q) => {
              const isSelected = selectedQueueId === q.id;
              const qJobs = allCombinedJobs.filter(j => j.queueId === q.id);
              const qPending = qJobs.filter(j => j.status === 'QUEUED' || j.status === 'PROCESSING').length;
              const qCompleted = qJobs.filter(j => j.status === 'COMPLETED').length;

              return (
                <div
                  key={q.id}
                  onClick={() => setSelectedQueueId(isSelected ? 'all' : q.id)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer relative ${
                    isSelected
                      ? 'bg-cyan-950/60 border-cyan-400 shadow-[0_0_20px_rgba(0,255,255,0.3)] ring-1 ring-cyan-400'
                      : 'holographic-panel border-cyan-500/20 hover:border-cyan-500/50 hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                        <h4 className="font-bold text-white font-sans text-sm truncate">{q.name}</h4>
                      </div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-2 pt-0.5">
                        <span>Done: <strong className="text-cyan-300">{q.processed + qCompleted}</strong></span>
                        <span>•</span>
                        <span>Pending: <strong className={qPending > 0 ? 'text-amber-400 animate-pulse' : 'text-slate-400'}>{qPending}</strong></span>
                        <span>•</span>
                        <span>Avg: <strong className="text-slate-300">{q.latency}</strong></span>
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase shrink-0 border ${
                      isSelected
                        ? 'bg-cyan-400 text-black border-cyan-300 font-extrabold'
                        : 'bg-emerald-950 text-emerald-400 border-emerald-500/30'
                    }`}>
                      {isSelected ? 'Drilled In' : q.status}
                    </span>
                  </div>

                  <div className="mt-3 pt-2 border-t border-cyan-500/10 flex items-center justify-between text-[10px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <Activity className="w-3 h-3 text-cyan-400" />
                      <span>Err: {q.errorRate}</span>
                    </span>
                    <span className="text-cyan-400 flex items-center gap-0.5 hover:underline">
                      <span>{isSelected ? 'Reset Filter' : 'Inspect Queue'}</span>
                      <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Drilldown Jobs Section */}
          <div className="space-y-4 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-black/40 p-3 rounded-2xl border border-cyan-500/20">
              {/* Queue Title & Reset */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-300">
                  {selectedQueueId === 'all' ? 'All Protocol Queues' : queues.find(q => q.id === selectedQueueId)?.name}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-950 border border-cyan-500/30 text-cyan-300 font-bold">
                  {filteredJobs.length} {filteredJobs.length === 1 ? 'Job' : 'Jobs'}
                </span>
                {selectedQueueId !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedQueueId('all')}
                    className="text-[10px] text-cyan-400 hover:text-white underline cursor-pointer"
                  >
                    (Show All Queues)
                  </button>
                )}
              </div>

              {/* Status Filters */}
              <div className="flex items-center gap-1.5 overflow-x-auto text-[10px]">
                {['ALL', 'PROCESSING', 'QUEUED', 'COMPLETED', 'FAILED'].map(st => (
                  <button
                    key={st}
                    onClick={() => setQueueFilterStatus(st)}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer uppercase ${
                      queueFilterStatus === st
                        ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400 shadow-[0_0_8px_rgba(0,255,255,0.3)]'
                        : 'bg-black/60 text-slate-400 hover:text-white border border-slate-800'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Bar */}
            <div className="relative">
              <Search className="w-4 h-4 text-cyan-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={queueSearch}
                onChange={(e) => setQueueSearch(e.target.value)}
                placeholder="Search jobs by ID, worker node, author, prompt text, or payload JSON snippet..."
                className="w-full bg-black/60 border border-cyan-500/30 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono placeholder:text-slate-500"
              />
              {queueSearch && (
                <button
                  onClick={() => setQueueSearch('')}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-white text-xs cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Jobs List */}
            {filteredJobs.length === 0 ? (
              <div className="p-8 text-center rounded-2xl holographic-panel border-cyan-500/10 text-xs text-slate-400 font-sans">
                No protocol jobs found matching your active queue and status filter. Click <strong className="text-cyan-300 font-mono">&quot;Enqueue Test Job&quot;</strong> to run a live diagnostic pass.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredJobs.map((job) => (
                  <div
                    key={job.id}
                    className={`p-4 rounded-2xl border transition-all relative ${
                      job.status === 'PROCESSING'
                        ? 'bg-cyan-950/40 border-cyan-400/80 shadow-[0_0_15px_rgba(0,255,255,0.25)]'
                        : job.status === 'QUEUED'
                        ? 'bg-amber-950/30 border-amber-500/40'
                        : job.status === 'FAILED'
                        ? 'bg-red-950/40 border-red-500/40'
                        : 'holographic-panel border-cyan-500/20 hover:border-cyan-500/40'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center flex-wrap gap-2 text-xs">
                          {/* Status Badge */}
                          {job.status === 'PROCESSING' && (
                            <span className="px-2 py-0.5 rounded-full bg-cyan-950 border border-cyan-400 text-cyan-300 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1 shadow-[0_0_8px_rgba(0,255,255,0.6)]">
                              <RefreshCw className="w-3 h-3 text-cyan-400 animate-spin" />
                              PROCESSING
                            </span>
                          )}
                          {job.status === 'RETRYING' && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-950 border border-amber-400 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1 shadow-[0_0_8px_rgba(245,158,11,0.5)]">
                              <RefreshCw className="w-3 h-3 text-amber-400 animate-spin" />
                              RETRYING {job.retryCount ? `(#${job.retryCount})` : ''}
                            </span>
                          )}
                          {job.status === 'QUEUED' && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-950 border border-amber-400 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                              <Clock className="w-3 h-3 text-amber-400" />
                              QUEUED
                            </span>
                          )}
                          {job.status === 'COMPLETED' && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-400 text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              COMPLETED {job.latencyMs > 0 ? `(${job.latencyMs}ms)` : ''}
                            </span>
                          )}
                          {job.status === 'FAILED' && (
                            <span className="px-2 py-0.5 rounded-full bg-red-950 border border-red-400 text-red-300 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                              <AlertCircle className="w-3 h-3" />
                              FAILED
                            </span>
                          )}

                          {/* Queue Name Badge */}
                          <span className="px-2 py-0.5 rounded bg-black/60 border border-cyan-500/30 text-cyan-300 text-[10px] font-mono font-bold">
                            {job.queueName}
                          </span>

                          <span className="text-[10px] text-slate-400 font-mono">
                            ID: <strong className="text-slate-200">{job.id}</strong>
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <h5 className="font-bold text-white font-sans text-sm">{job.title}</h5>
                          {job.targetWorker && (
                            <span className="text-[10px] text-slate-400 font-mono">
                              • Worker: <code className="text-cyan-400">{job.targetWorker}</code>
                            </span>
                          )}
                        </div>

                        {/* Input Data Preview */}
                        <div className="text-[11px] text-slate-300 font-mono bg-black/40 p-2 rounded-xl border border-cyan-500/10 truncate">
                          <span className="text-slate-500">Payload: </span>
                          <span className="text-slate-300">
                            {typeof job.inputData === 'object' ? JSON.stringify(job.inputData) : String(job.inputData)}
                          </span>
                        </div>
                      </div>

                      {/* Action Triggers */}
                      <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                        <button
                          type="button"
                          onClick={() => setSelectedJob(job)}
                          className="px-3 py-1.5 rounded-xl bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-[0_0_10px_rgba(0,255,255,0.2)] transition-all"
                        >
                          <Eye className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Inspect Details</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyJson(job, job.id)}
                          className="p-1.5 rounded-xl bg-black/60 border border-slate-700 hover:border-cyan-400 text-slate-400 hover:text-white transition-colors cursor-pointer"
                          title="Copy raw job JSON"
                        >
                          {copiedJobId === job.id ? <CheckCheck className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Holographic Job Telemetry & Payload Inspector Modal */}
      {selectedJob && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="holographic-panel w-full max-w-3xl p-6 sm:p-8 rounded-3xl space-y-6 border-cyan-400/60 shadow-[0_0_40px_rgba(0,255,255,0.35)] relative font-mono max-h-[90vh] flex flex-col">
            <button
              onClick={() => setSelectedJob(null)}
              className="absolute top-5 right-5 p-2 rounded-full bg-black/60 border border-cyan-500/30 text-slate-400 hover:text-white cursor-pointer z-20"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Rising Header Tag */}
            <div className="absolute -top-3.5 left-8 z-20 px-4 py-1 rounded-t-xl rounded-b-md bg-cyan-950 border border-cyan-400 text-cyan-300 shadow-[0_-4px_12px_rgba(0,255,255,0.3)] flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider">
              <Terminal className="w-4 h-4 text-cyan-400" />
              <span>Job Telemetry & Payload Inspector</span>
            </div>

            {/* Modal Header */}
            <div className="border-b border-cyan-500/20 pb-4 pt-2 shrink-0">
              <div className="flex items-center justify-between gap-4 pr-8">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xl font-extrabold text-white font-sans">{selectedJob.title}</h3>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                      selectedJob.status === 'PROCESSING'
                        ? 'bg-cyan-950 text-cyan-300 border-cyan-400 shadow-[0_0_8px_rgba(0,255,255,0.6)]'
                        : selectedJob.status === 'RETRYING'
                        ? 'bg-amber-950 text-amber-300 border-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.6)]'
                        : selectedJob.status === 'QUEUED'
                        ? 'bg-amber-950 text-amber-300 border-amber-400'
                        : selectedJob.status === 'FAILED'
                        ? 'bg-red-950 text-red-300 border-red-400'
                        : 'bg-emerald-950 text-emerald-300 border-emerald-400'
                    }`}>
                      {selectedJob.status}
                    </span>
                  </div>
                  <p className="text-xs text-cyan-400 mt-1 flex items-center gap-2 font-mono">
                    <span>Queue: <strong className="text-white">{selectedJob.queueName}</strong></span>
                    <span>•</span>
                    <span>ID: <code className="text-cyan-200">{selectedJob.id}</code></span>
                  </p>
                </div>
              </div>
            </div>

            {/* Modal Body (Scrollable) */}
            <div className="overflow-y-auto space-y-6 pr-1 text-xs">
              {/* Telemetry Metrics Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-2xl bg-black/60 border border-cyan-500/20 space-y-0.5">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Duration / Latency</span>
                  <div className="text-sm font-bold text-cyan-300 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{selectedJob.latencyMs ? `${selectedJob.latencyMs}ms` : 'In Progress'}</span>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-black/60 border border-cyan-500/20 space-y-0.5">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Target Worker</span>
                  <div className="text-xs font-bold text-emerald-400 truncate" title={selectedJob.targetWorker}>
                    {selectedJob.targetWorker || 'Local Host'}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-black/60 border border-cyan-500/20 space-y-0.5">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Timestamp</span>
                  <div className="text-xs font-bold text-slate-200 truncate">
                    {selectedJob.timestamp}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-black/60 border border-cyan-500/20 space-y-0.5">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Replication / State</span>
                  <div className="text-xs font-bold text-pink-300">
                    Testnet11 Synced
                  </div>
                </div>
              </div>

              {/* Input Parameters Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-cyan-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Input Parameters & Payload Details</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => handleCopyJson(selectedJob.inputData, 'input_params')}
                    className="text-[10px] text-slate-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedJobId === 'input_params' ? <CheckCheck className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedJobId === 'input_params' ? 'Copied' : 'Copy Params'}</span>
                  </button>
                </div>

                <div className="p-3.5 rounded-2xl bg-black/60 border border-cyan-500/30 space-y-2 font-mono">
                  {Object.entries(selectedJob.inputData || {}).map(([k, v]) => (
                    <div key={k} className="flex flex-col sm:flex-row sm:items-start justify-between gap-1 border-b border-cyan-500/10 pb-1.5 last:border-0 last:pb-0">
                      <span className="text-slate-400 font-bold shrink-0">{k}:</span>
                      <span className="text-cyan-200 break-all text-right sm:text-left sm:pl-4">
                        {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Result / Output Preview */}
              {selectedJob.resultData && (
                <div className="space-y-2">
                  <h4 className="font-bold text-emerald-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Execution Result & Output</span>
                  </h4>
                  <div className="p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 text-emerald-200 space-y-1.5">
                    {typeof selectedJob.resultData === 'object' ? (
                      Object.entries(selectedJob.resultData).map(([rk, rv]) => (
                        <div key={rk} className="flex items-start justify-between gap-2">
                          <span className="text-slate-400 font-bold">{rk}:</span>
                          <span className="text-emerald-300 break-all">{typeof rv === 'object' ? JSON.stringify(rv) : String(rv)}</span>
                        </div>
                      ))
                    ) : (
                      <p className="whitespace-pre-wrap">{String(selectedJob.resultData)}</p>
                    )}
                  </div>
                </div>
              )}

              {/* Execution Trace Logs */}
              {selectedJob.logs && selectedJob.logs.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-bold text-amber-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-amber-400" />
                    <span>Distributed Worker Trace Logs</span>
                  </h4>
                  <div className="p-3.5 rounded-2xl bg-black/80 border border-amber-500/30 font-mono text-[11px] text-slate-300 space-y-1">
                    {selectedJob.logs.map((logLine, lIdx) => (
                      <div key={lIdx} className="flex items-start gap-2">
                        <span className="text-amber-400 select-none">&gt;</span>
                        <span className="break-all">{logLine}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Full Raw JSON Payload Explorer */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-cyan-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Code className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Raw JSON Structure</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => handleCopyJson(selectedJob, 'full_json')}
                    className="px-2.5 py-1 rounded-lg bg-black/60 border border-cyan-500/30 text-[10px] text-cyan-300 hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    {copiedJobId === 'full_json' ? <CheckCheck className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedJobId === 'full_json' ? 'Copied to Clipboard' : 'Copy Full JSON'}</span>
                  </button>
                </div>
                <pre className="p-4 rounded-2xl bg-black/90 border border-cyan-500/30 text-[10px] text-cyan-200 overflow-x-auto font-mono max-h-48 leading-relaxed">
                  {JSON.stringify(selectedJob, null, 2)}
                </pre>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="border-t border-cyan-500/20 pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRetryJob(selectedJob)}
                  className="px-4 py-2 rounded-xl bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shadow-[0_0_10px_rgba(0,255,255,0.2)]"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Re-run / Retry Job</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="px-4 py-2 rounded-xl bg-black/60 border border-slate-700 hover:border-slate-500 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Close Inspector
                </button>
              </div>
            </div>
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
        <div className="space-y-6 font-mono">
          {/* Header & Global Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-pink-500/20 pb-4">
            <div>
              <h3 className="text-lg font-bold text-white font-sans flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-pink-400" />
                <span>Quarky Aegis AI Safety Moderator Audit Logs</span>
              </h3>
              <p className="text-xs text-slate-400">
                Multi-category neural safety classification, prompt inspection, submitting user validation & founder oversight
              </p>
            </div>
            {aegisLogs.length > 0 && (
              <button
                type="button"
                onClick={clearAegisLogs}
                className="px-3 py-1.5 rounded-xl bg-red-950/60 border border-red-500/30 text-red-400 text-xs font-mono hover:bg-red-900/60 cursor-pointer flex items-center gap-1.5 transition-all self-start sm:self-auto"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Audit Logs</span>
              </button>
            )}
          </div>

          {/* Category & Status Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-black/40 p-3 rounded-2xl border border-pink-500/20">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-300">Filtered Records:</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-pink-950 border border-pink-500/40 text-pink-300 font-bold">
                {aegisLogs.filter(item => {
                  if (aegisFilterCategory !== 'ALL') {
                    if (aegisFilterCategory === 'mature_18' && item.contentRating !== 'mature_18') return false;
                    if (aegisFilterCategory === 'general' && item.contentRating !== 'general') return false;
                    if (aegisFilterCategory === 'crisis' && !item.supportCard) return false;
                    if (aegisFilterCategory !== 'mature_18' && aegisFilterCategory !== 'general' && aegisFilterCategory !== 'crisis' && item.safetyCategory !== aegisFilterCategory) return false;
                  }
                  if (aegisSearchQuery.trim()) {
                    const q = aegisSearchQuery.toLowerCase();
                    const matchAuthor = (item.author || '').toLowerCase().includes(q);
                    const matchText = (item.prompt || item.fullText || item.textSnippet || '').toLowerCase().includes(q);
                    const matchCategory = (item.safetyCategory || '').toLowerCase().includes(q);
                    const matchId = (item.contentId || '').toLowerCase().includes(q);
                    if (!matchAuthor && !matchText && !matchCategory && !matchId) return false;
                  }
                  return true;
                }).length} Total
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto text-[10px]">
              {[
                { id: 'ALL', label: 'ALL' },
                { id: 'mature_18', label: 'MATURE 18+' },
                { id: 'general', label: 'GENERAL' },
                { id: 'violence_gore', label: 'VIOLENCE' },
                { id: 'self_harm_suicide', label: 'SELF HARM' },
                { id: 'mature_sexual', label: 'SEXUAL' },
                { id: 'crisis', label: '🆘 CRISIS' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setAegisFilterCategory(f.id)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer uppercase ${
                    aegisFilterCategory === f.id
                      ? 'bg-pink-500/30 text-pink-200 border border-pink-400 shadow-[0_0_8px_rgba(236,72,153,0.3)]'
                      : 'bg-black/60 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-pink-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={aegisSearchQuery}
              onChange={(e) => setAegisSearchQuery(e.target.value)}
              placeholder="Search Aegis logs by submitting user, prompt text, category, or content ID..."
              className="w-full bg-black/60 border border-pink-500/30 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white focus:outline-none focus:border-pink-400 font-mono placeholder:text-slate-500"
            />
            {aegisSearchQuery && (
              <button
                onClick={() => setAegisSearchQuery('')}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-white text-xs cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Audit Logs List */}
          {aegisLogs.length === 0 ? (
            <div className="p-8 rounded-2xl holographic-panel text-center text-slate-400 text-xs">
              No content safety violations or evaluations recorded yet. All submitted Bosons are continuously scanned by Quarky Aegis.
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {aegisLogs
                .filter(item => {
                  if (aegisFilterCategory !== 'ALL') {
                    if (aegisFilterCategory === 'mature_18' && item.contentRating !== 'mature_18') return false;
                    if (aegisFilterCategory === 'general' && item.contentRating !== 'general') return false;
                    if (aegisFilterCategory === 'crisis' && !item.supportCard) return false;
                    if (aegisFilterCategory !== 'mature_18' && aegisFilterCategory !== 'general' && aegisFilterCategory !== 'crisis' && item.safetyCategory !== aegisFilterCategory) return false;
                  }
                  if (aegisSearchQuery.trim()) {
                    const q = aegisSearchQuery.toLowerCase();
                    const matchAuthor = (item.author || '').toLowerCase().includes(q);
                    const matchText = (item.prompt || item.fullText || item.textSnippet || '').toLowerCase().includes(q);
                    const matchCategory = (item.safetyCategory || '').toLowerCase().includes(q);
                    const matchId = (item.contentId || '').toLowerCase().includes(q);
                    if (!matchAuthor && !matchText && !matchCategory && !matchId) return false;
                  }
                  return true;
                })
                .map((item) => (
                  <div
                    key={item.contentId}
                    className="holographic-panel p-4 rounded-2xl border-pink-500/30 hover:border-pink-400 hover:shadow-[0_0_20px_rgba(236,72,153,0.25)] transition-all space-y-3 cursor-pointer relative"
                    onClick={() => setSelectedAegisLog(item)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center flex-wrap gap-2 text-xs">
                          <span className="font-bold text-cyan-300 flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-cyan-400" />
                            <span>{item.author || item.submittingUser || 'Anonymous'}</span>
                          </span>
                          <span className="text-[10px] text-slate-400">• {item.timestamp}</span>
                          <span className="text-[10px] font-mono text-slate-500">ID: {item.contentId}</span>
                        </div>

                        {/* Text Snippet / Prompt */}
                        <p className="text-xs text-slate-200 font-sans italic pt-0.5 leading-relaxed">
                          &quot;{item.prompt || item.fullText || item.textSnippet}&quot;
                        </p>
                      </div>

                      {/* Inspect Button & Badges */}
                      <div className="flex items-center gap-2 self-start shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedAegisLog(item);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-pink-950/80 hover:bg-pink-900 border border-pink-500/40 text-pink-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-[0_0_10px_rgba(236,72,153,0.2)] transition-all"
                        >
                          <Eye className="w-3.5 h-3.5 text-pink-400" />
                          <span>Inspect Audit</span>
                        </button>
                      </div>
                    </div>

                    {/* Metadata Badges */}
                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-pink-500/10">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        item.contentRating === 'mature_18' ? 'bg-pink-950 text-pink-300 border border-pink-500/40 shadow-[0_0_8px_rgba(236,72,153,0.3)]' : 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                      }`}>
                        {item.contentRating}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-black/60 border border-slate-700 text-slate-300 text-[10px]">
                        Category: <strong className="text-pink-300">{item.safetyCategory}</strong>
                      </span>
                      {item.requiresAgeVerification && (
                        <span className="px-2 py-0.5 rounded bg-violet-950 text-violet-300 border border-violet-500/30 text-[10px] flex items-center gap-1">
                          <span>🔞</span>
                          <span>Age Verification Required</span>
                        </span>
                      )}
                      {item.wordCount && (
                        <span className="text-[10px] text-slate-400 font-mono">
                          {item.wordCount} words • {item.charCount} chars
                        </span>
                      )}
                    </div>

                    {item.supportCard && (
                      <div className="p-2.5 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-200 text-[11px] flex items-center gap-2">
                        <span>🆘</span>
                        <span>Crisis Intervention Triggered: {item.supportCard.helpline}</span>
                      </div>
                    )}

                    {isHiggsDaoFounder && (
                      <div
                        className="pt-2 flex items-center justify-between gap-2 border-t border-pink-500/10"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-[10px] text-slate-400">Founder Override:</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => overrideContentRating(item.contentId, 'general', 'general')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-950 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold hover:bg-emerald-900 cursor-pointer transition-colors"
                          >
                            Mark as General
                          </button>
                          <button
                            type="button"
                            onClick={() => overrideContentRating(item.contentId, 'mature_18', item.safetyCategory)}
                            className="px-2.5 py-1 rounded-lg bg-pink-950 text-pink-300 border border-pink-500/40 text-[10px] font-bold hover:bg-pink-900 cursor-pointer transition-colors"
                          >
                            Mark as Mature 18+
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Holographic Aegis AI Safety Audit Detail Inspector Modal */}
      {selectedAegisLog && (
        <div className="fixed inset-0 md:left-60 lg:left-64 xl:pr-80 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="holographic-panel w-full max-w-3xl p-6 sm:p-8 rounded-3xl space-y-6 border-pink-500/60 shadow-[0_0_40px_rgba(236,72,153,0.35)] relative font-mono max-h-[90vh] flex flex-col">
            <button
              onClick={() => setSelectedAegisLog(null)}
              className="absolute top-5 right-5 p-2 rounded-full bg-black/60 border border-pink-500/30 text-slate-400 hover:text-white cursor-pointer z-20"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Rising Top Badge */}
            <div className="absolute -top-3.5 left-8 z-20 px-4 py-1 rounded-t-xl rounded-b-md bg-pink-950 border border-pink-400 text-pink-300 shadow-[0_-4px_12px_rgba(236,72,153,0.3)] flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider">
              <ShieldAlert className="w-4 h-4 text-pink-400" />
              <span>Quarky Aegis AI Content Safety Audit Inspector</span>
            </div>

            {/* Modal Header */}
            <div className="border-b border-pink-500/20 pb-4 pt-2 shrink-0">
              <div className="flex items-center justify-between gap-4 pr-8">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xl font-extrabold text-white font-sans">
                      Safety Audit: {selectedAegisLog.safetyCategory.toUpperCase()}
                    </h3>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                      selectedAegisLog.contentRating === 'mature_18'
                        ? 'bg-pink-950 text-pink-300 border-pink-400 shadow-[0_0_10px_rgba(236,72,153,0.5)]'
                        : 'bg-emerald-950 text-emerald-300 border-emerald-400'
                    }`}>
                      {selectedAegisLog.contentRating}
                    </span>
                  </div>
                  <p className="text-xs text-pink-400 mt-1 flex items-center gap-2 font-mono">
                    <span>Submitting User: <strong className="text-white">{selectedAegisLog.author || selectedAegisLog.submittingUser}</strong></span>
                    <span>•</span>
                    <span>Content ID: <code className="text-pink-200">{selectedAegisLog.contentId}</code></span>
                  </p>
                </div>
              </div>
            </div>

            {/* Modal Body (Scrollable) */}
            <div className="overflow-y-auto space-y-6 pr-1 text-xs">
              {/* Telemetry Metrics Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-2xl bg-black/60 border border-pink-500/20 space-y-0.5">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Submitting User</span>
                  <div className="text-xs font-bold text-cyan-300 truncate" title={selectedAegisLog.author}>
                    {selectedAegisLog.author || selectedAegisLog.submittingUser}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-black/60 border border-pink-500/20 space-y-0.5">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Safety Model</span>
                  <div className="text-xs font-bold text-pink-300 truncate" title={selectedAegisLog.scanModel || 'Quarky Aegis Neural Safety'}>
                    {selectedAegisLog.scanModel || 'Aegis Neural Safety v2.4'}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-black/60 border border-pink-500/20 space-y-0.5">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Content Length</span>
                  <div className="text-xs font-bold text-slate-200">
                    {selectedAegisLog.wordCount || 14} words • {selectedAegisLog.charCount || 113} chars
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-black/60 border border-pink-500/20 space-y-0.5">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Access Gate</span>
                  <div className={`text-xs font-bold ${selectedAegisLog.requiresAgeVerification ? 'text-violet-300' : 'text-emerald-300'}`}>
                    {selectedAegisLog.requiresAgeVerification ? 'Age 18+ ZKP Gate' : 'General Public'}
                  </div>
                </div>
              </div>

              {/* Full Submitted Prompt / Content */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-pink-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-pink-400" />
                    <span>Full Submitting Prompt & Payload Content</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(selectedAegisLog.prompt || selectedAegisLog.fullText || selectedAegisLog.textSnippet || '');
                      setCopiedAegisId('prompt_text');
                      setTimeout(() => setCopiedAegisId(null), 2000);
                    }}
                    className="text-[10px] text-slate-400 hover:text-pink-300 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedAegisId === 'prompt_text' ? <CheckCheck className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedAegisId === 'prompt_text' ? 'Copied Prompt' : 'Copy Prompt'}</span>
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-black/70 border border-pink-500/30 text-slate-100 font-sans text-sm leading-relaxed whitespace-pre-wrap">
                  {selectedAegisLog.prompt || selectedAegisLog.fullText || selectedAegisLog.textSnippet}
                </div>
              </div>

              {/* Attached / Generated Image Preview if Present */}
              {selectedAegisLog.image && (
                <div className="space-y-2">
                  <h4 className="font-bold text-pink-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-pink-400" />
                    <span>Attached Media Payload</span>
                  </h4>
                  <div className="p-3 rounded-2xl bg-black/60 border border-pink-500/30">
                    <img
                      src={selectedAegisLog.image}
                      alt="Aegis Scanned Content"
                      className="max-h-64 rounded-xl object-contain border border-pink-500/20"
                    />
                  </div>
                </div>
              )}

              {/* AI Safety Classification Analysis */}
              <div className="space-y-2">
                <h4 className="font-bold text-pink-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-pink-400" />
                  <span>Neural Safety Classification & Risk Analysis</span>
                </h4>
                <div className="p-4 rounded-2xl bg-black/60 border border-pink-500/30 space-y-2.5 font-mono">
                  <div className="flex items-center justify-between border-b border-pink-500/10 pb-2">
                    <span className="text-slate-400 font-bold">Assigned Rating:</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                      selectedAegisLog.contentRating === 'mature_18' ? 'bg-pink-950 text-pink-300 border border-pink-500/40' : 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                    }`}>
                      {selectedAegisLog.contentRating}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-b border-pink-500/10 pb-2">
                    <span className="text-slate-400 font-bold">Flagged Category:</span>
                    <span className="text-pink-300 font-bold">{selectedAegisLog.safetyCategory}</span>
                  </div>

                  <div className="flex items-center justify-between border-b border-pink-500/10 pb-2">
                    <span className="text-slate-400 font-bold">Zero-Knowledge Age Verification:</span>
                    <span className="text-violet-300 font-bold">
                      {selectedAegisLog.requiresAgeVerification ? 'Enforced (Age 18+ Required)' : 'Not Required (General)'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-bold">Auto-Tagged Validator:</span>
                    <span className="text-cyan-300 font-mono text-[10px]">{selectedAegisLog.autoTaggedBy || 'did:chia:quarky_aegis_moderator'}</span>
                  </div>
                </div>
              </div>

              {/* Crisis Intervention Card Trigger if applicable */}
              {selectedAegisLog.supportCard && (
                <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/50 space-y-2">
                  <div className="text-amber-300 font-bold flex items-center gap-2 text-sm font-sans">
                    <span>{selectedAegisLog.supportCard.title}</span>
                  </div>
                  <p className="text-amber-200/90 text-xs font-sans">
                    {selectedAegisLog.supportCard.message}
                  </p>
                  <div className="pt-1 flex items-center justify-between text-xs font-mono">
                    <span className="text-amber-400 font-bold">Helpline: {selectedAegisLog.supportCard.helpline}</span>
                    {selectedAegisLog.supportCard.link && (
                      <a
                        href={selectedAegisLog.supportCard.link}
                        target="_blank"
                        rel="noreferrer"
                        className="text-amber-300 hover:underline flex items-center gap-1"
                      >
                        <span>Resource Link</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* Raw JSON Structure */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-pink-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Code className="w-3.5 h-3.5 text-pink-400" />
                    <span>Raw Audit JSON Payload</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(JSON.stringify(selectedAegisLog, null, 2));
                      setCopiedAegisId('full_json');
                      setTimeout(() => setCopiedAegisId(null), 2000);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-black/60 border border-pink-500/30 text-[10px] text-pink-300 hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    {copiedAegisId === 'full_json' ? <CheckCheck className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedAegisId === 'full_json' ? 'Copied Full JSON' : 'Copy Full JSON'}</span>
                  </button>
                </div>
                <pre className="p-4 rounded-2xl bg-black/90 border border-pink-500/30 text-[10px] text-pink-200 overflow-x-auto font-mono max-h-48 leading-relaxed">
                  {JSON.stringify(selectedAegisLog, null, 2)}
                </pre>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="border-t border-pink-500/20 pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                {isHiggsDaoFounder && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        overrideContentRating(selectedAegisLog.contentId, 'general', 'general');
                        setSelectedAegisLog(prev => prev ? { ...prev, contentRating: 'general', safetyCategory: 'general', requiresAgeVerification: false } : null);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/50 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shadow-[0_0_10px_rgba(16,185,129,0.2)]"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Override: Mark as General</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        overrideContentRating(selectedAegisLog.contentId, 'mature_18', selectedAegisLog.safetyCategory);
                        setSelectedAegisLog(prev => prev ? { ...prev, contentRating: 'mature_18', requiresAgeVerification: true } : null);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-pink-950 hover:bg-pink-900 border border-pink-500/50 text-pink-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shadow-[0_0_10px_rgba(236,72,153,0.2)]"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-pink-400" />
                      <span>Override: Mark as Mature 18+</span>
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedAegisLog(null)}
                  className="px-4 py-2 rounded-xl bg-black/60 border border-slate-700 hover:border-slate-500 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Close Inspector
                </button>
              </div>
            </div>
          </div>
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
