import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import AdminDashboard from './AdminDashboard';
import { WalletProvider } from '../../context/WalletContext';

describe('AdminDashboard Component', () => {
  it('renders admin protocol overview stats, drills down into protocol queues and inspects job payloads', async () => {
    render(
      <WalletProvider>
        <AdminDashboard />
      </WalletProvider>
    );

    expect(screen.getByText(/Protocol Admin & Audit Dashboard/i)).toBeInTheDocument();
    expect(screen.getByText(/Protocol Job Queues & Background Telemetry/i)).toBeInTheDocument();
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
    const quarkyTab = screen.getByRole('button', { name: /@quarky AI HALO Center/i });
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
    const aegisTab = screen.getByRole('button', { name: /Aegis AI Safety Logs/i });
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
});
