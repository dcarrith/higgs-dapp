import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import FermionsPublication from './FermionsPublication';
import { WalletProvider } from '../../context/WalletContext';

describe('FermionsPublication Component', () => {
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

  it('renders archive header, full-width search, field pills, and filters research papers', () => {
    render(
      <WalletProvider>
        <FermionsPublication />
      </WalletProvider>
    );

    expect(screen.getByPlaceholderText(/Search particle articles/i)).toBeInTheDocument();
    expect(screen.getByText(/DataLayer Merkle Tree State Reconciliations in Superposition/i)).toBeInTheDocument();
    expect(screen.getByText(/Non-Custodial Escrowless Asset Swaps via Chia Offer Files/i)).toBeInTheDocument();

    // Field pill click
    const deFiPill = screen.getByRole('button', { name: /#DeFi Protocols/i });
    fireEvent.click(deFiPill);

    expect(screen.getByText(/Non-Custodial Escrowless Asset Swaps via Chia Offer Files/i)).toBeInTheDocument();
    expect(screen.queryByText(/DataLayer Merkle Tree State Reconciliations/i)).toBeNull();

    // Reset field filter
    const allPill = screen.getByRole('button', { name: /All Research/i });
    fireEvent.click(allPill);

    // Full-width Search bar
    const searchInput = screen.getByPlaceholderText(/Search particle articles/i);
    fireEvent.change(searchInput, { target: { value: 'Escrowless' } });

    expect(screen.getByText(/Non-Custodial Escrowless Asset Swaps via Chia Offer Files/i)).toBeInTheDocument();
  });

  it('navigates to detail view, likes, entangles, and sends XCH micro-tip', () => {
    render(
      <WalletProvider>
        <FermionsPublication />
      </WalletProvider>
    );

    const articleCardTitle = screen.getByText(/DataLayer Merkle Tree State Reconciliations in Superposition/i);
    fireEvent.click(articleCardTitle);

    expect(screen.getByText(/← Back to Research Archive/i)).toBeInTheDocument();
    expect(screen.getByText(/Tip Author XCH/i)).toBeInTheDocument();

    // Send XCH tip
    const tipBtn = screen.getByRole('button', { name: /Send 0.1 XCH Tip/i });
    fireEvent.click(tipBtn);

    expect(screen.getByText(/Tip transaction of 0.1 XCH submitted/i)).toBeInTheDocument();

    // Add peer comment
    const commentInput = screen.getByPlaceholderText(/Write a peer review comment/i);
    fireEvent.change(commentInput, { target: { value: 'Great research on Merkle roots!' } });
    const postCommentBtn = screen.getByRole('button', { name: /Post Review Comment/i });
    fireEvent.click(postCommentBtn);

    expect(screen.getByText(/Great research on Merkle roots!/i)).toBeInTheDocument();

    // Back to archive list
    const backBtn = screen.getByRole('button', { name: /← Back to Research Archive/i });
    fireEvent.click(backBtn);

    expect(screen.getByPlaceholderText(/Search particle articles/i)).toBeInTheDocument();
  });

  it('navigates to create view and publishes new article', async () => {
    render(
      <WalletProvider>
        <FermionsPublication />
      </WalletProvider>
    );

    act(() => {
      window.dispatchEvent(new CustomEvent('higgs:create-fermion'));
    });

    expect(screen.getByText(/Publish New Particle Article/i)).toBeInTheDocument();

    const titleInput = screen.getByPlaceholderText(/Non-Local Quantum Decoherence/i);
    const contentInput = screen.getByTestId('editor-surface');

    fireEvent.change(titleInput, { target: { value: 'New Test Quantum Paper' } });
    fireEvent.input(contentInput, { target: { innerHTML: '<p>Test scientific paper content.</p>' } });

    const submitBtn = screen.getByRole('button', { name: /Sign & Publish Particle Article/i });

    await act(async () => {
      fireEvent.click(submitBtn);
    });

    expect(screen.getByText(/New Test Quantum Paper/i)).toBeInTheDocument();
  });

  it('allows author to edit article via Edit view', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0', did: 'did:chia:1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0' })
    );

    render(
      <WalletProvider>
        <FermionsPublication />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 50));
    });

    // Create an article as connected wallet author
    act(() => {
      window.dispatchEvent(new CustomEvent('higgs:create-fermion'));
    });

    const titleInput = screen.getByPlaceholderText(/Non-Local Quantum Decoherence/i);
    const contentInput = screen.getByTestId('editor-surface');

    fireEvent.change(titleInput, { target: { value: 'Editable Paper Title' } });
    fireEvent.input(contentInput, { target: { innerHTML: '<p>Original content body.</p>' } });

    const submitBtn = screen.getByRole('button', { name: /Sign & Publish Particle Article/i });

    await act(async () => {
      fireEvent.click(submitBtn);
    });

    // Go back to archive list
    const backBtn = screen.getByRole('button', { name: /← Back to Research Archive/i });
    fireEvent.click(backBtn);

    // Click Edit button on the authored card
    const editBtns = screen.getAllByText(/^Edit$/i);
    fireEvent.click(editBtns[editBtns.length - 1]);

    expect(screen.getByText(/Edit Particle Article/i)).toBeInTheDocument();

    const editTitleInput = screen.getByDisplayValue(/DataLayer Merkle Tree State Reconciliations in Superposition/i);
    fireEvent.change(editTitleInput, { target: { value: 'Updated Paper Title' } });

    const saveEditBtn = screen.getByRole('button', { name: /Save & Update Particle Article/i });
    fireEvent.click(saveEditBtn);

    expect(screen.getByText(/Updated Paper Title/i)).toBeInTheDocument();
  });
});
