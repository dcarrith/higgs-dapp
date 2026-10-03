import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import RightSidebar from './RightSidebar';

describe('RightSidebar Component', () => {
  beforeEach(() => {
    cleanup();
    // Deterministic: stub the live node-status endpoint (Node 22 global fetch leaks into vitest).
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      if (String(url).includes('/api/chia/status')) {
        return { ok: true, json: async () => ({ success: true, network: 'testnet11', height: 4720001, synced: true }) };
      }
      return { ok: false, status: 502, json: async () => ({}) };
    }));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders protocol status, trending signals, and popular clusters', async () => {
    const setActiveTabMock = vi.fn();
    render(<RightSidebar setActiveTab={setActiveTabMock} />);

    expect(screen.getByText(/Protocol Status/i)).toBeInTheDocument();
    expect(screen.getByText(/842 Online/i)).toBeInTheDocument();
    // Live peak height from the real node (not a fabricated constant).
    await waitFor(() => expect(screen.getByText(/#4,720,001/)).toBeInTheDocument(), { timeout: 2000 });
    expect(screen.getByText(/Trending Signals/i)).toBeInTheDocument();

    // Click trending signal
    const trendingBtn = screen.getByRole('button', { name: /#ChiaDataLayer/i });
    fireEvent.click(trendingBtn);
    expect(setActiveTabMock).toHaveBeenCalledWith('explore');

    // Click View All clusters
    const viewAllBtn = screen.getByRole('button', { name: /View All/i });
    fireEvent.click(viewAllBtn);
    expect(setActiveTabMock).toHaveBeenCalledWith('groups');

    // Click popular cluster item
    const clusterCard = screen.getByText(/Quantum DataLayer Researchers/i);
    fireEvent.click(clusterCard);
    expect(setActiveTabMock).toHaveBeenCalledWith('groups');
  });

  it('renders top action buttons for groups and fermions tabs', () => {
    const setActiveTabMock = vi.fn();
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

    const { rerender } = render(<RightSidebar activeTab="groups" setActiveTab={setActiveTabMock} />);
    const createGroupBtn = screen.getByRole('button', { name: /Establish New Group \/ DAO/i });
    expect(createGroupBtn).toBeInTheDocument();
    fireEvent.click(createGroupBtn);
    expect(dispatchSpy).toHaveBeenCalled();

    rerender(<RightSidebar activeTab="fermions" setActiveTab={setActiveTabMock} />);
    const createFermionBtn = screen.getByRole('button', { name: /Publish New Particle/i });
    expect(createFermionBtn).toBeInTheDocument();
    fireEvent.click(createFermionBtn);
    expect(dispatchSpy).toHaveBeenCalled();
  });
});
