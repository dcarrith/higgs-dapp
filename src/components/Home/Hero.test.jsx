import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Hero from './Hero';
import { WalletProvider } from '../../context/WalletContext';

describe('Hero Component', () => {
  it('renders title, metrics, and pillars correctly', () => {
    const setActiveTabMock = vi.fn();
    render(
      <WalletProvider>
        <Hero setActiveTab={setActiveTabMock} />
      </WalletProvider>
    );

    expect(screen.getByText(/HIGGS.GLOBAL/i)).toBeInTheDocument();
    expect(screen.getByText(/DataLayer Stores/i)).toBeInTheDocument();
    expect(screen.getByText(/DIG Peer Nodes/i)).toBeInTheDocument();
    expect(screen.getByText(/Quantum Superposition Pillars/i)).toBeInTheDocument();
  });

  it('triggers setActiveTab when CTA buttons are clicked', () => {
    const setActiveTabMock = vi.fn();
    render(
      <WalletProvider>
        <Hero setActiveTab={setActiveTabMock} />
      </WalletProvider>
    );

    const feedBtn = screen.getByRole('button', { name: /Observe the Feed/i });
    fireEvent.click(feedBtn);
    expect(setActiveTabMock).toHaveBeenCalledWith('feed');

    const nftsBtn = screen.getByRole('button', { name: /Explore the Fields/i });
    fireEvent.click(nftsBtn);
    expect(setActiveTabMock).toHaveBeenCalledWith('nfts');
  });
});
