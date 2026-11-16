import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Navbar from '../Navbar';
import ChiaGamingArena from './ChiaGamingArena';
import { WalletProvider } from '../../context/WalletContext';
import { startKrunkMatch } from '../../services/chiaGamingService';

describe('ChiaGamingArena & Renamed Arena Navigation', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('displays renamed "Arena" item in left navigation and routes to arena', () => {
    const setActiveTabMock = vi.fn();
    render(
      <WalletProvider>
        <Navbar activeTab="feed" setActiveTab={setActiveTabMock} />
      </WalletProvider>
    );

    expect(screen.queryByRole('button', { name: /Poker Arena/i })).toBeNull();
    const arenaButtons = screen.getAllByRole('button', { name: /^Arena$/i });
    expect(arenaButtons.length).toBeGreaterThan(0);
    fireEvent.click(arenaButtons[0]);
    expect(setActiveTabMock).toHaveBeenCalledWith('arena');
  });

  it('plays California Poker, Merkle Battleship (with arrow-key spatial nav), War, Krunk, and settles State Channel', () => {
    startKrunkMatch({ playerHandle: '@citizen', opponentHandle: '@bram_peer', forcedSecretWord: 'QUARK' });

    render(
      <WalletProvider>
        <ChiaGamingArena />
      </WalletProvider>
    );

    expect(screen.getByText(/Chia P2P Gaming Arena/i)).toBeInTheDocument();

    // 1. Switch to California Poker tab & execute 4-card swap
    fireEvent.click(screen.getByRole('tab', { name: /California Poker/i }));
    fireEvent.click(screen.getByRole('button', { name: /Auto-Pick 4 Lowest/i }));
    fireEvent.click(screen.getByRole('button', { name: /Commit & Swap 4 Cards/i }));
    expect(screen.getByRole('button', { name: /Deal Next CalPoker Round/i })).toBeInTheDocument();

    // 2. Switch to Merkle Battleship tab, test 2D arrow-key roving focus, and fire torpedo
    fireEvent.click(screen.getByRole('tab', { name: /Merkle Battleship/i }));
    const sectorA1 = screen.getByRole('button', { name: /Enemy sector A1/i });
    sectorA1.focus();
    fireEvent.keyDown(sectorA1, { key: 'ArrowRight' });
    const sectorA2 = screen.getByRole('button', { name: /Enemy sector A2/i });
    expect(sectorA2).toHaveAttribute('tabindex', '0');
    fireEvent.click(sectorA2);
    expect(screen.getByText(/Turns: 1/i)).toBeInTheDocument();

    // 3. Switch to Cryptographic War & flip battle card
    fireEvent.click(screen.getByRole('tab', { name: /Cryptographic War/i }));
    fireEvent.click(screen.getByRole('button', { name: /Flip Battle Card/i }));
    expect(screen.getAllByText(/ROUND #1/i).length).toBeGreaterThan(0);

    // 4. Switch to Krunk Word Duel & crack word
    fireEvent.click(screen.getByRole('tab', { name: /Krunk Word Duel/i }));
    const guessInput = screen.getByLabelText(/5-letter Krunk guess/i);
    fireEvent.change(guessInput, { target: { value: 'QUARK' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Clue/i }));
    expect(screen.getByRole('button', { name: /New Salted Krunk Duel/i })).toBeInTheDocument();

    // 5. Settle 2-of-2 State Channel cooperatively
    fireEvent.click(screen.getByRole('button', { name: /2-of-2 Settle Close/i }));
    expect(screen.getByText('CLOSED_COOPERATIVE')).toBeInTheDocument();
  });

  it('renders Stitch-evaluated container-responsive Arena header, non-wrapping action toolbar, and 3-tile bento telemetry', () => {
    const { container } = render(
      <WalletProvider>
        <ChiaGamingArena />
      </WalletProvider>
    );

    const containerRoot = container.querySelector('.\\@container');
    expect(containerRoot).not.toBeNull();
    expect(screen.getByText('Channel Coin')).toBeInTheDocument();
    expect(screen.getByText('Referee Hash')).toBeInTheDocument();
    expect(screen.getByText('State Sequence')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /New State Channel/i })).toHaveClass('whitespace-nowrap');
    expect(screen.getByRole('button', { name: /Issue Arena Challenge/i })).toHaveClass('whitespace-nowrap');
  });
});
