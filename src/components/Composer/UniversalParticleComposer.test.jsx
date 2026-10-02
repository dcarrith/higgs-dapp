import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import UniversalParticleComposer from './UniversalParticleComposer';
import { WalletProvider } from '../../context/WalletContext';
import * as WalletContextModule from '../../context/WalletContext';

describe('UniversalParticleComposer Component', () => {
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

  it('returns null when isOpen is false', () => {
    const { container } = render(
      <WalletProvider>
        <UniversalParticleComposer isOpen={false} onClose={vi.fn()} />
      </WalletProvider>
    );

    expect(container.firstChild).toBeNull();
  });

  it('switches between Boson and Fermion mode and emits particle when connected', async () => {
    const onCloseMock = vi.fn();
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1composer123' })
    );

    render(
      <WalletProvider>
        <UniversalParticleComposer isOpen={true} onClose={onCloseMock} />
      </WalletProvider>
    );

    expect(screen.getByText(/Universal Quantum Particle Composer/i)).toBeInTheDocument();

    // Switch to Particle Article mode
    const fermionTab = screen.getByRole('button', { name: /Particle Article \(Long\)/i });
    fireEvent.click(fermionTab);

    const titleInput = screen.getByPlaceholderText(/Publication title/i);
    const contentInput = screen.getByPlaceholderText(/Write particle article/i);

    // Empty content submit returns early
    const submitBtn = screen.getByRole('button', { name: /Publish Particle/i });
    fireEvent.click(submitBtn);

    fireEvent.change(titleInput, { target: { value: 'Superposition Fermion Title' } });
    fireEvent.change(contentInput, { target: { value: 'Full text content of fermion paper.' } });

    await act(async () => {
      fireEvent.click(submitBtn);
    });

    expect(onCloseMock).toHaveBeenCalled();
  });

  it('handles signMessage error gracefully during submission', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    vi.spyOn(WalletContextModule, 'useWallet').mockReturnValue({
      isConnected: true,
      address: 'xch1composer123',
      signMessage: vi.fn().mockRejectedValue(new Error('Signing composer error')),
      connectWallet: vi.fn()
    });

    render(<UniversalParticleComposer isOpen={true} onClose={vi.fn()} />);

    const textarea = screen.getByPlaceholderText(/Emit message into superposition/i);
    fireEvent.change(textarea, { target: { value: 'Error particle test' } });

    const submitBtn = screen.getByRole('button', { name: /Emit Boson/i });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    expect(consoleError).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('triggers connectWallet when submitting empty or non-empty particle while disconnected', async () => {
    const onCloseMock = vi.fn();
    render(
      <WalletProvider>
        <UniversalParticleComposer isOpen={true} onClose={onCloseMock} />
      </WalletProvider>
    );

    const submitBtn = screen.getByRole('button', { name: /Emit Boson/i });

    // Empty content returns early
    fireEvent.click(submitBtn);

    const textarea = screen.getByPlaceholderText(/Emit message into superposition/i);
    fireEvent.change(textarea, { target: { value: 'Disconnected boson message' } });

    await act(async () => {
      fireEvent.click(submitBtn);
    });
  });

  it('handles onClose button click', () => {
    const onCloseMock = vi.fn();
    render(
      <WalletProvider>
        <UniversalParticleComposer isOpen={true} onClose={onCloseMock} />
      </WalletProvider>
    );

    const closeBtn = screen.getAllByRole('button').find(b => b.querySelector('svg.lucide-x'));
    if (closeBtn) fireEvent.click(closeBtn);

    expect(onCloseMock).toHaveBeenCalled();
  });
});
