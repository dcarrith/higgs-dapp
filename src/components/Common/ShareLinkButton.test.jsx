import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ShareLinkButton from './ShareLinkButton';

describe('ShareLinkButton', () => {
  beforeEach(() => {
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined)
      }
    });
  });

  it('copies crawler-ready /s/:tab/:slug share URL to clipboard and announces in sibling status region', async () => {
    render(<ShareLinkButton tab="feed" slug="boson_102" label="Share" />);

    const btn = screen.getByRole('button', { name: 'Share' });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        expect.stringContaining('/s/feed/boson-102')
      );
    });

    const status = screen.getByRole('status');
    expect(status.textContent.trim()).toBe('Copied');
    expect(btn).not.toBeDisabled();
  });

  it('reports Copy failed when clipboard write and legacy fallback both reject', async () => {
    navigator.clipboard.writeText = vi.fn().mockRejectedValue(new Error('Denied'));
    document.execCommand = vi.fn().mockReturnValue(false);

    render(<ShareLinkButton tab="arena" slug="cal_poker" label="Share Arena" />);

    fireEvent.click(screen.getByRole('button', { name: 'Share Arena' }));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent.trim()).toBe('Copy failed');
    });
  });
});
