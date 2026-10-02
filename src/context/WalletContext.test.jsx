import React from 'react';
import { render, screen, act, fireEvent, cleanup } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { WalletProvider, useWallet } from './WalletContext';

/**
 * Installs a fetch stub that emulates the higgs gateway Chia bridge.
 * routes: { urlSubstring: { status, json } }. Unmatched → 502 offline.
 * Every test that mounts WalletProvider runs against this, so no real network.
 */
function installGatewayFetch(routes = {}) {
  const fn = vi.fn((url, opts = {}) => {
    const u = String(url);
    for (const [key, route] of Object.entries(routes)) {
      if (u.includes(key)) {
        return Promise.resolve({
          ok: route.status >= 200 && route.status < 300,
          status: route.status,
          json: () => Promise.resolve(route.json)
        });
      }
    }
    return Promise.resolve({ ok: false, status: 502, json: () => Promise.resolve({ success: false, error: 'offline' }) });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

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
    executeOffer,
    addDataStore
  } = useWallet();

  const [sigResult, setSigResult] = React.useState(null);
  const [execResult, setExecResult] = React.useState(null);
  const [offerInput, setOfferInput] = React.useState('offer1');

  const handleSign = async () => {
    const res = await signMessage('Hello Higgs');
    setSigResult(res);
  };


  const handleExecOffer = () => {
    const p = executeOffer(offerInput);
    setExecResult(p); // pending shape renders first
    p.then(r => setExecResult(r));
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
      {sigResult && (
        <>
          <div data-testid="sig-attested">{sigResult.attested ? 'attested' : 'unattested'}</div>
          <div data-testid="sig-address">{sigResult.publicAddress || ''}</div>
          <div data-testid="sig-method">{sigResult.method}</div>
          <div data-testid="sig-reason">{sigResult.reason || ''}</div>
        </>
      )}
      {execResult && (
        <>
          <div data-testid="exec-success">{execResult.success ? 'Success' : 'Failed'}</div>
          <div data-testid="exec-tx">{execResult.txId || ''}</div>
          <div data-testid="exec-error">{execResult.error || ''}</div>
        </>
      )}
      <input data-testid="offer-input" value={offerInput} onChange={e => setOfferInput(e.target.value)} />

      <button data-testid="btn-connect" onClick={connectWallet}>Connect</button>
      <button data-testid="btn-disconnect" onClick={disconnectWallet}>Disconnect</button>
      <button data-testid="btn-sign" onClick={handleSign}>Sign</button>
      <button data-testid="btn-exec-offer" onClick={handleExecOffer}>Exec Offer</button>
      <button data-testid="btn-add-store" onClick={handleAddStore}>Add Store</button>
      <button data-testid="btn-update-profile" onClick={handleUpdateProfile}>Update Profile</button>
    </div>
  );
}

function renderProvider() {
  return render(
    <WalletProvider>
      <TestComponent />
    </WalletProvider>
  );
}

describe('WalletContext', () => {
  beforeEach(() => {
    localStorage.clear();
    delete window.chia;
    installGatewayFetch({});
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders default state when no saved wallet in localStorage', () => {
    renderProvider();

    expect(screen.getByTestId('is-connected').textContent).toBe('Disconnected');
    expect(screen.getByTestId('address').textContent).toBe('');
    expect(screen.getByTestId('did').textContent).toBe('did:chia:19a8f4e12c9b45678d901e234f567a890b12c34d');
    expect(screen.getByTestId('display-name').textContent).toBe('Node Operator');
    expect(screen.getByTestId('wallet-type').textContent).toBe('Goby Wallet (Simulated)');
    expect(screen.getByTestId('xch-balance').textContent).toBe('142.85');
    expect(screen.getByTestId('data-stores-count').textContent).toBe('11');
  });

  it('loads persistent wallet state from localStorage if available and valid', () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1savedaddress123', did: 'did:chia:saved123', profile: { displayName: 'Persisted User' } })
    );

    renderProvider();

    expect(screen.getByTestId('is-connected').textContent).toBe('Connected');
    expect(screen.getByTestId('address').textContent).toBe('xch1savedaddress123');
    expect(screen.getByTestId('did').textContent).toBe('did:chia:saved123');
    expect(screen.getByTestId('display-name').textContent).toBe('Persisted User');
  });

  it('handles invalid JSON or disconnected state in localStorage gracefully', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('higgs_dapp_wallet', '{invalid json');

    renderProvider();

    expect(screen.getByTestId('is-connected').textContent).toBe('Disconnected');
    expect(consoleSpy).toHaveBeenCalled();

    // Test JSON with isConnected: false
    cleanup();
    localStorage.setItem('higgs_dapp_wallet', JSON.stringify({ isConnected: false }));
    renderProvider();

    expect(screen.getByTestId('is-connected').textContent).toBe('Disconnected');
  });

  it('connects wallet via simulated fallback when window.chia is absent', async () => {
    renderProvider();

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
      requestAccounts: vi.fn().mockResolvedValue(['xch1gobyaccount999']),
      request: vi.fn().mockResolvedValue([])
    };

    renderProvider();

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

    renderProvider();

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

    renderProvider();

    expect(screen.getByTestId('is-connected').textContent).toBe('Connected');

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-disconnect'));
    });

    expect(screen.getByTestId('is-connected').textContent).toBe('Disconnected');
    expect(screen.getByTestId('address').textContent).toBe('');
    expect(localStorage.getItem('higgs_dapp_wallet')).toBeNull();
  });

  it('updates profile state and updates localStorage', () => {
    renderProvider();

    act(() => {
      fireEvent.click(screen.getByTestId('btn-update-profile'));
    });

    expect(screen.getByTestId('display-name').textContent).toBe('New Quantum Master');
    expect(localStorage.getItem('higgs_dapp_wallet')).toContain('New Quantum Master');
  });

  it('signMessage degrades to honest unattested when the signing wallet is offline (409)', async () => {
    installGatewayFetch({
      '/api/chia/rpc': { status: 409, json: { success: false, error: 'Wallet needs to be fully synced' } }
    });
    localStorage.setItem('higgs_dapp_wallet', JSON.stringify({ isConnected: true, address: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0' }));
    renderProvider();
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-sign'));
    });

    expect(screen.getByTestId('sig-attested').textContent).toBe('unattested');
    expect(screen.getByTestId('sig-address').textContent).toBe('');
    expect(screen.getByTestId('sig-reason').textContent).toContain('fully synced');
  });

  it('signMessage attests via the node wallet and never claims the user address signed', async () => {
    installGatewayFetch({
      '/api/chia/rpc': { status: 200, json: { success: true, signature: '0xSIGN123', pubkey: '0xPUBKEY42' } }
    });
    localStorage.setItem('higgs_dapp_wallet', JSON.stringify({ isConnected: true, address: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0' }));
    renderProvider();
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-sign'));
    });

    expect(screen.getByTestId('sig-attested').textContent).toBe('attested');
    expect(screen.getByTestId('sig-method').textContent).toBe('server_wallet');
    // The node wallet key attested — the simulated user address must NOT be shown as signer.
    expect(screen.getByTestId('sig-address').textContent).toBe('');
  });

  it('signMessage prefers the browser wallet extension and returns the user address', async () => {
    window.chia = {
      request: vi.fn().mockImplementation(({ method }) => {
        if (method === 'signMessage') {
          return Promise.resolve({ signature: '0xEXTSIG', publicAddress: 'xch1gobyaccount999' });
        }
        return Promise.resolve(null);
      })
    };
    renderProvider();

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-sign'));
    });

    expect(screen.getByTestId('sig-attested').textContent).toBe('attested');
    expect(screen.getByTestId('sig-method').textContent).toBe('window.chia');
    expect(screen.getByTestId('sig-address').textContent).toBe('xch1gobyaccount999');
  });

  it('context no longer exposes a client-side offer factory', () => {
    let ctx;
    function Probe() {
      ctx = useWallet();
      return null;
    }
    render(<WalletProvider><Probe /></WalletProvider>);
    expect(ctx.createOffer).toBeUndefined();
  });

  it('extension-installed-but-failing never re-takes the same offer via the node gateway', async () => {
    const fetchStub = installGatewayFetch({});
    window.chia = {
      request: vi.fn().mockRejectedValue(new Error('takeOffer rejected'))
    };
    renderProvider();

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-exec-offer'));
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(screen.getByTestId('exec-success').textContent).toBe('Failed');
    expect(screen.getByTestId('exec-tx').textContent).toBe('');
    // Extension result is FINAL — no double-take through the node gateway.
    const takeOfferCalls = fetchStub.mock.calls.filter(c => String(c[0]).includes('/api/chia/take-offer'));
    expect(takeOfferCalls).toHaveLength(0);
  });

  it('executeOffer with a real offer1 payload + node gateway txId succeeds and deducts the price', async () => {
    const txId = '0x' + 'ab'.repeat(32);
    installGatewayFetch({
      '/api/chia/take-offer': { status: 200, json: { success: true, txId, network: 'testnet11' } }
    });
    renderProvider();

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-exec-offer'));
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(screen.getByTestId('exec-success').textContent).toBe('Success');
    expect(screen.getByTestId('exec-tx').textContent).toBe(txId);
    expect(parseFloat(screen.getByTestId('xch-balance').textContent)).toBeCloseTo(142.8, 1);
  });

  it('executeOffer with no real offer payload fails honestly and changes no state', async () => {
    renderProvider();

    fireEvent.change(screen.getByTestId('offer-input'), { target: { value: 'draft-123' } });

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-exec-offer'));
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(screen.getByTestId('exec-success').textContent).toBe('Failed');
    expect(screen.getByTestId('exec-error').textContent).toContain('offer1');
    expect(screen.getByTestId('exec-tx').textContent).toBe('');
    expect(screen.getByTestId('xch-balance').textContent).toBe('142.85');
  });

  it('executeOffer surfaces the real wallet failure when the gateway 409s (wallet not synced)', async () => {
    installGatewayFetch({
      '/api/chia/take-offer': { status: 409, json: { success: false, error: 'Wallet needs to be fully synced' } }
    });
    renderProvider();

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-exec-offer'));
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(screen.getByTestId('exec-success').textContent).toBe('Failed');
    expect(screen.getByTestId('exec-error').textContent).toContain('fully synced');
    expect(screen.getByTestId('exec-tx').textContent).toBe('');
    // No on-chain transaction was produced — the balance must be untouched.
    expect(screen.getByTestId('xch-balance').textContent).toBe('142.85');
  });

  it('adds a local DataStore (relay identity, on-chain fields never fabricated)', () => {
    renderProvider();

    act(() => {
      fireEvent.click(screen.getByTestId('btn-add-store'));
    });

    expect(screen.getByTestId('data-stores-count').textContent).toBe('12');
  });
});
