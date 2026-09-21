import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getActiveNetwork,
  setActiveNetwork,
  CHIA_NETWORKS,
  isChiaWalletInstalled,
  connectChiaWalletExtension,
  takeOfferViaExtension,
  takeOfferViaNode,
  fetchBlockchainState,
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
