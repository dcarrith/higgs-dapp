import { render, screen, fireEvent, act, within, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import NFTMarketplace from './NFTMarketplace';
import { WalletProvider } from '../../context/WalletContext';
import { inMemoryStoreRelay } from '../../services/digNetworkService';

// Gateway fetch stub — mirrors the gateway contract so no test ever hits the
// network. `routes` maps a URL substring to { status, json }.
const installGatewayFetch = (routes = {}) => {
  const fn = vi.fn((url, opts) => {
    const key = Object.keys(routes).find(k => String(url).includes(k));
    if (key) {
      const r = routes[key];
      return Promise.resolve({
        ok: r.status >= 200 && r.status < 300,
        status: r.status,
        json: async () => r.json
      });
    }
    return Promise.resolve({
      ok: false,
      status: 502,
      json: async () => ({ error: 'Gateway offline (stub)' })
    });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
};

// A real offer1... payload for fixtures (base64 JSON, same shape parseChiaOffer reads).
const buildFixtureOffer = (over = {}) => {
  const data = {
    version: 1,
    timestamp: 1785679200000,
    maker: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
    offered: { type: 'NFT', amount: 1, id: 'nft_fixture_id', name: 'Quantum Entanglement #007' },
    requested: { type: 'XCH', amount: 1.5, name: 'XCH' },
    fee: 0.002,
    nonce: 'a1b2c3d4e5f6g7',
    ...over
  };
  return `offer1${btoa(JSON.stringify(data)).replace(/=/g, '')}`;
};

// Seed the local provenance relay store with a single listing that carries a
// REAL fixture offer (test seeding is the only source of rawOffer payloads).
const seedProvenanceListing = (listing) => {
  localStorage.setItem('higgs_dapp_datastores', JSON.stringify([
    {
      storeName: 'Higgs NFT Provenance Ledger',
      storeId: 'local-higgs-nft-provenance-ledger',
      kvPairs: {
        type: 'nft_provenance',
        records_count: '1',
        payload: JSON.stringify([listing])
      }
    }
  ]));
};

const fixtureListing = (id = 'offer_1', over = {}) => ({
  id,
  title: 'Quantum Entanglement #007',
  collection: 'Higgs Quantum Superposition',
  field: 'DataLayer',
  assetType: 'nft',
  image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80',
  maker: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
  makerName: 'Dr. Quantum',
  price: '1.5',
  listingType: 'buy_now',
  rarity: 'Legendary',
  attributes: [{ trait_type: 'Quantum Spin', value: '1/2' }],
  provenance: [],
  isSold: false,
  forSale: true,
  rawOffer: buildFixtureOffer(over),
  ...over
});

describe('NFTMarketplace Component', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    inMemoryStoreRelay.clear();
    delete window.chia;
    window.scrollTo = vi.fn();
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockImplementation(() => Promise.resolve())
      }
    });
    installGatewayFetch({
      '/api/chia/take-offer': { status: 200, json: { success: true, txId: '0x' + 'ab'.repeat(32), network: 'testnet11' } },
      '/api/chia/status': { status: 200, json: { success: true, network: 'testnet11', height: 4720001, synced: true } },
      '/api/chia/rpc': { status: 200, json: { success: true } }
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renders marketplace header, full-width search, field pills, status pills, and filters NFTs', () => {
    render(
      <WalletProvider>
        <NFTMarketplace />
      </WalletProvider>
    );

    expect(screen.getByPlaceholderText(/Search marketplace for NFTs/i)).toBeInTheDocument();
    expect(screen.getByText(/Quantum Entanglement #007/i)).toBeInTheDocument();
    expect(screen.getByText(/Higgs Field Superposition #042/i)).toBeInTheDocument();

    // Field pill click (#Physics)
    const physicsPill = screen.getByRole('button', { name: /#Physics/i });
    fireEvent.click(physicsPill);

    expect(screen.getByText(/Higgs Field Superposition #042/i)).toBeInTheDocument();
    expect(screen.queryByText(/Quantum Entanglement #007/i)).toBeNull();

    // Reset field filter
    const allFieldPill = screen.getByRole('button', { name: /All Assets/i });
    fireEvent.click(allFieldPill);

    // Status pill click (Auctions)
    const auctionsPill = screen.getByRole('button', { name: /Auctions/i });
    fireEvent.click(auctionsPill);

    expect(screen.getByText(/Higgs Field Superposition #042/i)).toBeInTheDocument();
    expect(screen.queryByText(/Quantum Entanglement #007/i)).toBeNull();

    // Reset status filter
    const allListingsPill = screen.getByRole('button', { name: /All Listings/i });
    fireEvent.click(allListingsPill);

    // Search bar input
    const searchInput = screen.getByPlaceholderText(/Search marketplace for NFTs/i);
    fireEvent.change(searchInput, { target: { value: 'Dark Matter' } });

    expect(screen.getByText(/Dark Matter Halo Simulation #101/i)).toBeInTheDocument();
  });

  it('navigates to detailed NFT view, renders honest local-asset state, and accepts a real fixture offer', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testaddress123' })
    );
    seedProvenanceListing(fixtureListing('offer_1'));

    render(
      <WalletProvider>
        <NFTMarketplace />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 50));
    });

    // Open detail view for the seeded listing
    const cardTitle = screen.getByText(/Quantum Entanglement #007/i);
    fireEvent.click(cardTitle);

    expect(screen.getByText(/← Back to Marketplace & Offers/i)).toBeInTheDocument();
    expect(screen.getByText(/On-Chain Chia Technical Identifiers/i)).toBeInTheDocument();
    expect(screen.getByText(/Attributes & Traits Metadata/i)).toBeInTheDocument();
    expect(screen.getByText(/Provenance & Blockchain Event Ledger/i)).toBeInTheDocument();
    expect(screen.getByText(/Quantum Spin/i)).toBeInTheDocument();

    // Honest local-asset state: the seed never fabricated a launcher or events.
    expect(screen.getAllByText(/not minted on-chain/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByTitle('Copy Launcher ID')).toBeNull();
    expect(screen.getByText(/No on-chain events recorded/i)).toBeInTheDocument();

    // Accept offer from detail view — opens the confirmation modal
    const detailAcceptBtn = screen.getByRole('button', { name: /^Accept$/i });
    fireEvent.click(detailAcceptBtn);

    // Confirmation modal: the seeded listing carries a real fixture offer,
    // so Download .offer and the QR code are available.
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Asset You Will Receive/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/1\.5\s*(T)?XCH/i)).toBeInTheDocument();
    expect(within(dialog).getByText('Seller')).toBeInTheDocument();
    expect(within(dialog).queryByText(/derived from listing metadata/i)).toBeNull();
    expect(within(dialog).getByRole('button', { name: /^Download$/i })).toBeInTheDocument();
    expect(dialog.querySelector('.qrcode-offer')).not.toBeNull();

    expect(within(dialog).getByRole('img', { name: /Quantum Entanglement #007/i })).toBeInTheDocument();

    // Confirming executes the atomic swap via the gateway stub (real txId).
    const confirmBtn = within(dialog).getByRole('button', { name: /^Accept$/i });
    await act(async () => {
      fireEvent.click(confirmBtn);
      await new Promise(r => setTimeout(r, 50));
    });

    expect(screen.getAllByText(/Transaction Successfully Executed!/i)[0]).toBeInTheDocument();

    // Back to list view
    const backBtn = screen.getByRole('button', { name: /← Back to Marketplace & Offers/i });
    fireEvent.click(backBtn);

    expect(screen.getByPlaceholderText(/Search marketplace for NFTs/i)).toBeInTheDocument();
  });

  it('accepting from the list-view card opens the confirmation modal and only swaps on confirm', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testaddress123' })
    );
    seedProvenanceListing(fixtureListing('offer_1'));

    render(
      <WalletProvider>
        <NFTMarketplace />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 50));
    });

    // Accept from the list-view card — must open the confirmation modal,
    // NOT execute the swap immediately.
    const listAcceptBtn = screen.getAllByRole('button', { name: /^Accept$/i })[0];
    fireEvent.click(listAcceptBtn);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Asset You Will Receive/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/1\.5\s*(T)?XCH/i)).toBeInTheDocument();

    expect(within(dialog).getByRole('img', { name: /Quantum Entanglement #007/i })).toBeInTheDocument();

    // Real fixture offer → download + scannable QR available.
    expect(within(dialog).getByRole('button', { name: /^Download$/i })).toBeInTheDocument();
    expect(dialog.querySelector('.qrcode-offer')).not.toBeNull();

    // Cancelling closes the modal without executing the swap.
    fireEvent.click(within(dialog).getByRole('button', { name: /Cancel/i }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryAllByText(/Transaction Successfully Executed!/i)).toHaveLength(0);

    // Reopening and confirming executes the swap exactly once.
    fireEvent.click(screen.getAllByRole('button', { name: /^Accept$/i })[0]);
    const reopenedDialog = screen.getByRole('dialog');
    const confirmBtn = within(reopenedDialog).getByRole('button', { name: /^Accept$/i });
    await act(async () => {
      fireEvent.click(confirmBtn);
      await new Promise(r => setTimeout(r, 50));
    });

    expect(screen.getAllByText(/Transaction Successfully Executed!/i).length).toBe(1);
  });

  it('modal offers a .offer file download when the listing carries a raw offer payload', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testaddress123' })
    );
    seedProvenanceListing(fixtureListing('offer_1'));

    render(
      <WalletProvider>
        <NFTMarketplace />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 50));
    });

    fireEvent.click(screen.getAllByRole('button', { name: /^Accept$/i })[0]);

    const dialog = screen.getByRole('dialog');
    // Parsed fixture payload surfaces fee and nonce; the raw string itself is not dumped.
    expect(within(dialog).getByText('0.002 XCH')).toBeInTheDocument();
    expect(within(dialog).getByText('a1b2c3d4e5f6g7')).toBeInTheDocument();
    expect(within(dialog).queryByText(/derived from listing metadata/i)).not.toBeInTheDocument();

    // Offer file is presented as a scannable QR for offline acceptance
    // in a third-party Chia wallet, with creation timestamp positioned within the QR text block.
    const qr = dialog.querySelector('.qrcode-offer');
    expect(qr).not.toBeNull();
    expect(qr.querySelector('path')).not.toBeNull();
    const qrContainer = qr.closest('.flex');
    expect(within(qrContainer).getByText(/Offer created:/i)).toBeInTheDocument();
    expect(within(qrContainer).getByText('Accept Offline')).toBeInTheDocument();

    // Download .offer triggers a file download named after the slugified asset.
    const createObjectURL = vi.fn(() => 'blob:mock-offer');
    const revokeObjectURL = vi.fn();
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    try {
      fireEvent.click(within(dialog).getByRole('button', { name: /Download/i }));

      expect(createObjectURL).toHaveBeenCalledTimes(1);
      const anchor = anchorClick.mock.instances[0];
      expect(anchor.download).toBe('quantum-entanglement-007.offer');
      expect(anchor.href).toBe('blob:mock-offer');
    } finally {
      anchorClick.mockRestore();
    }

    // The object URL is released by the deferred cleanup.
    await act(async () => {
      await new Promise(r => setTimeout(r, 1100));
    });
    expect(revokeObjectURL).toHaveBeenCalledTimes(1);

    delete URL.createObjectURL;
    delete URL.revokeObjectURL;
  });

  it('create tab honestly reports that offer generation is unavailable in-browser', () => {
    render(
      <WalletProvider>
        <NFTMarketplace initialTab="create" />
      </WalletProvider>
    );

    expect(screen.getByText(/Offer generation unavailable in-browser/i)).toBeInTheDocument();
    expect(screen.getByText(/never fabricates offer payloads/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Generate Encrypted Offer String/i })).toBeNull();
  });

  it('import tab parses a real offer and degrades honestly when the wallet cannot execute', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1maker123' })
    );

    render(
      <WalletProvider>
        <NFTMarketplace initialTab="import" />
      </WalletProvider>
    );

    const validOffer = buildFixtureOffer({
      maker: 'xch1testmaker',
      offered: { type: 'NFT', amount: 1, id: 'nft_fixture_99', name: 'Quantum NFT #99' },
      requested: { type: 'XCH', amount: 2.5, name: 'XCH' }
    });

    const textarea = screen.getByPlaceholderText(/Paste offer1\.\.\. payload string/i);
    fireEvent.change(textarea, { target: { value: validOffer } });

    const parseBtn = screen.getByRole('button', { name: /Parse Offer Payload/i });
    fireEvent.click(parseBtn);

    expect(screen.getByText(/Parsed Atomic Offer Summary/i)).toBeInTheDocument();

    // Wallet wedge: the gateway rejects with the real 409 unsynced error.
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error: 'Wallet needs to be fully synced before executing offers.' })
    }));

    const executeBtn = screen.getByRole('button', { name: /Execute Atomic Swap On-Chain/i });
    await act(async () => {
      fireEvent.click(executeBtn);
      await new Promise(r => setTimeout(r, 50));
    });

    expect(screen.getByText(/Transaction Execution Failed/i)).toBeInTheDocument();
    expect(screen.getByText(/fully synced/i)).toBeInTheDocument();
  });

  it('keeps accepted offer and provenance state in show view across reload/remount', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testaddress123' })
    );
    seedProvenanceListing(fixtureListing('offer_1'));

    const { unmount } = render(
      <WalletProvider>
        <NFTMarketplace initialSlug="quantum-entanglement-007" />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 50));
    });

    const acceptBtn = screen.getByRole('button', { name: /^Accept$/i });
    expect(acceptBtn).toBeInTheDocument();

    fireEvent.click(acceptBtn);
    const dialog = screen.getByRole('dialog');
    const confirmBtn = within(dialog).getByRole('button', { name: /^Accept$/i });
    await act(async () => {
      fireEvent.click(confirmBtn);
      await new Promise(r => setTimeout(r, 50));
    });

    expect(screen.getByText(/Transaction Successfully Executed!/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /OFFER COMPLETED \(NFT IN WALLET\)/i })).toBeDisabled();
    expect(screen.getByText(/Atomic Swap Accepted \(\.offer\)/i)).toBeInTheDocument();

    unmount();

    // Re-render to simulate page reload/refresh — the persisted store drives state.
    render(
      <WalletProvider>
        <NFTMarketplace initialSlug="quantum-entanglement-007" />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 100));
    });

    const buttonAfterRefresh = screen.getByRole('button', { name: /OFFER COMPLETED \(NFT IN WALLET\)/i });
    expect(buttonAfterRefresh).toBeInTheDocument();
    expect(buttonAfterRefresh).toBeDisabled();
    expect(screen.getByText(/Atomic Swap Accepted \(\.offer\)/i)).toBeInTheDocument();
  });

  it('keeps accepted offer and provenance state across reload for offer_4 (Cryogenic Qubit Coherence Pass #009)', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testaddress123' })
    );
    seedProvenanceListing(fixtureListing('offer_4', {
      title: 'Cryogenic Qubit Coherence Pass #009',
      field: 'Physics',
      price: '0.8',
      offered: { type: 'NFT', amount: 1, id: 'nft_fixture_009', name: 'Cryogenic Qubit Coherence Pass #009' },
      requested: { type: 'XCH', amount: 0.8, name: 'XCH' }
    }));

    const { unmount } = render(
      <WalletProvider>
        <NFTMarketplace initialSlug="cryogenic-qubit-coherence-pass-009" />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 50));
    });

    const acceptBtn = screen.getByRole('button', { name: /^Accept$/i });
    expect(acceptBtn).toBeInTheDocument();

    fireEvent.click(acceptBtn);
    const dialog = screen.getByRole('dialog');
    const confirmBtn = within(dialog).getByRole('button', { name: /^Accept$/i });
    await act(async () => {
      fireEvent.click(confirmBtn);
      await new Promise(r => setTimeout(r, 50));
    });

    expect(screen.getByText(/Transaction Successfully Executed!/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /OFFER COMPLETED \(NFT IN WALLET\)/i })).toBeDisabled();
    expect(screen.getByText(/Atomic Swap Accepted \(\.offer\)/i)).toBeInTheDocument();

    unmount();

    render(
      <WalletProvider>
        <NFTMarketplace initialSlug="cryogenic-qubit-coherence-pass-009" />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 100));
    });

    const buttonAfterRefresh = screen.getByRole('button', { name: /OFFER COMPLETED \(NFT IN WALLET\)/i });
    expect(buttonAfterRefresh).toBeInTheDocument();
    expect(buttonAfterRefresh).toBeDisabled();
    expect(screen.getByText(/Atomic Swap Accepted \(\.offer\)/i)).toBeInTheDocument();
  });

  it('resets forSale flag when offer is accepted and removes sold NFT from the market view', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1buyer123' })
    );
    seedProvenanceListing(fixtureListing('offer_1'));

    render(
      <WalletProvider>
        <NFTMarketplace />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 50));
    });

    // 1. Quantum Entanglement #007 is initially available and displayed
    expect(screen.getByText(/Quantum Entanglement #007/i)).toBeInTheDocument();

    // 2. Accept offer from list-view card
    const acceptBtns = screen.getAllByRole('button', { name: /^Accept$/i });
    fireEvent.click(acceptBtns[0]);

    // 3. Confirm atomic swap
    const dialog = screen.getByRole('dialog');
    const confirmBtn = within(dialog).getByRole('button', { name: /^Accept$/i });
    await act(async () => {
      fireEvent.click(confirmBtn);
      await new Promise(r => setTimeout(r, 50));
    });

    expect(screen.getByText(/Transaction Successfully Executed!/i)).toBeInTheDocument();

    // 4. The sold NFT must no longer be displayed in the active marketplace explore view!
    // Heading in listing card is removed
    expect(screen.queryByRole('heading', { name: /Quantum Entanglement #007/i })).toBeNull();

    // Other unsold NFTs remain visible
    expect(screen.getByText(/Higgs Field Superposition #042/i)).toBeInTheDocument();
  });
});
