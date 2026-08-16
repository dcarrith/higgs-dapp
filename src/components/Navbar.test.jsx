import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Navbar from './Navbar';
import { WalletProvider } from '../context/WalletContext';

describe('Navbar Component', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  it('renders brand and navigates to home tab when brand is clicked', () => {
    const setActiveTabMock = vi.fn();
    render(
      <WalletProvider>
        <Navbar activeTab="feed" setActiveTab={setActiveTabMock} />
      </WalletProvider>
    );

    const brands = screen.getAllByText(/HIGGS/i);
    fireEvent.click(brands[0]);
    expect(setActiveTabMock).toHaveBeenCalledWith('home');
  });

  it('renders primary navigation tabs and opens mobile drawer menu', () => {
    const setActiveTabMock = vi.fn();
    render(
      <WalletProvider>
        <Navbar activeTab="feed" setActiveTab={setActiveTabMock} />
      </WalletProvider>
    );

    const marketButtons = screen.getAllByRole('button', { name: /Market/i });
    fireEvent.click(marketButtons[0]);
    expect(setActiveTabMock).toHaveBeenCalledWith('market');

    // Toggle mobile menu drawer
    const menuToggle = screen.getByLabelText('Toggle mobile menu');
    fireEvent.click(menuToggle);

    // Click mobile drawer nav item
    const mobileGroupsBtn = screen.getAllByRole('button', { name: /Groups/i })[1];
    fireEvent.click(mobileGroupsBtn);
    expect(setActiveTabMock).toHaveBeenCalledWith('groups');
  });

  it('triggers onOpenComposer when Boson creator button is clicked and navigates when Particle button is clicked', () => {
    const onOpenComposerMock = vi.fn();
    const setActiveTabMock = vi.fn();
    render(
      <WalletProvider>
        <Navbar activeTab="home" setActiveTab={setActiveTabMock} onOpenComposer={onOpenComposerMock} />
      </WalletProvider>
    );

    const composerBtn = screen.getAllByTitle('Emit Boson')[0];
    fireEvent.click(composerBtn);
    expect(onOpenComposerMock).toHaveBeenCalled();

    const particleBtn = screen.getAllByTitle('Write Particle Article')[0];
    fireEvent.click(particleBtn);
    expect(setActiveTabMock).toHaveBeenCalledWith('fermions');
  });

  it('renders Connect Wallet button when disconnected, and token-gated admin icon when connected with HIGGS tokens', () => {
    const setActiveTabMock = vi.fn();
    render(
      <WalletProvider>
        <Navbar activeTab="home" setActiveTab={setActiveTabMock} />
      </WalletProvider>
    );

    const connectBtn = screen.getAllByRole('button', { name: /Connect Wallet/i })[0];
    expect(connectBtn).toBeInTheDocument();

    // Connect wallet (default mock balances include catTokens: 5000 HIGGS)
    fireEvent.click(connectBtn);

    // Verify Profile Pill user handle
    expect(screen.getAllByText(/Node Operator/i)[0]).toBeInTheDocument();

    // Profile card click navigates to profile tab
    const profileCard = screen.getAllByTitle(/View Wallet & Profile/i)[0];
    fireEvent.click(profileCard);
    expect(setActiveTabMock).toHaveBeenCalledWith('profile');

    // Notifications icon click in profile pill
    const notifBtn = screen.getAllByTitle(/Notifications/i)[0];
    fireEvent.click(notifBtn);
    expect(setActiveTabMock).toHaveBeenCalledWith('notifications');

    // Token-gated Admin icon click in profile pill
    const adminBtn = screen.getAllByTitle(/Admin Dashboard \(Higgs Global DAO Member\)/i)[0];
    fireEvent.click(adminBtn);
    expect(setActiveTabMock).toHaveBeenCalledWith('admin');

    // Disconnect wallet click in profile pill
    const disconnectBtn = screen.getAllByTitle(/Disconnect Wallet/i)[0];
    fireEvent.click(disconnectBtn);
  });

  it('connects wallet from mobile drawer when disconnected and clicks drawer profile pill icons when connected', () => {
    const setActiveTabMock = vi.fn();
    render(
      <WalletProvider>
        <Navbar activeTab="home" setActiveTab={setActiveTabMock} />
      </WalletProvider>
    );

    const menuToggle = screen.getByLabelText('Toggle mobile menu');
    fireEvent.click(menuToggle);

    const mobileConnectBtn = screen.getAllByRole('button', { name: /Connect Wallet/i })[1];
    fireEvent.click(mobileConnectBtn);

    // Re-open mobile menu
    fireEvent.click(menuToggle);

    // Click mobile profile pill notifications icon
    const mobileNotifBtns = screen.getAllByTitle(/Notifications/i);
    fireEvent.click(mobileNotifBtns[mobileNotifBtns.length - 1]);
    expect(setActiveTabMock).toHaveBeenCalledWith('notifications');
  });
});
