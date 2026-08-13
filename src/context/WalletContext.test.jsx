import React from 'react';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { WalletProvider, useWallet } from './WalletContext';

function TestComponent() {
  const {
    isConnected,
    address,
    did,
    profile,
    walletType,
    balances,
    dataStores,
    updateProfile,
    connectWallet,
    disconnectWallet,
    signMessage,
    createOffer,
    executeOffer,
    addDataStore
  } = useWallet();

  const [sigResult, setSigResult] = React.useState(null);
  const [offerResult, setOfferResult] = React.useState(null);
  const [execResult, setExecResult] = React.useState(null);

  const handleSign = async () => {
    const res = await signMessage('Hello Higgs');
    setSigResult(res);
  };

  const handleCreateOffer = () => {
    const offerStr = createOffer({ type: 'NFT', amount: 1 }, { type: 'XCH', amount: 1 });
    setOfferResult(offerStr);
  };

  const handleExecOffer = () => {
    if (offerResult) {
      const res = executeOffer(offerResult);
      setExecResult(res);
    }
  };

  const handleAddStore = () => {
    addDataStore('New Store', { key: 'val' });
  };

  const handleUpdateProfile = () => {
    updateProfile({ displayName: 'New Quantum Master' });
  };

  return (
    <div>
      <div data-testid="is-connected">{isConnected ? 'Connected' : 'Disconnected'}</div>
      <div data-testid="address">{address}</div>
      <div data-testid="did">{did}</div>
      <div data-testid="display-name">{profile.displayName}</div>
      <div data-testid="wallet-type">{walletType}</div>
      <div data-testid="xch-balance">{balances.xch}</div>
      <div data-testid="data-stores-count">{dataStores.length}</div>
      {sigResult && <div data-testid="sig-address">{sigResult.publicAddress}</div>}
      {offerResult && <div data-testid="offer-str">{offerResult}</div>}
      {execResult && <div data-testid="exec-success">{execResult.success ? 'Success' : 'Failed'}</div>}

      <button data-testid="btn-connect" onClick={connectWallet}>Connect</button>
      <button data-testid="btn-disconnect" onClick={disconnectWallet}>Disconnect</button>
      <button data-testid="btn-sign" onClick={handleSign}>Sign</button>
      <button data-testid="btn-create-offer" onClick={handleCreateOffer}>Create Offer</button>
      <button data-testid="btn-exec-offer" onClick={handleExecOffer}>Exec Offer</button>
      <button data-testid="btn-add-store" onClick={handleAddStore}>Add Store</button>
      <button data-testid="btn-update-profile" onClick={handleUpdateProfile}>Update Profile</button>
    </div>
  );
}

