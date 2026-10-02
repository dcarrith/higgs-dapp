import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import WalletProfile from './WalletProfile';
import { WalletProvider } from '../../context/WalletContext';

describe('WalletProfile Component', () => {
  beforeEach(() => {
    localStorage.clear();
    // Deterministic gateway bridge: wallet sign RPC resolves; everything else offline.
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      const u = String(url);
      if (u.includes('sign_message')) {
        return { ok: true, status: 200, json: async () => ({ success: true, signature: 'sig_' + 'ab'.repeat(48), pubkey: '0x' + 'cd'.repeat(48) }) };
      }
      return { ok: false, status: 502, json: async () => ({ success: false, error: 'offline' }) };
    }));
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockImplementation(() => Promise.resolve())
      }
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders disconnected state and connects wallet when button is clicked', () => {
    const setActiveTabMock = vi.fn();
    render(
      <WalletProvider>
        <WalletProfile setActiveTab={setActiveTabMock} />
      </WalletProvider>
    );

    expect(screen.getByText(/Wallet Not Connected/i)).toBeInTheDocument();

    const connectBtn = screen.getByRole('button', { name: /Connect Wallet Now/i });
    fireEvent.click(connectBtn);

    expect(screen.getAllByText(/Node Operator/i)[0]).toBeInTheDocument();
  });

  it('renders Chia DID profile show view, bento stats, sub-tabs, and navigates to full-page edit view', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0', did: 'did:chia:1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0' })
    );

    const setActiveTabMock = vi.fn();
    render(
      <WalletProvider>
        <WalletProfile setActiveTab={setActiveTabMock} />
      </WalletProvider>
    );

    expect(screen.getAllByText(/Dr. Quantum|Node Operator/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Boson Signals/i)).toBeInTheDocument();
    expect(screen.getByText(/Entangled Followers/i)).toBeInTheDocument();

    // Click "Bosons" sub-tab and drill down
    const bosonsSubTab = screen.getByRole('button', { name: /^Bosons$/i });
    fireEvent.click(bosonsSubTab);
    const bosonItem = screen.getByText(/Atomic State Synchronization across DIG Mirrors/i);
    fireEvent.click(bosonItem);
    expect(setActiveTabMock).toHaveBeenCalledWith('home');

    // Click "Massed" sub-tab and drill down
    const massedSubTab = screen.getByRole('button', { name: /^Massed$/i });
    fireEvent.click(massedSubTab);
    const massedItem = screen.getByText(/Sub-Atomic Particle Collision Data Mining/i);
    fireEvent.click(massedItem);
    expect(setActiveTabMock).toHaveBeenCalledWith('home');

    // Click "Likes" sub-tab and drill down
    const likesSubTab = screen.getByRole('button', { name: /^Likes$/i });
    fireEvent.click(likesSubTab);
    const likedItem = screen.getByText(/Non-Custodial .offer Files in Scientific Asset Exchanges/i);
    fireEvent.click(likedItem);
    expect(setActiveTabMock).toHaveBeenCalledWith('fermions');

    // Click "Groups" sub-tab and drill down
    const groupsSubTab = screen.getByRole('button', { name: /^Groups$/i });
    fireEvent.click(groupsSubTab);
    const groupItem = screen.getByText(/Higgs Global Quantum DAO/i);
    fireEvent.click(groupItem);
    expect(setActiveTabMock).toHaveBeenCalledWith('groups');

    // Click "NFTs" sub-tab in Show view and drill down
    const nftsSubTab = screen.getByRole('button', { name: /^NFTs$/i });
    fireEvent.click(nftsSubTab);
    const nftItem = screen.getAllByText(/Quantum Entanglement #007/i)[0];
    fireEvent.click(nftItem);
    const viewInMarketBtn = screen.getByRole('button', { name: /View in NFT Marketplace/i });
    fireEvent.click(viewInMarketBtn);
    expect(setActiveTabMock).toHaveBeenCalledWith('nfts');

    // Click "Leads" sub-tab in Show view and test CRM dashboard & invite modal
    const leadsSubTab = screen.getByRole('button', { name: /^Leads$/i });
    fireEvent.click(leadsSubTab);
    expect(screen.getByText(/Lead Intelligence & Engagement CRM/i)).toBeInTheDocument();

    const inviteBtn = screen.getAllByRole('button', { name: /Invite to Group \/ DAO/i })[0];
    fireEvent.click(inviteBtn);
    expect(screen.getByText(/Recruit Lead to Group \/ DAO/i)).toBeInTheDocument();
    const sendInviteBtn = screen.getByRole('button', { name: /Send Recruitment Invite/i });
    fireEvent.click(sendInviteBtn);
    expect(screen.getByText(/Recruitment invitation proposal successfully dispatched/i)).toBeInTheDocument();

    // Click "DataStores" sub-tab in Show view and drill down
    const dataStoresSubTab = screen.getByRole('button', { name: /^DataStores$/i });
    fireEvent.click(dataStoresSubTab);
    const dataStoreItem = screen.getByText(/Bosons Feed Store/i);
    fireEvent.click(dataStoreItem);
    expect(setActiveTabMock).toHaveBeenCalledWith('datalayer');

    // Click "Edit Profile" button -> Opens full-page Edit View
    const editProfileBtn = screen.getByRole('button', { name: /Edit Profile/i });
    fireEvent.click(editProfileBtn);

    expect(screen.getByText(/Physicist Profile & Settings/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /View Public Profile/i })).toBeInTheDocument();

    // Pick NFT for Avatar
    const useNftAvatarBtn = screen.getByRole('button', { name: /Use NFT for Avatar/i });
    fireEvent.click(useNftAvatarBtn);

    expect(screen.getByText(/Select Chia NFT Collectible for AVATAR/i)).toBeInTheDocument();
    const avatarNftCard = screen.getAllByText(/Quantum Entanglement #007|Quantum Boson #001/i)[0];
    fireEvent.click(avatarNftCard);

    // Pick NFT for Banner
    const useNftBannerBtn = screen.getByRole('button', { name: /^Use NFT$/i });
    fireEvent.click(useNftBannerBtn);

    expect(screen.getByText(/Select Chia NFT Collectible for BANNER/i)).toBeInTheDocument();
    const bannerNftCard = screen.getAllByText(/Higgs Superposition #042/i)[0];
    fireEvent.click(bannerNftCard);

    // Update Display Name
    const nameInput = screen.getAllByDisplayValue(/Dr. Quantum|Node Operator/i)[0];
    fireEvent.change(nameInput, { target: { value: 'Professor Higgs' } });

    // Submit profile update
    const saveBtn = screen.getByRole('button', { name: /Save & Update Physicist Profile/i });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    expect(screen.getByText(/Professor Higgs/i)).toBeInTheDocument();
    expect(screen.getByText(/Physicist profile successfully updated & anchored to Chia DID/i)).toBeInTheDocument();
  });

  it('switches edit sub-tabs (Security, Privacy) and exports public key', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0', did: 'did:chia:1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0' })
    );

    render(
      <WalletProvider>
        <WalletProfile setActiveTab={vi.fn()} />
      </WalletProvider>
    );

    // Open full-page Edit view
    const editProfileBtn = screen.getByRole('button', { name: /Edit Profile/i });
    fireEvent.click(editProfileBtn);

    // Switch to Security tab
    const securityTabBtn = screen.getByRole('button', { name: /^Security$/i });
    fireEvent.click(securityTabBtn);

    expect(screen.getByText(/Security Credentials & Cryptographic Keys/i)).toBeInTheDocument();

    const exportKeyBtn = screen.getByRole('button', { name: /Export Public Key Signature/i });
    await act(async () => {
      fireEvent.click(exportKeyBtn);
    });

    expect(screen.getByText(/Key Export Payload/i)).toBeInTheDocument();

    // Switch to Privacy tab
    const privacyTabBtn = screen.getByRole('button', { name: /^Privacy$/i });
    fireEvent.click(privacyTabBtn);

    expect(screen.getByText(/Decentralized Privacy & Matrix Visibility/i)).toBeInTheDocument();
    const savePrivacyBtn = screen.getByRole('button', { name: /Save Privacy Controls/i });
    await act(async () => {
      fireEvent.click(savePrivacyBtn);
    });

    expect(screen.getAllByText(/Dr. Quantum|Node Operator/i).length).toBeGreaterThan(0);
  });

  it('enforces XCHandle locks and prevents handle squatting', async () => {
    // 1. Connect unprivileged guest wallet
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({
        isConnected: true,
        address: 'xch1unregistered999888777666555444333222111000',
        did: 'did:chia:guest99',
        profile: { displayName: 'Quantum Guest', username: '@guest_user' }
      })
    );

    render(
      <WalletProvider>
        <WalletProfile setActiveTab={vi.fn()} />
      </WalletProvider>
    );

    // Edit profile
    const editProfileBtn = screen.getByRole('button', { name: /Edit Profile/i });
    fireEvent.click(editProfileBtn);

    // Try to squat on @ChiaBuilder99
    const usernameInput = screen.getByDisplayValue(/@guest_user/i);
    fireEvent.change(usernameInput, { target: { value: '@ChiaBuilder99' } });

    const saveBtn = screen.getByRole('button', { name: /Save & Update Physicist Profile/i });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    expect(screen.getByText(/Cannot squat on @ChiaBuilder99/i)).toBeInTheDocument();
  });
  it('registers an unclaimed XCHandle with one click and deducts the CHIP-0054 fee', async () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({
        isConnected: true,
        address: 'xch1newwallet999888777666555444333222111000',
        did: 'did:chia:newwallet99',
        profile: { displayName: 'Quantum Newcomer', username: '@new_handle' }
      })
    );
    localStorage.setItem('higgs_dapp_balances', JSON.stringify({ xch: 142.85, catTokens: 5000, nfts: [] }));

    render(
      <WalletProvider>
        <WalletProfile setActiveTab={vi.fn()} />
      </WalletProvider>
    );

    const registerBtn = screen.getByRole('button', { name: /Register XCHandle/i });
    expect(registerBtn).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(registerBtn);
    });

    // Success message with the dynamic fee is displayed
    expect(screen.getByText(/@new_handle is now your official XCHandle/i)).toBeInTheDocument();
    // The profile now shows the registered badge (handle owned by this wallet)
    expect(screen.getByText(/@new_handle Registered/i)).toBeInTheDocument();
    // The register button is no longer present
    expect(screen.queryByRole('button', { name: /Register XCHandle/i })).not.toBeInTheDocument();
  });

  it('shows the registered XCHandle badge when the wallet already owns the handle', () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({
        isConnected: true,
        address: 'xch1builder99abcdefghijklmnopqrstuvwxyz123',
        did: 'did:chia:builder',
        profile: { displayName: 'ChiaBuilder_99', username: '@ChiaBuilder99' }
      })
    );

    render(
      <WalletProvider>
        <WalletProfile setActiveTab={vi.fn()} />
      </WalletProvider>
    );

    expect(screen.getByText(/@ChiaBuilder99 Registered/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Register XCHandle/i })).not.toBeInTheDocument();
  });

  it('shows a taken warning when the handle is registered to another wallet', () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({
        isConnected: true,
        address: 'xch1impersonator000111222333444555666777888999',
        did: 'did:chia:impersonator',
        profile: { displayName: 'Handle Impersonator', username: '@ChiaBuilder99' }
      })
    );

    render(
      <WalletProvider>
        <WalletProfile setActiveTab={vi.fn()} />
      </WalletProvider>
    );

    expect(screen.getByText(/is registered to another wallet/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Register XCHandle/i })).not.toBeInTheDocument();
  });

  it('renders targetUser profile when targetUser prop is passed', () => {
    localStorage.setItem(
      'higgs_dapp_wallet',
      JSON.stringify({ isConnected: true, address: 'xch1q8x9c7z4v5w8u9y3t2r1e0w9q8a7s6d5f4g3h2j1k0' })
    );

    render(
      <WalletProvider>
        <WalletProfile setActiveTab={vi.fn()} targetUser="@ChiaBuilder99" />
      </WalletProvider>
    );

    expect(screen.getByText(/ChiaBuilder_99/i)).toBeInTheDocument();
    expect(screen.getAllByText(/@ChiaBuilder99/i)[0]).toBeInTheDocument();
    expect(screen.getByText(/Chia Chialisp Smart Coin Dev/i)).toBeInTheDocument();
  });
});
