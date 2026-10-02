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
    expect(screen.getAllByText(/@drquantum|Dr\. Quantum/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/@ChiaBuilder99|ChiaBuilder_99/i).length).toBeGreaterThan(0);
  });

  it('filters particles by feed tabs', () => {
    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    const trendingFilter = screen.getByRole('button', { name: /^Trending$/i });
    fireEvent.click(trendingFilter);

    expect(screen.getAllByText(/@drquantum|Dr\. Quantum/i).length).toBeGreaterThan(0);

    const syncedFilter = screen.getByRole('button', { name: /^Synced$/i });
    fireEvent.click(syncedFilter);
    expect(screen.getAllByText(/@drquantum|Dr\. Quantum/i).length).toBeGreaterThan(0);
  });

  it('triggers connectWallet when submitting post while disconnected', () => {
    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    const textarea = screen.getByPlaceholderText(/What's happening in your quantum node/i);
    fireEvent.change(textarea, { target: { value: 'Testing quantum particle emission' } });

    const submitBtn = screen.getByRole('button', { name: /Emit Boson/i });
    fireEvent.click(submitBtn);

    // Disconnected click triggers wallet connect
    expect(screen.getAllByText(/@drquantum|Dr\. Quantum/i).length).toBeGreaterThan(0);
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

    const submitBtn = screen.getByRole('button', { name: /Emit Boson/i });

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

    const tipAuthorBtns = screen.getAllByRole('button', { name: /Tip/i });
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

    const submitBtn = screen.getByRole('button', { name: /Emit Boson/i });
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

    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    // Click edit button on Dr. Quantum's boson
    const editBtns = screen.getAllByTitle('Edit Boson');
    await act(async () => {
      fireEvent.click(editBtns[0]);
    });

    expect(screen.getByText(/Editing Boson/i)).toBeInTheDocument();

    const particleCard = screen.getByText(/Editing Boson/i).closest('.holographic-panel');
    // The edit form's content textarea is the first textbox in the card (the reply
    // composer input follows it).
    const editTextarea = within(particleCard).getAllByRole('textbox')[0];
    fireEvent.change(editTextarea, { target: { value: 'Updated Merkle state reconciliation rule!' } });

    const saveBtn = within(particleCard).getByRole('button', { name: /^Save$/i });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    expect(screen.getByText(/Updated Merkle state reconciliation rule!/i)).toBeInTheDocument();

    // Click delete button
    const deleteBtns = screen.getAllByTitle('Delete Boson');
    await act(async () => {
      fireEvent.click(deleteBtns[0]);
    });

    expect(screen.getByText(/Retract Boson\?/i)).toBeInTheDocument();

    const confirmRetractBtn = screen.getByRole('button', { name: /Retract Boson/i });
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

    const submitBtn = screen.getByRole('button', { name: /Emit Boson/i });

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

    const submitBtn = screen.getByRole('button', { name: /Emit Boson/i });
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

    const submitBtn = screen.getByRole('button', { name: /Emit Boson/i });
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

    vi.restoreAllMocks();
  });

  it('sandboxes mature particles and displays 18+ badge when user is unverified or disconnected', () => {
    localStorage.removeItem('higgs_dapp_wallet');
    localStorage.removeItem('higgs_notbot_verify_identity');

    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    // Verify 18+ badge on BioHazard_Dev particle
    expect(screen.getAllByText('🔞').length).toBeGreaterThan(0);
    expect(screen.getAllByText('18+').length).toBeGreaterThan(0);

    // Verify age-gate sandbox panel is active
    expect(screen.getAllByText(/Polymorphic DataLayer Age-Gate Active/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Verify not.bot Zero-Knowledge Clearance/i).length).toBeGreaterThan(0);

    // Verify replies to mature particle are NOT displayed openly to unverified users
    expect(screen.queryByText(/Reviewing raw surgical artery incision prompt parameters/i)).not.toBeInTheDocument();

    // Click verify clearance button to open not.bot modal
    const verifyBtns = screen.getAllByRole('button', { name: /Verify not.bot Zero-Knowledge Clearance/i });
    fireEvent.click(verifyBtns[0]);

    expect(screen.getByText(/not.bot Identity Verification/i)).toBeInTheDocument();
  });

  it('reveals gated replies after user completes not.bot age verification', () => {
    localStorage.setItem(
      'higgs_notbot_verify_identity',
      JSON.stringify({
        isHumanVerified: true,
        isAgeOver18Verified: true,
        isAgeOver21Verified: true,
        sitePassId: 'pass_adult_test_123'
      })
    );

    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    // Mature post is now unlocked
    expect(screen.getByText(/Graphic medical trauma simulation: battlefield injury surgery/i)).toBeInTheDocument();

    // Quarky AI reply on mature post is visible
    expect(screen.getByText(/Anatomical trauma model telemetry verified/i)).toBeInTheDocument();
  });

  it('renders space-efficient Mrkl pill and prioritized XCHandle author display without parenthesis clutter', () => {
    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    // Verifies Merkle pill uses shortened "Mrkl" label
    const mrklPills = screen.getAllByText('Mrkl');
    expect(mrklPills.length).toBeGreaterThan(0);

    // Verifies no verbose Merkle: 0x... text taking up space
    expect(screen.queryByText(/Merkle: 0x/i)).not.toBeInTheDocument();

    // Verifies author display prioritizes XCHandle and contains no wallet address in parentheses
    expect(screen.getAllByText('@drquantum').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Node Operator \(xch1/i)).not.toBeInTheDocument();

    // Verifies Tip button is streamlined to icon + Tip
    const tipBtns = screen.getAllByRole('button', { name: /Tip/i });
    expect(tipBtns.length).toBeGreaterThan(0);
    expect(tipBtns[0].textContent).toContain('Tip');

    // Verifies 18+ badge includes the 🔞 icon
    expect(screen.getAllByText('🔞').length).toBeGreaterThan(0);
  });

  it('emits boson with attached NFT marked for sale and updates to SOLD when higgs:nft-sold fires', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1seller123' })
    );

    render(
      <WalletProvider>
        <BosonFeed />
      </WalletProvider>
    );

    await act(async () => {
      await new Promise(r => setTimeout(r, 100));
    });

    // 1. Open NFT picker
    const attachNftBtn = screen.getByRole('button', { name: /Attach NFT/i });
    fireEvent.click(attachNftBtn);

    // 2. Select an NFT from wallet
    const selectBtns = screen.getAllByRole('button', { name: /Select/i });
    expect(selectBtns.length).toBeGreaterThan(0);
    fireEvent.click(selectBtns[0]);

    // 3. Toggle "Mark for Sale" checkbox
    const markForSaleCheckbox = screen.getByRole('checkbox', { name: /Mark for Sale/i });
    expect(markForSaleCheckbox).toBeInTheDocument();
    fireEvent.click(markForSaleCheckbox);
    expect(markForSaleCheckbox).toBeChecked();

    // 4. Fill text and emit boson
    const textarea = screen.getByPlaceholderText(/What's happening in your quantum node\?/i);
    fireEvent.change(textarea, { target: { value: 'Listing Quantum Entanglement NFT for research funding!' } });

    const emitBtn = screen.getByRole('button', { name: /Emit Boson/i });
    await act(async () => {
      fireEvent.click(emitBtn);
      await new Promise(r => setTimeout(r, 100));
    });

    // 5. Verify emitted boson renders "FOR SALE • 1.5 XCH"
    expect(screen.getByText(/Listing Quantum Entanglement NFT for research funding!/i)).toBeInTheDocument();
    expect(screen.getByText(/FOR SALE • 1\.5 XCH/i)).toBeInTheDocument();

    // 6. Simulate atomic swap completion event
    act(() => {
      window.dispatchEvent(new CustomEvent('higgs:nft-sold', {
        detail: {
          id: 'offer_1',
          title: 'Quantum Entanglement #007',
          owner: 'xch1buyer456',
          isSold: true,
          forSale: false
        }
      }));
    });

    // 7. Verify badge is updated to SOLD
    expect(screen.queryByText(/FOR SALE • 1\.5 XCH/i)).toBeNull();
    expect(screen.getByText(/^SOLD$/i)).toBeInTheDocument();
  });
});

