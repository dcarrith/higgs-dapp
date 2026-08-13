import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import DigMirrorsInspector from './DigMirrorsInspector';
import { WalletProvider } from '../../context/WalletContext';

describe('DigMirrorsInspector Component', () => {
  it('renders P2P DIG mirror node stats and nodes list', () => {
    render(
      <WalletProvider>
        <DigMirrorsInspector />
      </WalletProvider>
    );

    expect(screen.getByText(/DIG P2P Mirror Nodes Diagnostics/i)).toBeInTheDocument();
    expect(screen.getByText(/192.168.2.208:8888/i)).toBeInTheDocument();
    expect(screen.getByText(/96.231.135.166:8889/i)).toBeInTheDocument();
  });

  it('runs node latency diagnostics ping', () => {
    vi.useFakeTimers();

    render(
      <WalletProvider>
        <DigMirrorsInspector />
      </WalletProvider>
    );

    const pingBtn = screen.getByRole('button', { name: /Run Diagnostics Ping/i });
    fireEvent.click(pingBtn);

    expect(screen.getByText(/Pinging Nodes.../i)).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(650);
    });

    expect(screen.getByRole('button', { name: /Run Diagnostics Ping/i })).toBeInTheDocument();

    vi.useRealTimers();
  });

  it('registers a new P2P DIG mirror node with IP and region', () => {
    render(
      <WalletProvider>
        <DigMirrorsInspector />
      </WalletProvider>
    );

    const submitBtn = screen.getByRole('button', { name: /Connect Node/i });

    // Empty IP submit returns early
    fireEvent.click(submitBtn);

    const ipInput = screen.getByPlaceholderText(/Node Endpoint IP/i);
    const regionInput = screen.getByPlaceholderText(/Region \/ Location/i);

    fireEvent.change(ipInput, { target: { value: '10.0.0.42:8888' } });
    fireEvent.change(regionInput, { target: { value: 'US-West-2' } });

    fireEvent.click(submitBtn);

    expect(screen.getByText(/10.0.0.42:8888/i)).toBeInTheDocument();
    expect(screen.getByText(/US-West-2/i)).toBeInTheDocument();
  });

  it('uses default location fallback when region input is empty', () => {
    render(
      <WalletProvider>
        <DigMirrorsInspector />
      </WalletProvider>
    );

    const submitBtn = screen.getByRole('button', { name: /Connect Node/i });
    const ipInput = screen.getByPlaceholderText(/Node Endpoint IP/i);

    fireEvent.change(ipInput, { target: { value: '10.0.0.99:8888' } });
    fireEvent.click(submitBtn);

    expect(screen.getByText(/10.0.0.99:8888/i)).toBeInTheDocument();
    expect(screen.getByText(/Global P2P Node/i)).toBeInTheDocument();
  });
});
