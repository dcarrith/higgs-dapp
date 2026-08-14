import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import NotBotVerifyModal from './NotBotVerifyModal';
import { WalletProvider } from '../../context/WalletContext';

describe('NotBotVerifyModal Component', () => {
  it('does not render when isOpen is false', () => {
    const { container } = render(
      <WalletProvider>
        <NotBotVerifyModal isOpen={false} onClose={vi.fn()} />
      </WalletProvider>
    );

    expect(container.firstChild).toBeNull();
  });

  it('renders modal header, QR code, privacy guarantees, and simulation buttons when open', () => {
    render(
      <WalletProvider>
        <NotBotVerifyModal isOpen={true} onClose={vi.fn()} />
      </WalletProvider>
    );

    expect(screen.getByText(/not.bot Identity Verification/i)).toBeInTheDocument();
    expect(screen.getByText(/Zero-Knowledge Privacy Guarantee/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Verify Human/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Verify Adult \(18\+\)/i })).toBeInTheDocument();
  });

  it('triggers verification simulations and updates state', async () => {
    vi.useFakeTimers();

    render(
      <WalletProvider>
        <NotBotVerifyModal isOpen={true} onClose={vi.fn()} />
      </WalletProvider>
    );

    const verifyAdultBtn = screen.getByRole('button', { name: /Verify Adult \(18\+\)/i });

    await act(async () => {
      fireEvent.click(verifyAdultBtn);
      vi.advanceTimersByTime(1000);
    });

    expect(screen.getByText(/Verified Human & Adult \(18\+\)/i)).toBeInTheDocument();

    vi.useRealTimers();
  });
});
