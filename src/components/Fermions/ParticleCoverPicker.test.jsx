import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import ParticleCoverPicker from './ParticleCoverPicker';

// jsdom's Image never fires onload/onerror; emulate a same-size image load
// so the downscale path resolves to the raw data URL.
class TestImage {
  constructor() {
    this.naturalWidth = 800;
    this.naturalHeight = 600;
    this.width = 800;
    this.height = 600;
  }
  set src(value) {
    this._src = value;
    queueMicrotask(() => this.onload && this.onload());
  }
  get src() {
    return this._src;
  }
}

describe('ParticleCoverPicker', () => {
  it('emits URL changes from the URL tab', () => {
    const onChange = vi.fn();
    render(<ParticleCoverPicker value="" onChange={onChange} label="Banner Image" />);
    fireEvent.click(screen.getByTestId('cover-tab-url'));
    fireEvent.change(screen.getByTestId('cover-url-input'), {
      target: { value: 'https://cdn.higgs.global/banners/quantum-decoherence.jpg' },
    });
    expect(onChange).toHaveBeenCalledWith('https://cdn.higgs.global/banners/quantum-decoherence.jpg');
  });

  it('keeps the URL input empty when a data URL is active', () => {
    render(<ParticleCoverPicker value="data:image/png;base64,QUJD" onChange={() => {}} label="Banner Image" />);
    fireEvent.click(screen.getByTestId('cover-tab-url'));
    expect(screen.getByTestId('cover-url-input')).toHaveValue('');
    expect(screen.getByTestId('cover-preview')).toHaveAttribute('src', 'data:image/png;base64,QUJD');
  });

  it('shows a preview and clears the banner on remove', () => {
    const onChange = vi.fn();
    render(<ParticleCoverPicker value="https://cdn.higgs.global/banner.jpg" onChange={onChange} label="Banner Image" />);
    expect(screen.getByTestId('cover-preview')).toHaveAttribute('src', 'https://cdn.higgs.global/banner.jpg');
    fireEvent.click(screen.getByTestId('cover-remove'));
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('converts an uploaded file into a data URL', async () => {
    const RealImage = global.Image;
    global.Image = TestImage;
    const onChange = vi.fn();
    render(<ParticleCoverPicker value="" onChange={onChange} label="Banner Image" />);
    fireEvent.click(screen.getByTestId('cover-tab-upload'));
    const file = new File(['fake-png-bytes'], 'banner.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('cover-upload-input'), { target: { files: [file] } });
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(expect.stringMatching(/^data:image\/png;/));
    });
    global.Image = RealImage;
  });
});
