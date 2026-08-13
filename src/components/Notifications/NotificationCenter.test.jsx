import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import NotificationCenter from './NotificationCenter';

describe('NotificationCenter Component', () => {
  it('renders notifications list and filters by category', () => {
    render(<NotificationCenter />);

    expect(screen.getByText(/Web3 Notification Signals/i)).toBeInTheDocument();
    expect(screen.getByText(/Chia Offer Executed Successfully/i)).toBeInTheDocument();

    // Filter by Swaps
    const swapsTab = screen.getByRole('button', { name: /^Swaps$/i });
    fireEvent.click(swapsTab);

    expect(screen.getByText(/Chia Offer Executed Successfully/i)).toBeInTheDocument();
    expect(screen.queryByText(/DataLayer Merkle Store Replicated/i)).toBeNull();
  });

  it('marks all notifications as read and clears all notifications', () => {
    render(<NotificationCenter />);

    const markReadBtn = screen.getByRole('button', { name: /Mark All Read/i });
    fireEvent.click(markReadBtn);

    const clearAllBtn = screen.getByRole('button', { name: /Clear All/i });
    fireEvent.click(clearAllBtn);

    expect(screen.getByText(/No notification signals found/i)).toBeInTheDocument();
  });

  it('opens notification detail modal on click, shows signal triggers, toggles read status and navigates to target tab', () => {
    const setActiveTabMock = vi.fn();
    render(<NotificationCenter setActiveTab={setActiveTabMock} />);

    // Click notification item -> Opens Modal
    const notifItem = screen.getByText(/Chia Offer Executed Successfully/i);
    fireEvent.click(notifItem);

    // Verify modal header & trigger details summary
    expect(screen.getByText(/Signal Trigger & On-Chain Event Summary/i)).toBeInTheDocument();
    expect(screen.getByText(/Atomic swap executed via Chia Testnet11/i)).toBeInTheDocument();
    expect(screen.getByText(/Block #421,980/i)).toBeInTheDocument();

    // Test Mark as Unread in modal
    const markUnreadBtn = screen.getAllByRole('button', { name: /Mark as Unread/i })[0];
    fireEvent.click(markUnreadBtn);
    expect(screen.getAllByRole('button', { name: /Mark as Read/i }).length).toBeGreaterThan(0);

    // Click target tab action button
    const actionBtn = screen.getByRole('button', { name: /Inspect Purchased NFT in Market/i });
    fireEvent.click(actionBtn);
    expect(setActiveTabMock).toHaveBeenCalledWith('nfts');
  });
});
