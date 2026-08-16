import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import DataLayerInspector from './DataLayerInspector';
import { WalletProvider } from '../../context/WalletContext';

describe('DataLayerInspector Component', () => {
  it('renders default DataLayer stores list and status header', () => {
    render(
      <WalletProvider>
        <DataLayerInspector />
      </WalletProvider>
    );

    expect(screen.getByText(/Chia DataLayer & DIG Network Inspector/i)).toBeInTheDocument();
    expect(screen.getByText(/Bosons Feed Store/i)).toBeInTheDocument();
    expect(screen.getByText(/Fermions Scientific Library/i)).toBeInTheDocument();
    expect(screen.getByText(/Quantum Groups & DAO Registry/i)).toBeInTheDocument();
    expect(screen.getByText(/Higgs NFT Provenance/i)).toBeInTheDocument();
  });

  it('creates new DataStore with label, key, and value', () => {
    render(
      <WalletProvider>
        <DataLayerInspector />
      </WalletProvider>
    );

    const submitBtn = screen.getByRole('button', { name: /Create DataStore & Emit On-Chain Root Hash/i });

    // Empty submit -> returns early
    fireEvent.click(submitBtn);

    const labelInput = screen.getByPlaceholderText(/Store Label/i);
    const keyInput = screen.getByPlaceholderText(/Initial Key/i);
    const valInput = screen.getByPlaceholderText(/Initial Value/i);

    fireEvent.change(labelInput, { target: { value: 'Quantum Metadata Store' } });
    fireEvent.change(keyInput, { target: { value: 'status' } });
    fireEvent.change(valInput, { target: { value: 'active' } });

    fireEvent.click(submitBtn);

    expect(screen.getByText(/Quantum Metadata Store/i)).toBeInTheDocument();
    expect(screen.getByText(/Active DataLayer Stores \(12\)/i)).toBeInTheDocument();
  });

  it('displays 18+ mature label on mature DataStores and gates payload for unverified users', () => {
    render(
      <WalletProvider>
        <DataLayerInspector />
      </WalletProvider>
    );

    // Verify 18+ Mature label exists on mature store card
    expect(screen.getByText(/🔞 Mature Neural Synthesis & Medical Trauma Archive/i)).toBeInTheDocument();
    expect(screen.getAllByText(/🔞 18\+/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/18\+ Age-Restricted Payload/i)).toBeInTheDocument();

    // Click to view mature store details
    const matureStoreCard = screen.getByText(/🔞 Mature Neural Synthesis & Medical Trauma Archive/i);
    fireEvent.click(matureStoreCard);

    // Verify age-gate active warning card and verify button
    expect(screen.getByText(/Polymorphic DataLayer Age-Gate Active/i)).toBeInTheDocument();
    expect(screen.getByText(/Verify not.bot Zero-Knowledge Clearance/i)).toBeInTheDocument();
  });

  it('mutates key-value payload and triggers DIG replication', () => {
    vi.useFakeTimers();

    render(
      <WalletProvider>
        <DataLayerInspector />
      </WalletProvider>
    );

    // Click Replicate DIG button
    const replicateBtns = screen.getAllByRole('button', { name: /Replicate DIG/i });
    fireEvent.click(replicateBtns[0]);

    expect(screen.getByText(/successfully broadcasted to 12 P2P DIG Nodes/i)).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(3200);
    });

    // Click Insert Key-Value button
    const insertBtns = screen.getAllByRole('button', { name: /Insert Key-Value/i });
    fireEvent.click(insertBtns[0]);

    const submitMutateBtn = screen.getByRole('button', { name: /Recalculate Merkle Tree Root/i });

    // Empty key submit returns early
    fireEvent.click(submitMutateBtn);

    const newKeyInput = screen.getByPlaceholderText(/profile_image/i);
    const newValInput = screen.getByPlaceholderText(/avatar.url/i);

    fireEvent.change(newKeyInput, { target: { value: 'theme' } });
    fireEvent.change(newValInput, { target: { value: 'dark' } });

    fireEvent.click(submitMutateBtn);

    expect(screen.getByText(/"theme": "dark"/i)).toBeInTheDocument();

    vi.useRealTimers();
  });

  it('renders Show Details view when initialStore prop is passed or store card clicked', () => {
    const mockStore = {
      label: 'Quantum Superposition Metadata Store',
      storeId: '0x8f1234567890abcdef1234567890abcdef12345678',
      rootHash: '0x9a8f7e6d5c4b3a2f1e0d9c8b7a6f5e4d3c2b1a0f',
      mirrors: 12,
      kvPairs: { particle_3d_positions: 'synced', merkle_nodes: 100 }
    };

    render(
      <WalletProvider>
        <DataLayerInspector initialStore={mockStore} />
      </WalletProvider>
    );

    expect(screen.getByText(/Quantum Superposition Metadata Store/i)).toBeInTheDocument();
    expect(screen.getByText(/← Back to All DataStores/i)).toBeInTheDocument();
    expect(screen.getByText(/0x8f1234567890abcdef1234567890abcdef12345678/i)).toBeInTheDocument();
    expect(screen.getByText(/"particle_3d_positions": "synced"/i)).toBeInTheDocument();

    // Click back button
    const backBtn = screen.getByRole('button', { name: /← Back to All DataStores/i });
    fireEvent.click(backBtn);

    expect(screen.getByText(/Chia DataLayer & DIG Network Inspector/i)).toBeInTheDocument();
  });
});
