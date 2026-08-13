import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { WalletProvider } from '../../context/WalletContext';
import ExploreHub from './ExploreHub';

describe('ExploreHub Component', () => {
  it('renders search bar, Popular Fields, Trending Bosons, Suggested Explorers, and universal matrix grid', () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testaddress123' })
    );

    const setActiveTabMock = vi.fn();
    render(
      <WalletProvider>
        <ExploreHub setActiveTab={setActiveTabMock} />
      </WalletProvider>
    );

    expect(screen.getByPlaceholderText(/Search keywords, Merkle hashes/i)).toBeInTheDocument();

    // Verify Popular Fields
    expect(screen.getByText(/#Physics/i)).toBeInTheDocument();
    expect(screen.getAllByText(/#Astrophysics/i)[0]).toBeInTheDocument();

    const physicsPill = screen.getByRole('button', { name: /#Physics/i });
    fireEvent.click(physicsPill);

    // Verify Trending Bosons
    expect(screen.getByText(/Trending Bosons/i)).toBeInTheDocument();

    // Verify Suggested Explorers and toggle follow when connected
    expect(screen.getByText(/Suggested Explorers/i)).toBeInTheDocument();
    const followBtns = screen.getAllByRole('button', { name: /^Follow$/i });
    fireEvent.click(followBtns[0]);
    expect(screen.getAllByText(/^Unfollow$/i)[0]).toBeInTheDocument();

    // Reset field filter to All Fields
    const allFieldsPill = screen.getByRole('button', { name: /All Fields/i });
    fireEvent.click(allFieldsPill);

    // Search input filtering
    const searchInput = screen.getByPlaceholderText(/Search keywords, Merkle hashes/i);
    fireEvent.change(searchInput, { target: { value: 'Merkle' } });

    expect(screen.getByText(/Quantum Superposition Metadata Store/i)).toBeInTheDocument();
    expect(screen.queryByText(/Quantum Entanglement #007 Offer/i)).toBeNull();

    // Clear search
    fireEvent.change(searchInput, { target: { value: '' } });

    // Category filter tab click
    const offerFilter = screen.getByRole('button', { name: /^Offers$/i });
    fireEvent.click(offerFilter);

    // Item card click
    const itemCard = screen.getByText(/Quantum Entanglement #007 Offer/i);
    fireEvent.click(itemCard);
    expect(setActiveTabMock).toHaveBeenCalledWith('market', 'Quantum Entanglement #007 Offer');
  });

  it('navigates to appropriate view when clicking trending boson, user profile link, or suggested explorer card', () => {
    const onNavigateMock = vi.fn();
    render(
      <WalletProvider>
        <ExploreHub onNavigate={onNavigateMock} />
      </WalletProvider>
    );

    // Click Trending Boson card body -> feed tab
    const tbCardText = screen.getByText(/Achieved sub-20ms Merkle tree reconciliation speed/i);
    fireEvent.click(tbCardText);
    expect(onNavigateMock).toHaveBeenCalledWith('feed', 'Achieved sub-20ms Merkle tree reconciliation speed across 100 DIG mirror nodes on testnet11!');

    // Click Trending Boson author header -> profile tab
    const authorHeader = screen.getByTitle(/View Dr. Quantum's profile/i);
    fireEvent.click(authorHeader);
    expect(onNavigateMock).toHaveBeenCalledWith('profile', '@DrQuantum');

    // Click Suggested Explorer card body -> profile tab
    const userCard = screen.getAllByText(/^Dr\. Quantum$/i)[1];
    fireEvent.click(userCard);
    expect(onNavigateMock).toHaveBeenCalledWith('profile', '@DrQuantum');
  });
});
