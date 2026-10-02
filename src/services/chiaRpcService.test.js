import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  getActiveNetwork,
  setActiveNetwork,
  CHIA_NETWORKS,
  isChiaWalletInstalled,
  connectChiaWalletExtension,
  takeOfferViaExtension,
  takeOfferViaNode,
  fetchBlockchainState,
  chiaSignMessage,
  fetchDatalayerRoot,
  verifyDataLayerValue,
  anchorDataLayerRecord,
  getExplorerUrl
} from './chiaRpcService';

describe('Chia RPC & Web3 Wallet Service', () => {
  beforeEach(() => {
    setActiveNetwork('testnet11');
    vi.restoreAllMocks();
  });

  it('switches networks between testnet11 and mainnet', () => {
    expect(getActiveNetwork().id).toBe('testnet11');
    expect(getActiveNetwork().addressPrefix).toBe('txch');

    setActiveNetwork('mainnet');
    expect(getActiveNetwork().id).toBe('mainnet');
    expect(getActiveNetwork().addressPrefix).toBe('xch');
  });

  it('detects if window.chia is available', () => {
    expect(isChiaWalletInstalled()).toBe(false);

    window.chia = { request: vi.fn() };
    expect(isChiaWalletInstalled()).toBe(true);
    delete window.chia;
  });

  it('takes offer via extension when installed', async () => {
    window.chia = {
      request: vi.fn().mockResolvedValue({ id: 'trade_123456' })
    };

    const res = await takeOfferViaExtension('offer1qqtest');
    expect(res.success).toBe(true);
    expect(res.tradeId).toBe('trade_123456');
    delete window.chia;
  });

  it('formats explorer URLs correctly for Testnet11 and Mainnet', () => {
    setActiveNetwork('testnet11');
    const txUrl = getExplorerUrl('0x1234abcd', 'tx');
    expect(txUrl).toBe('https://testnet11.spacescan.io/coin/0x1234abcd');

    const coinUrl = getExplorerUrl('0x1234abcd', 'coin');
    expect(coinUrl).toBe('https://testnet11.spacescan.io/coin/0x1234abcd');

    // Resilient argument swapping
    const invertedUrl = getExplorerUrl('tx', '0x1234abcd', 'testnet11');
    expect(invertedUrl).toBe('https://testnet11.spacescan.io/coin/0x1234abcd');

    const nftUrl = getExplorerUrl('nft1test', 'nft');
    expect(nftUrl).toBe('https://testnet.mintgarden.io/nfts/nft1test');

    setActiveNetwork('mainnet');
    const mainnetTxUrl = getExplorerUrl('0x1234abcd', 'tx');
    expect(mainnetTxUrl).toBe('https://spacescan.io/coin/0x1234abcd');
  });
});

describe('chiaRpcService gateway helpers', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('chiaSignMessage returns a real signature from the node wallet', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, signature: 'sig_bls_g2_value', pubkey: 'pub_bls_g1_value' })
    }));

    const res = await chiaSignMessage('Hello Higgs', 'txch1maker');
    expect(res.signature).toBe('sig_bls_g2_value');
    expect(res.pubkey).toBe('pub_bls_g1_value');
    expect(res.method).toBe('server_wallet');
    expect(res.attested).toBe(true);

    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body).toEqual({ service: 'wallet', endpoint: 'sign_message_by_address', params: { address: 'txch1maker', message: 'Hello Higgs', is_hex: false } });
  });

  it('chiaSignMessage degrades to null with a reason (never throws, never fabricates)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ success: false, error: 'Wallet needs to be fully synced before making transactions' })
    }));

    const res = await chiaSignMessage('Hello Higgs', 'txch1maker');
    expect(res.signature).toBeNull();
    expect(res.attested).toBe(false);
    expect(res.reason).toContain('Wallet needs to be fully synced');
  });

  it('chiaSignMessage returns null reason when no address is available', async () => {
    const res = await chiaSignMessage('Hello Higgs', null);
    expect(res.signature).toBeNull();
    expect(res.attested).toBe(false);
    expect(res.reason).toBe('No address available to attest with');
  });

  it('fetchDatalayerRoot reads the live store root', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, rootHash: '0xdeadbeef', confirmed: true, timestamp: 1785679200 })
    }));

    const res = await fetchDatalayerRoot('0x9a8f4e12');
    expect(res.ok).toBe(true);
    expect(res.rootHash).toBe('0xdeadbeef');
    expect(res.confirmed).toBe(true);
  });

  it('verifyDataLayerValue reports not-anchored when there is no claimed root', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, rootHash: '0xdeadbeef', confirmed: true, timestamp: 1 })
    }));

    const res = await verifyDataLayerValue('0x9a8f4e12', null);
    expect(res.verified).toBe(false);
    expect(res.reason).toBe('not anchored on-chain yet');
  });

  it('verifyDataLayerValue verifies only when claimed root equals a confirmed live root', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, rootHash: '0xdeadbeef', confirmed: true, timestamp: 1 })
    }));

    const ok = await verifyDataLayerValue('0x9a8f4e12', '0xDEADBEEF');
    expect(ok.verified).toBe(true);
    expect(ok.reason).toBeNull();

    const mismatch = await verifyDataLayerValue('0x9a8f4e12', '0x00000000');
    expect(mismatch.verified).toBe(false);
    expect(mismatch.reason).toContain('does not match');
  });

  it('verifyDataLayerValue never reports verified when the live root is unconfirmed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, rootHash: '0xdeadbeef', confirmed: false, timestamp: 1 })
    }));

    const res = await verifyDataLayerValue('0x9a8f4e12', '0xdeadbeef');
    expect(res.verified).toBe(false);
    expect(res.reason).toContain('not confirmed');
  });

  it('anchorDataLayerRecord posts batch_update changes and surfaces the real tx id', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, txId: '0x1a2b3c4d5e6f' })
    }));

    const res = await anchorDataLayerRecord('0x9a8f4e12', 'article_fermion_201', 'payload');
    expect(res.ok).toBe(true);
    expect(res.txId).toBe('0x1a2b3c4d5e6f');

    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.id).toBe('0x9a8f4e12');
    expect(body.changes).toEqual([{ action: 'insert', key: 'article_fermion_201', value: 'payload' }]);
    expect(body.commit).toBe(true);
  });

  it('anchorDataLayerRecord degrades honestly when the write has no tx id', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, txId: null })
    }));

    const res = await anchorDataLayerRecord('0x9a8f4e12', 'k', 'v');
    expect(res.ok).toBe(false);
    expect(res.txId).toBeNull();
    expect(res.error).toBe('No tx id returned by the DataLayer write');
  });
});
