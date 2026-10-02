import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import QuantumGroups from './QuantumGroups';
import { WalletProvider } from '../../context/WalletContext';
import RightSidebar from '../RightSidebar';

describe('QuantumGroups Component', () => {
  // Deterministic gateway bridge: wallet sign RPC resolves; everything else offline.
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      const u = String(url);
      if (u.includes('sign_message')) {
        return { ok: true, status: 200, json: async () => ({ success: true, signature: 'sig_' + 'ab'.repeat(48), pubkey: '0x' + 'cd'.repeat(48) }) };
      }
      return { ok: false, status: 502, json: async () => ({ success: false, error: 'offline' }) };
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders groups hub header, full-width search, field pills, type pills, and filters clusters', () => {
    render(
      <WalletProvider>
        <QuantumGroups />
      </WalletProvider>
    );

    expect(screen.getByPlaceholderText(/Scan matrix for specific neural frequencies/i)).toBeInTheDocument();
    expect(screen.getByText(/Quantum DataLayer Researchers/i)).toBeInTheDocument();
    expect(screen.getByText(/Chia Escrowless NFT Guild/i)).toBeInTheDocument();

    // Filter by Type pill: Standard
    const standardPill = screen.getByRole('button', { name: /^Standard$/i });
    fireEvent.click(standardPill);

    expect(screen.getByText(/Chia Escrowless NFT Guild/i)).toBeInTheDocument();
    expect(screen.queryByText(/Quantum DataLayer Researchers/i)).toBeNull();

    // Reset Type filter
    const allTypesBtn = screen.getByRole('button', { name: /All Types/i });
    fireEvent.click(allTypesBtn);

    // Filter by Field pill: #DataLayer
    const dataLayerPill = screen.getByRole('button', { name: /#DataLayer/i });
    fireEvent.click(dataLayerPill);

    expect(screen.getByText(/Quantum DataLayer Researchers/i)).toBeInTheDocument();
    expect(screen.queryByText(/Chia Escrowless NFT Guild/i)).toBeNull();

    // Reset Field filter
    const allClustersPill = screen.getByRole('button', { name: /All Clusters/i });
    fireEvent.click(allClustersPill);

    // Search query input
    const searchInput = screen.getByPlaceholderText(/Scan matrix for specific neural frequencies/i);
    fireEvent.change(searchInput, { target: { value: 'Escrowless' } });
    expect(screen.getByText(/Chia Escrowless NFT Guild/i)).toBeInTheDocument();
  });

  it('toggles join and leave status for non-founder group', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testuser999', did: 'did:chia:testuser999' })
    );

    render(
      <WalletProvider>
        <QuantumGroups />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 50));
    });

    const joinBtn = screen.getAllByRole('button', { name: /^Join$/i })[0];
    fireEvent.click(joinBtn);

    expect(screen.getAllByRole('button', { name: /^Leave$/i }).length).toBeGreaterThan(0);
  });

  it('navigates to detail view, verifies 2-column sidebar telemetry & founder card, switches sub-tabs, broadcasts post, and votes on proposals', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0', did: 'did:chia:1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0' })
    );

    render(
      <WalletProvider>
        <RightSidebar activeTab="groups" />
        <QuantumGroups />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 50));
    });

    const groupCardTitles = screen.getAllByText(/Quantum DataLayer Researchers/i);
    fireEvent.click(groupCardTitles[groupCardTitles.length - 1]);

    expect(screen.getByText(/← Back to Groups & DAOs List/i)).toBeInTheDocument();

    // Verify 2-Column Sidebar Widgets
    expect(screen.getByText(/Matrix Telemetry/i)).toBeInTheDocument();
    expect(screen.getByText(/4.2 PB/i)).toBeInTheDocument();
    expect(screen.getByText(/Cluster Founder/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Dr. Quantum/i).length).toBeGreaterThan(0);

    // Sub-Tab 1: Feed & Broadcast
    const broadcastInput = screen.getByPlaceholderText(/Broadcast a breakthrough to/i);
    fireEvent.change(broadcastInput, { target: { value: 'Broadcast particle from test suite' } });
    const broadcastBtn = screen.getByRole('button', { name: /Broadcast/i });
    fireEvent.click(broadcastBtn);

    expect(screen.getByText(/Broadcast particle from test suite/i)).toBeInTheDocument();

    // Sub-Tab 2: Members
    const membersSubTab = screen.getByRole('button', { name: /Members/i });
    fireEvent.click(membersSubTab);
    expect(screen.getByText(/Cluster Members/i)).toBeInTheDocument();
    expect(screen.getAllByText(/@DrQuantum/i).length).toBeGreaterThan(0);

    // Sub-Tab 3: About
    const aboutSubTab = screen.getByRole('button', { name: /About/i });
    fireEvent.click(aboutSubTab);
    expect(screen.getByText(/Economic & Treasury Model/i)).toBeInTheDocument();
    expect(screen.getByText(/Free Access/i)).toBeInTheDocument();

    // Sub-Tab 4: Assets
    const assetsSubTab = screen.getByRole('button', { name: /Assets/i });
    fireEvent.click(assetsSubTab);
    expect(screen.getByText(/Cluster Digital Assets/i)).toBeInTheDocument();
    expect(screen.getByText(/Quantum Boson #001 \(\.offer\)/i)).toBeInTheDocument();

    // Sub-Tab 5: DAO
    const daoSubTab = screen.getByRole('button', { name: /^DAO$/i });
    fireEvent.click(daoSubTab);
    expect(screen.getByText(/DAO Governance & Consensus Rules/i)).toBeInTheDocument();
    expect(screen.getAllByText(/450.5 XCH/i)[0]).toBeInTheDocument();

    // Vote FOR proposal
    const voteForBtn = screen.getByRole('button', { name: /Vote FOR \(\+500 CAT\)/i });
    fireEvent.click(voteForBtn);
    expect(screen.getByText(/✓ Voted FOR/i)).toBeInTheDocument();

    // Add new proposal
    const titleInput = screen.getByPlaceholderText(/Proposal Title/i);
    fireEvent.change(titleInput, { target: { value: 'New Test Proposal Title' } });
    const submitPropBtn = screen.getByRole('button', { name: /Submit Proposal On-Chain/i });
    fireEvent.click(submitPropBtn);

    expect(screen.getByText(/New Test Proposal Title/i)).toBeInTheDocument();

    // Back to list
    const backBtn = screen.getByRole('button', { name: /← Back to Groups & DAOs List/i });
    fireEvent.click(backBtn);

    expect(screen.getByPlaceholderText(/Scan matrix for specific neural frequencies/i)).toBeInTheDocument();
  });

  it('submits new group or DAO from creation modal', async () => {
    render(
      <WalletProvider>
        <QuantumGroups />
      </WalletProvider>
    );

    act(() => {
      window.dispatchEvent(new CustomEvent('higgs:create-group'));
    });

    expect(screen.getByText(/Establish New Cluster or Quantum DAO/i)).toBeInTheDocument();

    // Enable DAO Governance checkbox
    const daoCheckbox = screen.getByRole('checkbox');
    fireEvent.click(daoCheckbox);

    const nameInput = screen.getByPlaceholderText(/Astrophysics Simulation Pod/i);
    const descInput = screen.getByPlaceholderText(/Describe the research goals/i);

    fireEvent.change(nameInput, { target: { value: 'New Test DAO Name' } });
    fireEvent.change(descInput, { target: { value: 'Description of test DAO community.' } });

    const submitBtn = screen.getByRole('button', { name: /Establish Group & Anchor DataLayer Store/i });

    fireEvent.click(submitBtn);

    expect(screen.getAllByText(/New Test DAO Name/i).length).toBeGreaterThan(0);
  });

  it('allows original author to edit and delete emitted group bosons', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0', did: 'did:chia:1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0' })
    );

    render(
      <WalletProvider>
        <QuantumGroups />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 50));
    });

    // Navigate to Group detail view
    const groupCardTitles = screen.getAllByText(/Quantum DataLayer Researchers/i);
    fireEvent.click(groupCardTitles[groupCardTitles.length - 1]);

    // Emit a new boson
    const broadcastInput = screen.getByPlaceholderText(/Broadcast a breakthrough to/i);
    fireEvent.change(broadcastInput, { target: { value: 'Original Boson Content for Testing Edit' } });
    const emitBtn = screen.getByRole('button', { name: /Broadcast|Emit Boson/i });
    
    await act(async () => {
      fireEvent.click(emitBtn);
    });

    expect(screen.getByText(/Original Boson Content for Testing Edit/i)).toBeInTheDocument();

    // Target newly emitted boson card
    const particleCard = screen.getByText(/Original Boson Content for Testing Edit/i).closest('.holographic-panel');
    const editBtn = within(particleCard).getByTitle(/Edit Boson/i);
    await act(async () => {
      fireEvent.click(editBtn);
    });

    // Edit content
    const editInput = within(particleCard).getByDisplayValue(/Original Boson Content for Testing Edit/i);
    fireEvent.change(editInput, { target: { value: 'Updated Boson Content after Edit' } });
    const saveBtn = within(particleCard).getByRole('button', { name: /^Save$/i });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    expect(screen.getByText(/Updated Boson Content after Edit/i)).toBeInTheDocument();

    // Click Delete button on author's boson
    const updatedCard = screen.getByText(/Updated Boson Content after Edit/i).closest('.holographic-panel');
    const deleteBtn = within(updatedCard).getByTitle(/Delete Boson/i);
    await act(async () => {
      fireEvent.click(deleteBtn);
    });

    expect(screen.getByText(/Retract Boson\?/i)).toBeInTheDocument();

    // Confirm retraction
    const confirmDeleteBtn = screen.getByRole('button', { name: /Retract Boson/i });
    await act(async () => {
      fireEvent.click(confirmDeleteBtn);
    });

    expect(screen.queryByText(/Updated Boson Content after Edit/i)).toBeNull();
  });
});