describe('WalletContext', () => {
  beforeEach(() => {
    localStorage.clear();
    delete window.chia;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders default state when no saved wallet in localStorage', () => {
    render(
      <WalletProvider>
        <TestComponent />
      </WalletProvider>
    );

    expect(screen.getByTestId('is-connected').textContent).toBe('Disconnected');
    expect(screen.getByTestId('address').textContent).toBe('');
    expect(screen.getByTestId('did').textContent).toBe('did:chia:19a8f4e12c9b45678d901e234f567a890b12c34d');
    expect(screen.getByTestId('display-name').textContent).toBe('Node Operator (xch1q8x9...)');
    expect(screen.getByTestId('wallet-type').textContent).toBe('Goby Wallet (Simulated)');
    expect(screen.getByTestId('xch-balance').textContent).toBe('142.85');
    expect(screen.getByTestId('data-stores-count').textContent).toBe('10');
  });

  it('loads persistent wallet state from localStorage if available and valid', () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1savedaddress123', did: 'did:chia:saved123', profile: { displayName: 'Persisted User' } })
    );

    render(
      <WalletProvider>
        <TestComponent />
      </WalletProvider>
    );

    expect(screen.getByTestId('is-connected').textContent).toBe('Connected');
    expect(screen.getByTestId('address').textContent).toBe('xch1savedaddress123');
    expect(screen.getByTestId('did').textContent).toBe('did:chia:saved123');
    expect(screen.getByTestId('display-name').textContent).toBe('Persisted User');
  });

  it('handles invalid JSON or disconnected state in localStorage gracefully', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('higgs_dapp_wallet', '{invalid json');

    render(
      <WalletProvider>
        <TestComponent />
      </WalletProvider>
    );

    expect(screen.getByTestId('is-connected').textContent).toBe('Disconnected');
    expect(consoleSpy).toHaveBeenCalled();

    // Test JSON with isConnected: false
    localStorage.setItem('higgs_dapp_wallet', JSON.stringify({ isConnected: false }));
    render(
      <WalletProvider>
        <TestComponent />
      </WalletProvider>
    );
  });

  it('connects wallet via simulated fallback when window.chia is absent', async () => {
    render(
      <WalletProvider>
        <TestComponent />
      </WalletProvider>
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-connect'));
    });

    expect(screen.getByTestId('is-connected').textContent).toBe('Connected');
    expect(screen.getByTestId('wallet-type').textContent).toBe('Simulated Web3 Wallet');
    expect(screen.getByTestId('address').textContent).toBe('xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0');
    expect(localStorage.getItem('higgs_dapp_wallet')).toContain('xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0');
  });

  it('connects wallet using injected window.chia provider when available', async () => {
    window.chia = {
      requestAccounts: vi.fn().mockResolvedValue(['xch1gobyaccount999'])
    };

    render(
      <WalletProvider>
        <TestComponent />
      </WalletProvider>
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-connect'));
    });

    expect(window.chia.requestAccounts).toHaveBeenCalled();
    expect(screen.getByTestId('is-connected').textContent).toBe('Connected');
    expect(screen.getByTestId('wallet-type').textContent).toBe('Goby Extension');
    expect(screen.getByTestId('address').textContent).toBe('xch1gobyaccount999');
  });

  it('falls back to simulated wallet when window.chia throws or returns empty', async () => {
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    window.chia = {
      requestAccounts: vi.fn().mockRejectedValue(new Error('User rejected'))
    };

    render(
      <WalletProvider>
        <TestComponent />
      </WalletProvider>
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-connect'));
    });

    expect(consoleWarn).toHaveBeenCalled();
    expect(screen.getByTestId('is-connected').textContent).toBe('Connected');
    expect(screen.getByTestId('wallet-type').textContent).toBe('Simulated Web3 Wallet');
  });

  it('disconnects wallet and removes localStorage key', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1test' })
    );

    render(
      <WalletProvider>
        <TestComponent />
      </WalletProvider>
    );

    expect(screen.getByTestId('is-connected').textContent).toBe('Connected');

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-disconnect'));
    });

    expect(screen.getByTestId('is-connected').textContent).toBe('Disconnected');
    expect(screen.getByTestId('address').textContent).toBe('');
    expect(localStorage.getItem('higgs_dapp_wallet')).toBeNull();
  });

  it('updates profile state and updates localStorage', async () => {
    render(
      <WalletProvider>
        <TestComponent />
      </WalletProvider>
    );

    act(() => {
      fireEvent.click(screen.getByTestId('btn-update-profile'));
    });

    expect(screen.getByTestId('display-name').textContent).toBe('New Quantum Master');
    expect(localStorage.getItem('higgs_dapp_wallet')).toContain('New Quantum Master');
  });

  it('signs messages, creates offer, executes offer and adds datastores', async () => {
    render(
      <WalletProvider>
        <TestComponent />
      </WalletProvider>
    );

    // Sign message
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-sign'));
    });
    expect(screen.getByTestId('sig-address').textContent).toBe('');

    // Create offer
    act(() => {
      fireEvent.click(screen.getByTestId('btn-create-offer'));
    });
    expect(screen.getByTestId('offer-str').textContent).toMatch(/^offer1/);

    // Execute offer
    act(() => {
      fireEvent.click(screen.getByTestId('btn-exec-offer'));
    });
    expect(screen.getByTestId('exec-success').textContent).toBe('Success');
    expect(parseFloat(screen.getByTestId('xch-balance').textContent)).toBeCloseTo(142.8);

    // Add datastore
    act(() => {
      fireEvent.click(screen.getByTestId('btn-add-store'));
    });
    expect(screen.getByTestId('data-stores-count').textContent).toBe('11');
  });
});
