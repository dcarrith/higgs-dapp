import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import QuantumDAOs from './QuantumDAOs';
import { WalletProvider } from '../../context/WalletContext';

describe('QuantumDAOs Component', () => {
  // Deterministic gateway bridge: wallet sign RPC resolves with a real-shaped
  // signature so flows gated on signMessage proceed; everything else is offline.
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
  it('renders default proposals list and header', () => {
    render(
      <WalletProvider>
        <QuantumDAOs />
      </WalletProvider>
    );

    expect(screen.getByText(/Quantum DAOs & Governance/i)).toBeInTheDocument();
    expect(screen.getByText(/HIP-04: Allocate 5,000 HIGGS CAT Tokens/i)).toBeInTheDocument();
    expect(screen.getByText(/HIP-05: Enable Non-Custodial Chia Offer File/i)).toBeInTheDocument();
  });

  it('handles voting FOR and AGAINST when disconnected (triggers connectWallet)', async () => {
    render(
      <WalletProvider>
        <QuantumDAOs />
      </WalletProvider>
    );

    const voteForBtn = screen.getAllByRole('button', { name: /Vote FOR/i })[0];
    
    await act(async () => {
      fireEvent.click(voteForBtn);
    });

    // Connecting wallet makes user connected, now vote again
    const voteForBtn2 = screen.getAllByRole('button', { name: /Vote FOR/i })[0];
    await act(async () => {
      fireEvent.click(voteForBtn2);
    });

    expect(screen.getByText(/Voted FOR/i)).toBeInTheDocument();
  });

  it('handles voting AGAINST when connected', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1voter123' })
    );

    render(
      <WalletProvider>
        <QuantumDAOs />
      </WalletProvider>
    );

    const voteAgainstBtn = screen.getAllByRole('button', { name: /Vote AGAINST/i })[0];

    await act(async () => {
      fireEvent.click(voteAgainstBtn);
    });

    expect(screen.getByText(/Voted AGAINST/i)).toBeInTheDocument();
  });

  it('creates new proposal with title and description when connected', () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1proposer123' })
    );

    render(
      <WalletProvider>
        <QuantumDAOs />
      </WalletProvider>
    );

    const submitBtn = screen.getByRole('button', { name: /Submit Proposal/i });
    const titleInput = screen.getByPlaceholderText(/Proposal Title/i);
    const descInput = screen.getByPlaceholderText(/Proposal details/i);

    fireEvent.change(titleInput, { target: { value: 'HIP-08: Connected Proposer' } });
    fireEvent.change(descInput, { target: { value: 'Connected proposal text.' } });
    fireEvent.click(submitBtn);

    expect(screen.getByText(/HIP-08: Connected Proposer/i)).toBeInTheDocument();
    expect(screen.getByText(/Proposer: You/i)).toBeInTheDocument();
  });

  it('creates new proposal with title and description when disconnected', () => {
    render(
      <WalletProvider>
        <QuantumDAOs />
      </WalletProvider>
    );

    const submitBtn = screen.getByRole('button', { name: /Submit Proposal/i });

    // Empty title submit -> returns early
    fireEvent.click(submitBtn);

    const titleInput = screen.getByPlaceholderText(/Proposal Title/i);
    const descInput = screen.getByPlaceholderText(/Proposal details/i);

    fireEvent.change(titleInput, { target: { value: 'HIP-06: Expand P2P DIG Mirrors' } });
    fireEvent.change(descInput, { target: { value: 'Add 100 new DIG node incentives.' } });

    fireEvent.click(submitBtn);

    expect(screen.getByText(/HIP-06: Expand P2P DIG Mirrors/i)).toBeInTheDocument();
    expect(screen.getByText(/Add 100 new DIG node incentives./i)).toBeInTheDocument();
  });

  it('uses default description fallback when description input is empty', () => {
    render(
      <WalletProvider>
        <QuantumDAOs />
      </WalletProvider>
    );

    const submitBtn = screen.getByRole('button', { name: /Submit Proposal/i });
    const titleInput = screen.getByPlaceholderText(/Proposal Title/i);

    fireEvent.change(titleInput, { target: { value: 'HIP-07: Default Description Proposal' } });
    fireEvent.click(submitBtn);

    expect(screen.getByText(/HIP-07: Default Description Proposal/i)).toBeInTheDocument();
    expect(screen.getByText(/No description provided./i)).toBeInTheDocument();
  });
});
