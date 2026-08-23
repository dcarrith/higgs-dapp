import React, { useState } from 'react';
import { ImagePlus, Link2, Trash2, Upload } from 'lucide-react';
import { downscaleImageFile } from '../../utils/downscaleImage';

/**
 * Banner/cover image picker for Particle articles.
 *
 * Two tabs mirroring the BosonFeed upload pattern:
 *  - URL: paste a remote image URL (best for social share crawlers).
 *  - Upload: pick a local file, downscaled to a DataLayer-safe JPEG data URL.
 */
export default function ParticleCoverPicker({ value = '', onChange = () => {}, label = 'Banner image' }) {
  const [tab, setTab] = useState(value && !value.startsWith('data:') ? 'url' : 'upload');
  const [uploading, setUploading] = useState(false);

  const applyFile = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await downscaleImageFile(file);
      if (dataUrl) onChange(dataUrl);
    } finally {
      setUploading(false);
    }
  };

  const handleFile = (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    applyFile(file);
  };

  return (
    <div className="particle-cover">
      <div className="particle-cover__tabs" role="tablist" aria-label={`${label} source`}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'url'}
          data-testid="cover-tab-url"
          className={`particle-cover__tab ${tab === 'url' ? 'particle-cover__tab--active' : ''}`}
          onClick={() => setTab('url')}
        >
          <Link2 size={14} />
          <span>Image URL</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'upload'}
          data-testid="cover-tab-upload"
          className={`particle-cover__tab ${tab === 'upload' ? 'particle-cover__tab--active' : ''}`}
          onClick={() => setTab('upload')}
        >
          <Upload size={14} />
          <span>Upload</span>
        </button>
      </div>

      {tab === 'url' ? (
        <input
          type="url"
          value={value.startsWith('data:') ? '' : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://cdn.higgs.global/banners/quantum-decoherence.jpg"
          data-testid="cover-url-input"
          aria-label={`${label} URL`}
        />
      ) : (
        <div className="particle-cover__upload">
          <label
            className="particle-cover__upload-btn"
            data-testid="cover-upload-btn"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
              applyFile(file);
            }}
          >
            <ImagePlus size={16} />
            <span>{uploading ? 'Processing…' : 'Choose an image'}</span>
            <input type="file" accept="image/png, image/jpeg, image/webp, image/gif" onChange={handleFile} data-testid="cover-upload-input" hidden />
          </label>
          <p className="particle-cover__hint">
            Downscaled client-side (max 1000px, JPEG 0.82) for DataLayer quota. Use an image URL when you need rich share cards.
          </p>
        </div>
      )}

      {value && (
        <div className="particle-cover__preview">
          <img src={value} alt="Banner preview" data-testid="cover-preview" />
          <button
            type="button"
            className="particle-cover__remove"
            data-testid="cover-remove"
            onClick={() => onChange('')}
            aria-label="Remove banner image"
          >
            <Trash2 size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
