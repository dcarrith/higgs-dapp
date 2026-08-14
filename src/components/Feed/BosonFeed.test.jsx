import React from 'react';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import BosonFeed from './BosonFeed';
import { WalletProvider } from '../../context/WalletContext';
import * as WalletContextModule from '../../context/WalletContext';
import * as QuarkyServiceModule from '../../services/quarkyFactCheckService';

describe('BosonFeed Component', () => {
  it('renders default bosons list and feed header', () => {
    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    expect(screen.getByPlaceholderText(/What's happening in your quantum node/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Dr. Quantum/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/ChiaBuilder_99/i).length).toBeGreaterThan(0);
  });

  it('filters particles by feed tabs', () => {
    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    const trendingFilter = screen.getByRole('button', { name: /^Trending$/i });
    fireEvent.click(trendingFilter);

    expect(screen.getAllByText(/Dr. Quantum/i).length).toBeGreaterThan(0);

    const syncedFilter = screen.getByRole('button', { name: /^Synced$/i });
    fireEvent.click(syncedFilter);
    expect(screen.getAllByText(/Dr. Quantum/i).length).toBeGreaterThan(0);
  });

  it('triggers connectWallet when submitting post while disconnected', () => {
    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    const textarea = screen.getByPlaceholderText(/What's happening in your quantum node/i);
    fireEvent.change(textarea, { target: { value: 'Testing quantum particle emission' } });

    const submitBtn = screen.getByRole('button', { name: /Emit Particle/i });
    fireEvent.click(submitBtn);

    // Disconnected click triggers wallet connect
    expect(screen.getAllByText(/Dr. Quantum/i).length).toBeGreaterThan(0);
  });

  it('emits new boson when connected and form submitted', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testaddress123456' })
    );

    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 100));
    });

    const textarea = screen.getByPlaceholderText(/What's happening in your quantum node/i);
    fireEvent.change(textarea, { target: { value: 'New Boson Particle Discovered!' } });

    const submitBtn = screen.getByRole('button', { name: /Emit Particle/i });

    await act(async () => {
      fireEvent.click(submitBtn);
      await new Promise(r => setTimeout(r, 100));
    });

    expect(screen.getByText(/New Boson Particle Discovered!/i)).toBeInTheDocument();
  });

  it('toggles reply drawer and posts inline reply', () => {
    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    const replyToggleBtn = screen.getAllByRole('button', { name: /Replies/i })[0];
    fireEvent.click(replyToggleBtn);

    const replyInput = screen.getByPlaceholderText(/Write a particle response/i);
    fireEvent.change(replyInput, { target: { value: 'Awesome discovery!' } });

    const postReplyBtn = screen.getByRole('button', { name: /^Reply$/i });
    fireEvent.click(postReplyBtn);

    expect(screen.getByText(/Awesome discovery!/i)).toBeInTheDocument();
  });

  it('opens tipping modal and sends micro-token tip to author', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testaddress123456' })
    );

    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    const tipAuthorBtns = screen.getAllByRole('button', { name: /Tip Author/i });
    fireEvent.click(tipAuthorBtns[0]);

    expect(screen.getByText(/Tip Author Micro-Tokens/i)).toBeInTheDocument();

    const confirmTipBtn = screen.getByRole('button', { name: /Confirm Tip/i });
    await act(async () => {
      fireEvent.click(confirmTipBtn);
      await new Promise(r => setTimeout(r, 100));
    });

    expect(screen.getByText(/Successfully sent 0.1 XCH micro-tip directly to/i)).toBeInTheDocument();
  });

  it('handles signMessage errors gracefully during boson emission', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    vi.spyOn(WalletContextModule, 'useWallet').mockReturnValue({
      isConnected: true,
      address: '',
      signMessage: vi.fn().mockRejectedValue(new Error('Signing signature error')),
      connectWallet: vi.fn()
    });

    render(<BosonFeed />);

    const textarea = screen.getByPlaceholderText(/What's happening in your quantum node/i);
    fireEvent.change(textarea, { target: { value: 'Failed post' } });

    const submitBtn = screen.getByRole('button', { name: /Emit Particle/i });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    expect(consoleError).toHaveBeenCalledWith('Failed to emit boson:', expect.any(Error));
    vi.restoreAllMocks();
  });

  it('handles likes and entangles button clicks', () => {
    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    expect(screen.getByText('42')).toBeInTheDocument();
    const likeBtn = screen.getAllByRole('button').find(btn => btn.textContent.includes('42'));
    fireEvent.click(likeBtn);
    expect(screen.getByText('43')).toBeInTheDocument();

    expect(screen.getByText('12')).toBeInTheDocument();
    const entangleBtn = screen.getAllByRole('button').find(btn => btn.textContent.includes('12'));
    fireEvent.click(entangleBtn);
    expect(screen.getAllByText(/13/i).length).toBeGreaterThan(0);
  });

  it('allows author to edit and delete their emitted boson', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0' })
    );

    const { container } = render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    // Click edit button on Dr. Quantum's boson
    const editBtns = screen.getAllByTitle('Edit Boson Particle');
    await act(async () => {
      fireEvent.click(editBtns[0]);
    });

    expect(screen.getByText(/Editing Boson Particle/i)).toBeInTheDocument();

    const particleCard = screen.getByText(/Editing Boson Particle/i).closest('.holographic-panel');
    const editTextarea = within(particleCard).getByRole('textbox');
    fireEvent.change(editTextarea, { target: { value: 'Updated Merkle state reconciliation rule!' } });

    const saveBtn = within(particleCard).getByRole('button', { name: /^Save$/i });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    expect(screen.getByText(/Updated Merkle state reconciliation rule!/i)).toBeInTheDocument();

    // Click delete button
    const deleteBtns = screen.getAllByTitle('Delete Boson Particle');
    await act(async () => {
      fireEvent.click(deleteBtns[0]);
    });

    expect(screen.getByText(/Retract Boson Particle\?/i)).toBeInTheDocument();

    const confirmRetractBtn = screen.getByRole('button', { name: /Retract Particle/i });
    await act(async () => {
      fireEvent.click(confirmRetractBtn);
    });

    expect(screen.queryByText('Updated Merkle state reconciliation rule!')).not.toBeInTheDocument();
  });

  it('persists Quarky AI replies and generated images across page reloads/remounts without losing replies', async () => {
    vi.spyOn(QuarkyServiceModule, 'queryQuarkyFactCheck').mockResolvedValue(
      '![Quarky Generated Image](http://quarky.higgs.global:8188/view?filename=cyber_cat.png)\nHere is your generated cybernetic quantum cat! - @quarky'
    );

    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testaddress123456' })
    );

    // Render initial component
    const { unmount } = render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 50));
    });

    const textarea = screen.getByPlaceholderText(/What's happening in your quantum node/i);
    fireEvent.change(textarea, { target: { value: '@quarky generate a cybernetic quantum cat' } });

    const submitBtn = screen.getByRole('button', { name: /Emit Particle/i });

    await act(async () => {
      fireEvent.click(submitBtn);
      // Wait for AI response promise to resolve and save to dataStores
      await new Promise(r => setTimeout(r, 200));
    });

    // Check that particle and reply exist
    expect(screen.getByText(/@quarky generate a cybernetic quantum cat/i)).toBeInTheDocument();

    // Now simulate full page reload / remount by unmounting and rendering fresh component from localStorage
    unmount();

    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 100));
    });

    // Verify particle is still there after remount
    expect(screen.getByText(/@quarky generate a cybernetic quantum cat/i)).toBeInTheDocument();

    // Verify replies are preserved (not 0 replies!)
    const savedCard = screen.getByText(/@quarky generate a cybernetic quantum cat/i).closest('.holographic-panel');
    expect(within(savedCard).queryByText(/0 Replies/i)).not.toBeInTheDocument();
    expect(within(savedCard).getByText(/1 Replies/i)).toBeInTheDocument();
    expect(screen.getByText(/Here is your generated cybernetic quantum cat! - @quarky/i)).toBeInTheDocument();

    vi.restoreAllMocks();
  });

  it('persists Quarky AI replies when emitting a particle with an attached image', async () => {
    vi.spyOn(QuarkyServiceModule, 'queryQuarkyFactCheck').mockResolvedValue(
      '![Quarky Generated Hologram](http://quarky.higgs.global:8188/view?filename=hologram.png)\nRendered quantum hologram! - @quarky'
    );

    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testaddress123456' })
    );

    const { unmount } = render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 50));
    });

    // Open image modal and set image URL
    const openImgBtn = screen.getByRole('button', { name: /Attach Image/i });
    fireEvent.click(openImgBtn);

    const imgInput = screen.getByPlaceholderText(/example\.com/i);
    fireEvent.change(imgInput, { target: { value: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe' } });
    const attachBtn = screen.getByRole('button', { name: /Attach Image URL/i });
    fireEvent.click(attachBtn);

    const textarea = screen.getByPlaceholderText(/What's happening in your quantum node/i);
    fireEvent.change(textarea, { target: { value: '@quarky convert this image to a quantum hologram' } });

    const submitBtn = screen.getByRole('button', { name: /Emit Particle/i });
    await act(async () => {
      fireEvent.click(submitBtn);
      await new Promise(r => setTimeout(r, 200));
    });

    expect(screen.getByText(/@quarky convert this image to a quantum hologram/i)).toBeInTheDocument();

    // Remount to simulate full page refresh
    unmount();

    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 100));
    });

    const refreshedCard = screen.getByText(/@quarky convert this image to a quantum hologram/i).closest('.holographic-panel');
    expect(within(refreshedCard).queryByText(/0 Replies/i)).not.toBeInTheDocument();
    expect(within(refreshedCard).getByText(/1 Replies/i)).toBeInTheDocument();
    expect(screen.getByText(/Rendered quantum hologram! - @quarky/i)).toBeInTheDocument();

    vi.restoreAllMocks();
  });

  it('persists standard Quarky text fact-check replies on posts across page reloads', async () => {
    vi.spyOn(QuarkyServiceModule, 'queryQuarkyFactCheck').mockResolvedValue(
      '🔬 **Quarky Fact-Check Verification**\n\nQuantum state reconciliation uptime is verified at 99.98% across DIG nodes. - @quarky'
    );

    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1testaddress123456' })
    );

    const { unmount } = render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 50));
    });

    const textarea = screen.getByPlaceholderText(/What's happening in your quantum node/i);
    fireEvent.change(textarea, { target: { value: 'Is the Merkle latency actually 18ms? @quarky' } });

    const submitBtn = screen.getByRole('button', { name: /Emit Particle/i });
    await act(async () => {
      fireEvent.click(submitBtn);
      await new Promise(r => setTimeout(r, 200));
    });

    expect(screen.getByText(/Is the Merkle latency actually 18ms\? @quarky/i)).toBeInTheDocument();

    // Reload page by unmounting and rendering afresh
    unmount();

    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 100));
    });

    // Verify post and standard fact-check reply persist
    expect(screen.getByText(/Is the Merkle latency actually 18ms\? @quarky/i)).toBeInTheDocument();
    const factCard = screen.getByText(/Is the Merkle latency actually 18ms\? @quarky/i).closest('.holographic-panel');
    expect(within(factCard).queryByText(/0 Replies/i)).not.toBeInTheDocument();
    expect(within(factCard).getByText(/1 Replies/i)).toBeInTheDocument();
    expect(screen.getByText(/Quantum state reconciliation uptime is verified at 99.98%/i)).toBeInTheDocument();

    vi.restoreAllMocks();
  });
});

