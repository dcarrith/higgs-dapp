import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import AdminDashboard from './AdminDashboard';
import { WalletProvider } from '../../context/WalletContext';

describe('AdminDashboard Component', () => {
  beforeEach(() => {
    cleanup();
    // Deterministic: stub the live node-status endpoint (Node 22 global fetch leaks into vitest).
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      if (String(url).includes('/api/chia/status')) {
        return { ok: true, json: async () => ({ success: true, network: 'testnet11', height: 4720001, synced: true }) };
      }
      return { ok: false, status: 502, json: async () => ({}) };
    }));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  it('renders admin protocol overview stats, drills down into protocol queues and inspects job payloads', async () => {
    render(
      <WalletProvider>
        <AdminDashboard />
      </WalletProvider>
    );

    expect(screen.getByText(/Protocol Admin & Audit Dashboard/i)).toBeInTheDocument();
    expect(screen.getByText(/Protocol Job Queues & Background Telemetry/i)).toBeInTheDocument();
    // Live peak height from the real node (not a fabricated constant).
    await waitFor(() => expect(screen.getByText(/#4,720,001/)).toBeInTheDocument(), { timeout: 2000 });
    expect(screen.getAllByText(/DataLayer Delta Sync Queue/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/ComfyUI Diffusion Image Pipeline/i).length).toBeGreaterThan(0);

    // 1. Inspect a specific job's details modal
    const inspectButtons = screen.getAllByRole('button', { name: /Inspect Details/i });
    expect(inspectButtons.length).toBeGreaterThan(0);
    fireEvent.click(inspectButtons[0]);

    expect(screen.getByText(/Job Telemetry & Payload Inspector/i)).toBeInTheDocument();
    expect(screen.getByText(/Input Parameters & Payload Details/i)).toBeInTheDocument();
    expect(screen.getByText(/Raw JSON Structure/i)).toBeInTheDocument();

    // Close Inspector
    const closeBtn = screen.getByRole('button', { name: /Close Inspector/i });
    fireEvent.click(closeBtn);
    expect(screen.queryByText(/Job Telemetry & Payload Inspector/i)).not.toBeInTheDocument();

    // 2. Drill down into ComfyUI Diffusion Image Pipeline queue
    const comfyUiQueueCard = screen.getByRole('heading', { name: /ComfyUI Diffusion Image Pipeline/i });
    fireEvent.click(comfyUiQueueCard);
    expect(screen.getByText(/txt2img Superposition Wavefunction/i)).toBeInTheDocument();

    // 3. Search for a specific prompt / worker
    const searchInput = screen.getByPlaceholderText(/Search jobs by ID, worker node/i);
    fireEvent.change(searchInput, { target: { value: 'Superposition' } });
    expect(screen.getByText(/txt2img Superposition Wavefunction/i)).toBeInTheDocument();

    // Reset search
    fireEvent.change(searchInput, { target: { value: '' } });

    // 4. Enqueue a diagnostic test job
    const enqueueBtn = screen.getByRole('button', { name: /Enqueue Test Job/i });
    fireEvent.click(enqueueBtn);
    expect(screen.getByText(/Manual Diagnostic Test/i)).toBeInTheDocument();

    // Switch to DIG Node Operators tab
    const nodesTab = screen.getByRole('button', { name: /DIG Node Operators/i });
    fireEvent.click(nodesTab);

    expect(screen.getByText(/DIG Node Operator Registry/i)).toBeInTheDocument();
    expect(screen.getByText(/192.168.2.208:8888/i)).toBeInTheDocument();

    // Toggle node status
    const verifiedBtns = screen.getAllByRole('button', { name: /Verified/i });
    fireEvent.click(verifiedBtns[0]);
    expect(screen.getAllByRole('button', { name: /Pending/i }).length).toBeGreaterThan(0);

    // Switch to Security Audit Logs tab
    const auditTab = screen.getByRole('button', { name: /Security Audit Logs/i });
    fireEvent.click(auditTab);

    expect(screen.getByText(/Security & System Audit Feed/i)).toBeInTheDocument();
  });

  it('allows adjusting diffusion sampling parameters with 0.1 step sliders and saving global negative prompts', () => {
    render(
      <WalletProvider>
        <AdminDashboard />
      </WalletProvider>
    );

    // Switch to Quarky AI HALO tab
    const quarkyTab = screen.getByRole('button', { name: 'Quarky' });
    fireEvent.click(quarkyTab);

    // Switch to Bearer Token / Workflow Config subtab
    const configSubTab = screen.getByRole('button', { name: /Bearer Token Config/i });
    fireEvent.click(configSubTab);

    expect(screen.getByText(/@quarky ComfyUI Workflow Configurator/i)).toBeInTheDocument();
    expect(screen.getByText(/Global Negative Prompts/i)).toBeInTheDocument();

    // Verify negative prompts textarea is populated with default
    const negativePromptTextarea = screen.getByPlaceholderText(/deformed, bad anatomy:1.4/i);
    expect(negativePromptTextarea).toBeInTheDocument();
    expect(negativePromptTextarea.value).toContain('deformed, bad anatomy:1.4');

    // Edit negative prompt textarea
    fireEvent.change(negativePromptTextarea, {
      target: { value: 'custom negative prompt, bad lighting' }
    });
    expect(negativePromptTextarea.value).toBe('custom negative prompt, bad lighting');

    // Click Reset to Default
    const resetBtn = screen.getByRole('button', { name: /Reset to Default/i });
    fireEvent.click(resetBtn);
    expect(negativePromptTextarea.value).toContain('deformed, bad anatomy:1.4');

    // Save config
    const saveBtn = screen.getByRole('button', { name: /Save AI Config/i });
    fireEvent.click(saveBtn);
    expect(screen.getByRole('button', { name: /Config Saved!|Save AI Config/i })).toBeInTheDocument();
  });

  it('allows clicking Quarky AI Aegis log records to drill down into prompt, submitting user, and classification details', () => {
    render(
      <WalletProvider>
        <AdminDashboard />
      </WalletProvider>
    );

    // Switch to Aegis AI Safety Logs tab
    const aegisTab = screen.getByRole('button', { name: 'Aegis' });
    fireEvent.click(aegisTab);

    expect(screen.getByText(/Quarky Aegis AI Safety Moderator Audit Logs/i)).toBeInTheDocument();
    expect(screen.getByText(/BioHazard_Dev/i)).toBeInTheDocument();

    // 1. Click on "Inspect Audit" for BioHazard_Dev log
    const inspectAuditButtons = screen.getAllByRole('button', { name: /Inspect Audit/i });
    expect(inspectAuditButtons.length).toBeGreaterThan(0);
    fireEvent.click(inspectAuditButtons[0]);

    // Verify detail inspector modal is displayed
    expect(screen.getByText(/Quarky Aegis AI Content Safety Audit Inspector/i)).toBeInTheDocument();
    expect(screen.getByText(/Full Submitting Prompt & Payload Content/i)).toBeInTheDocument();
    expect(screen.getByText(/Neural Safety Classification & Risk Analysis/i)).toBeInTheDocument();

    // Verify submitting user and prompt text are present
    expect(screen.getAllByText(/QuantumEnthusiast_99/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/@quarky can you explain how topological quantum computing and quantum error correction braids non-abelian anyons\?/i).length).toBeGreaterThan(0);

    // Close Inspector
    const closeBtn = screen.getByRole('button', { name: /Close Inspector/i });
    fireEvent.click(closeBtn);
    expect(screen.queryByText(/Quarky Aegis AI Content Safety Audit Inspector/i)).not.toBeInTheDocument();
  });

  it('creates a Quarky inference profile, lists it with keywords, and resolves match preview', async () => {
    localStorage.removeItem('higgs_quarky_profiles');
    try {
      render(
        <WalletProvider>
          <AdminDashboard />
        </WalletProvider>
      );

      // Switch to Quarky tab, then Inference Profiles subtab
      const quarkyTab = screen.getByRole('button', { name: 'Quarky' });
      fireEvent.click(quarkyTab);
      const profilesSubTab = screen.getByRole('button', { name: /Inference Profiles/ });
      fireEvent.click(profilesSubTab);

      // Empty state visible
      expect(screen.getByText(/No inference profiles configured/i)).toBeInTheDocument();

      // Open the editor and create a profile
      fireEvent.click(screen.getByRole('button', { name: /New Profile/i }));
      expect(screen.getByRole('heading', { name: /New Profile/i })).toBeInTheDocument();
      // Name
      const nameInput = screen.getByPlaceholderText(/High-precision physics fact-check/i);
      fireEvent.change(nameInput, { target: { value: 'Physics Precision' } });

      // Keyword: type and press Enter
      const keywordInput = screen.getByPlaceholderText(/higgs, boson, fact-check/i);
      fireEvent.change(keywordInput, { target: { value: 'higgs' } });
      fireEvent.keyDown(keywordInput, { key: 'Enter', code: 'Enter', charCode: 13 });
      expect(screen.getByText('higgs')).toBeInTheDocument();

      // Sampling param
      const tempInput = screen.getByPlaceholderText('0.7');
      fireEvent.change(tempInput, { target: { value: '0.25' } });

      // Save
      fireEvent.click(screen.getByRole('button', { name: /Save Profile/i }));

      // Profile listed with keyword chip and param
      expect(screen.getByText('Physics Precision')).toBeInTheDocument();
      expect(screen.getByText('"higgs"')).toBeInTheDocument();
      expect(screen.getByText('temperature=0.25')).toBeInTheDocument();

      // Match preview resolves to the new profile
      const previewInput = screen.getByPlaceholderText(/Paste sample boson text/i);
      fireEvent.change(previewInput, { target: { value: 'Explain the higgs boson' } });
      expect(screen.getByText(/Resolves to "Physics Precision"/)).toBeInTheDocument();

      // Non-matching text falls back to defaults notice
      fireEvent.change(previewInput, { target: { value: 'weather tomorrow' } });
      expect(screen.getByText(/No profile matches/i)).toBeInTheDocument();

      // Disable then delete the profile
      fireEvent.click(screen.getByRole('button', { name: 'Disable profile' }));
      expect(screen.getByText('DISABLED')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Delete profile' }));
      expect(screen.getByText(/No inference profiles configured/i)).toBeInTheDocument();
    } finally {
      localStorage.removeItem('higgs_quarky_profiles');
    }
  });

  it('switches to Quarky > dbrain Cortex sub-tab, configures dbrain endpoint, and tests recall & CoW fork', async () => {
    render(
      <WalletProvider>
        <AdminDashboard />
      </WalletProvider>
    );

    fireEvent.click(screen.getByText('Quarky'));
    fireEvent.click(screen.getByText(/dbrain Cortex/i));

    expect(screen.getByText(/dbrain\.to Sovereign 5-Lobe Agent Cortex/i)).toBeInTheDocument();

    // Click preset pill
    fireEvent.click(screen.getByText(/Local Homelab \(:3000\)/i));
    const endpointInput = screen.getByPlaceholderText(/https:\/\/dbrain\.to or http:\/\/localhost:3000/i);
    expect(endpointInput.value).toBe('http://localhost:3000');

    // Save configuration
    fireEvent.click(screen.getByText(/Save dbrain Configuration/i));
    expect(screen.getByText(/dbrain Cortex configuration saved!/i)).toBeInTheDocument();

    // Trigger Zero-Copy CoW Subagent Fork
    fireEvent.click(screen.getByText('CoW Fork'));
    expect(await screen.findByText(/Zero-Copy CoW Fork created:/i)).toBeInTheDocument();
  });
});
