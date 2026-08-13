import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import App from './App';

describe('App Component', () => {
  it('renders App layout with initial home tab and navigates across all tabs', () => {
    const { container } = render(<App />);

    expect(screen.getByText(/HIGGS.GLOBAL/i)).toBeInTheDocument();
    expect(screen.getByText(/Chia Testnet11 Protocol v2.5.3/i)).toBeInTheDocument();

    // Navigate to Feed
    const feedButtons = screen.getAllByRole('button', { name: /Feed/i });
    fireEvent.click(feedButtons[0]);
    expect(screen.getByPlaceholderText(/What's happening in your quantum node/i)).toBeInTheDocument();

    // Navigate to Particles
    const fermionsButtons = screen.getAllByRole('button', { name: /Particles/i });
    fireEvent.click(fermionsButtons[0]);
    expect(screen.getByPlaceholderText(/Search particle articles, research titles/i)).toBeInTheDocument();

    // Navigate to Explore
    const exploreButtons = screen.getAllByRole('button', { name: /Explore/i });
    fireEvent.click(exploreButtons[0]);
    expect(screen.getByPlaceholderText(/Search keywords, Merkle hashes/i)).toBeInTheDocument();

    // Navigate to Market
    const marketButtons = screen.getAllByRole('button', { name: /Market/i });
    fireEvent.click(marketButtons[0]);
    expect(screen.getByPlaceholderText(/Search marketplace for NFTs/i)).toBeInTheDocument();

    // Navigate to DataLayer
    const datalayerButtons = screen.getAllByRole('button', { name: /DataLayer/i });
    fireEvent.click(datalayerButtons[0]);
    expect(screen.getByText(/Chia DataLayer & DIG Network Inspector/i)).toBeInTheDocument();

    // Navigate to DIG Mirrors
    const digMirrorsButtons = screen.getAllByRole('button', { name: /DIG Mirrors/i });
    fireEvent.click(digMirrorsButtons[0]);
    expect(screen.getByText(/DIG P2P Mirror Nodes Diagnostics/i)).toBeInTheDocument();

    // Navigate to Groups
    const groupsButtons = screen.getAllByRole('button', { name: /Groups/i });
    fireEvent.click(groupsButtons[0]);
    expect(screen.getByPlaceholderText(/Scan matrix for specific neural frequencies/i)).toBeInTheDocument();

    // Connect wallet first to enable profile pill icons
    const connectBtn = screen.getAllByRole('button', { name: /Connect Wallet/i })[0];
    fireEvent.click(connectBtn);

    // Navigate to Notifications via profile pill icon
    const notificationsButtons = screen.getAllByTitle(/Notifications/i);
    fireEvent.click(notificationsButtons[0]);
    expect(screen.getByText(/Web3 Notification Signals/i)).toBeInTheDocument();

    // Navigate to My Wallet via profile pill click
    const profileButtons = screen.getAllByTitle(/View Wallet & Profile/i);
    fireEvent.click(profileButtons[0]);
    expect(screen.getAllByText(/Node Operator/i)[0]).toBeInTheDocument();

    // Open particle composer modal from Navbar
    const composerBtn = screen.getByTitle('Emit Boson');
    fireEvent.click(composerBtn);
    expect(screen.getByText(/Universal Quantum Particle Composer/i)).toBeInTheDocument();
  });

  it('updates window location hash and responds to popstate back/forward navigation', () => {
    render(<App />);

    const exploreButtons = screen.getAllByRole('button', { name: /Explore/i });
    fireEvent.click(exploreButtons[0]);
    expect(window.location.hash).toBe('#/explore');
    expect(screen.getByPlaceholderText(/Search keywords, Merkle hashes/i)).toBeInTheDocument();

    // Trigger hashchange/popstate event back to fermions
    window.location.hash = '#/fermions';
    fireEvent(window, new Event('hashchange'));
    expect(screen.getByPlaceholderText(/Search particle articles, research titles/i)).toBeInTheDocument();
  });

  it('supports direct deep-linking with clean URL slugs', () => {
    window.location.hash = '#/fermions/datalayer-merkle-tree-state-reconciliations-in-superposition';
    render(<App />);

    expect(screen.getByText(/DataLayer Merkle Tree State Reconciliations in Superposition/i)).toBeInTheDocument();
    expect(screen.getByText(/Back to Research Archive/i)).toBeInTheDocument();
  });
});
