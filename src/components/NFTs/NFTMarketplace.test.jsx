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
    const detailAcceptBtn = screen.getByRole('button', { name: /Accept Offer \(Swap 1.5 XCH\)/i });
    fireEvent.click(detailAcceptBtn);

    // Confirmation modal surfaces human-readable offer details for review.
    // The listing is partially-seeded test data (price but no raw .offer payload),
    // so the modal derives the details from listing metadata and notes the missing payload.
    expect(screen.getByText(/Accept Atomic Offer/i)).toBeInTheDocument();
    expect(screen.getByText(/Asset You Will Receive/i)).toBeInTheDocument();
    expect(screen.getByText(/Total Price to Pay/i)).toBeInTheDocument();
    expect(screen.getByText('Seller')).toBeInTheDocument();
    expect(screen.getAllByText(/1\.5 XCH/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/partially-seeded test data/i)).toBeInTheDocument();

    // The backdrop fully covers the listing, so the modal itself must show
    // the NFT artwork to confirm which asset the user is about to accept.
    const detailModal = screen.getByText(/Accept Atomic Offer/i).closest('.holographic-panel');
    expect(within(detailModal).getByRole('img', { name: /Quantum Entanglement #007/i })).toBeInTheDocument();

    // Confirming executes the atomic swap
    const confirmBtn = screen.getByRole('button', { name: /Confirm & Accept Offer/i });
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
    const listAcceptBtn = screen.getByRole('button', { name: /Accept Offer \(1\.5 XCH\)/i });
    fireEvent.click(listAcceptBtn);

    expect(screen.getByText(/Accept Atomic Offer/i)).toBeInTheDocument();
    expect(screen.getByText(/Asset You Will Receive/i)).toBeInTheDocument();
    expect(screen.getByText(/Total Price to Pay/i)).toBeInTheDocument();

    // Modal shows the NFT artwork so the user can confirm the exact listing.
    const listModal = screen.getByText(/Accept Atomic Offer/i).closest('.holographic-panel');
    expect(within(listModal).getByRole('img', { name: /Quantum Entanglement #007/i })).toBeInTheDocument();

    // Cancelling closes the modal without executing the swap.
    const cancelBtn = screen.getByRole('button', { name: /Cancel/i });
    fireEvent.click(cancelBtn);

    expect(screen.queryByText(/Accept Atomic Offer/i)).toBeNull();
    expect(screen.queryAllByText(/Transaction Successfully Executed!/i)).toHaveLength(0);

    // Reopening and confirming executes the swap exactly once.
    fireEvent.click(screen.getByRole('button', { name: /Accept Offer \(1\.5 XCH\)/i }));
    const confirmBtn = screen.getByRole('button', { name: /Confirm & Accept Offer/i });
    fireEvent.click(confirmBtn);

    expect(screen.getAllByText(/Transaction Successfully Executed!/i).length).toBe(1);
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
});
