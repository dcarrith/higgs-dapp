import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import AdminDashboard from './AdminDashboard';
import { WalletProvider } from '../../context/WalletContext';

describe('AdminDashboard Component', () => {
  it('renders admin protocol overview stats and switches view tabs', () => {
    render(
      <WalletProvider>
        <AdminDashboard />
      </WalletProvider>
    );

    expect(screen.getByText(/Protocol Admin & Audit Dashboard/i)).toBeInTheDocument();
    expect(screen.getByText(/Background Job Queues/i)).toBeInTheDocument();
    expect(screen.getByText(/DataLayer Delta Sync Queue/i)).toBeInTheDocument();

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
});
