import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import NFTMarketplace from './NFTMarketplace';
import { WalletProvider } from '../../context/WalletContext';

import { createChiaOffer } from '../../services/chiaOfferService';
import { inMemoryStoreRelay } from '../../services/digNetworkService';

describe('NFTMarketplace Component', () => {
  beforeEach(() => {
    localStorage.clear();
    inMemoryStoreRelay.clear();
    window.scrollTo = vi.fn();
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockImplementation(() => Promise.resolve())
      }
    });
    vi.spyOn(window, 'alert').mockImplementation(() => {});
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

  it('navigates to detailed NFT provenance view, verifies Launcher ID, traits, provenance ledger, and accepts offer', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testaddress123' })
    );

    render(
      <WalletProvider>
        <NFTMarketplace />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 50));
    });

    // Open detail view for first NFT card
    const cardTitle = screen.getByText(/Quantum Entanglement #007/i);
    fireEvent.click(cardTitle);

    expect(screen.getByText(/← Back to Marketplace & Offers/i)).toBeInTheDocument();
    expect(screen.getByText(/On-Chain Chia Technical Identifiers/i)).toBeInTheDocument();
    expect(screen.getByText(/Attributes & Traits Metadata/i)).toBeInTheDocument();
    expect(screen.getByText(/Provenance & Blockchain Event Ledger/i)).toBeInTheDocument();
    expect(screen.getByText(/Quantum Spin/i)).toBeInTheDocument();
    expect(screen.getByText(/Minted on Chia Testnet11/i)).toBeInTheDocument();

    // Copy Launcher ID
    const copyBtn = screen.getByTitle('Copy Launcher ID');
    fireEvent.click(copyBtn);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      'nft1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0q9w8e7r6t5y4u3i2'
    );

    // Accept offer from detail view — opens the confirmation modal
    const detailAcceptBtn = screen.getByRole('button', { name: /^Accept$/i });
    fireEvent.click(detailAcceptBtn);

    // Confirmation modal — compact review surface: asset name on top,
    // artwork with the price pill overlaid, seller details. Every valid listing carries
    // an authentic Chia .offer payload, with Download .offer and QR code available.
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Asset You Will Receive/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/1\.5\s*(T)?XCH/i)).toBeInTheDocument();
    expect(within(dialog).getByText('Seller')).toBeInTheDocument();
    expect(within(dialog).queryByText(/derived from listing metadata/i)).toBeNull();
    expect(within(dialog).getByRole('button', { name: /^Download$/i })).toBeInTheDocument();
    // Authentic raw .offer payload → scannable QR is rendered.
    expect(dialog.querySelector('.qrcode-offer')).not.toBeNull();

    // The backdrop fully covers the listing, so the modal itself must show
    // the NFT artwork to confirm which asset the user is about to accept.
    expect(within(dialog).getByRole('img', { name: /Quantum Entanglement #007/i })).toBeInTheDocument();

    // Confirming executes the atomic swap via modal Accept button
    const confirmBtn = within(dialog).getByRole('button', { name: /^Accept$/i });
    fireEvent.click(confirmBtn);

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

    // Modal shows the NFT artwork so the user can confirm the exact listing.
    expect(within(dialog).getByRole('img', { name: /Quantum Entanglement #007/i })).toBeInTheDocument();

    // Every valid offer allows download and scannable QR.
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
    fireEvent.click(confirmBtn);

    expect(screen.getAllByText(/Transaction Successfully Executed!/i).length).toBe(1);
  });

  it('modal offers a .offer file download when the listing carries a raw offer payload', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testaddress123' })
    );

    // Seed the DIG provenance store with a listing whose rawOffer is a real
    // Chia offer string (offer1 prefix + base64 JSON payload).
    const offerData = {
      version: 1,
      timestamp: 1785679200000,
      maker: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
      offered: { type: 'NFT', amount: 1, id: 'nft1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0q9w8e7r6t5y4u3i2', name: 'Quantum Entanglement #007' },
      requested: { type: 'XCH', amount: 1.5, name: 'XCH' },
      fee: 0.002,
      nonce: 'a1b2c3d4e5f6g7'
    };
    const rawOffer = `offer1${btoa(JSON.stringify(offerData)).replace(/=/g, '')}`;
    const nftWithRawOffer = {
      id: 'offer_raw',
      title: 'Quantum Entanglement #007',
      collection: 'Higgs Quantum Superposition',
      field: 'DataLayer',
      assetType: 'nft',
      image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80',
      maker: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0',
      makerName: 'Dr. Quantum',
      price: '1.5',
      listingType: 'buy_now',
      description: 'Authentic 3D Quantum Entanglement digital artifact registered on Chia DataLayer.',
      rawOffer
    };
    localStorage.setItem('higgs_dapp_datastores', JSON.stringify([
      {
        storeName: 'Higgs NFT Provenance Ledger',
        storeId: 'st_higgs_nft_seed',
        type: 'nft_provenance',
        records_count: '1',
        kvPairs: {
          contract: '0xhiggs_nft_master',
          type: 'nft_provenance',
          records_count: '1',
          payload: JSON.stringify([nftWithRawOffer])
        }
      }
    ]));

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
    // Parsed payload surfaces fee and nonce; the raw string itself is not dumped.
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

  it('generates offer file string in create tab and copies to clipboard', () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1maker123' })
    );

    render(
      <WalletProvider>
        <NFTMarketplace initialTab="create" />
      </WalletProvider>
    );

    const nftInput = screen.getByDisplayValue('Quantum Higgs #001');
    fireEvent.change(nftInput, { target: { value: 'Superposition #999' } });

    const priceInput = screen.getByDisplayValue('2.5');
    fireEvent.change(priceInput, { target: { value: '5.0' } });

    const generateBtn = screen.getByRole('button', { name: /Generate Encrypted Offer String/i });
    fireEvent.click(generateBtn);

    expect(screen.getByText(/Generated Atomic .offer String:/i)).toBeInTheDocument();

    const copyBtn = screen.getByRole('button', { name: /Copy Offer String/i });
    fireEvent.click(copyBtn);
    expect(navigator.clipboard.writeText).toHaveBeenCalled();
  });

  it('parses and accepts input offer in import tab', () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1maker123' })
    );

    render(
      <WalletProvider>
        <NFTMarketplace initialTab="import" />
      </WalletProvider>
    );

    const validOffer = createChiaOffer({
      makerAddress: 'xch1testmaker',
      offered: { name: 'Quantum NFT #99', type: 'NFT', amount: 1 },
      requested: { name: 'XCH', type: 'XCH', amount: 2.5 }
    });

    const textarea = screen.getByPlaceholderText(/Paste offer1... payload string/i);
    fireEvent.change(textarea, { target: { value: validOffer } });

    const parseBtn = screen.getByRole('button', { name: /Parse Offer Payload/i });
    fireEvent.click(parseBtn);

    expect(screen.getByText(/Parsed Atomic Offer Summary/i)).toBeInTheDocument();

    const executeBtn = screen.getByRole('button', { name: /Execute Atomic Swap On-Chain/i });
    fireEvent.click(executeBtn);

    expect(screen.getByText(/Transaction Successfully Executed!/i)).toBeInTheDocument();
  });

  it('keeps accepted offer and provenance state in show view across reload/remount', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testaddress123' })
    );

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
    fireEvent.click(confirmBtn);

    expect(screen.getByText(/Transaction Successfully Executed!/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /OFFER COMPLETED \(NFT IN WALLET\)/i })).toBeDisabled();
    expect(screen.getByText(/Atomic Swap Accepted \(\.offer\)/i)).toBeInTheDocument();

    unmount();

    // Re-render to simulate page reload/refresh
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
    fireEvent.click(confirmBtn);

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
    fireEvent.click(confirmBtn);

    expect(screen.getByText(/Transaction Successfully Executed!/i)).toBeInTheDocument();

    // 4. The sold NFT must no longer be displayed in the active marketplace explore view!
    // Heading in listing card is removed
    expect(screen.queryByRole('heading', { name: /Quantum Entanglement #007/i })).toBeNull();

    // Other unsold NFTs remain visible
    expect(screen.getByText(/Higgs Field Superposition #042/i)).toBeInTheDocument();
  });
});
