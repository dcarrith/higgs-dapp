import React from 'react';
import { Globe } from 'lucide-react';

/**
 * Live preview of how the article renders as a third-party social share card
 * (Open Graph / Twitter Card), using the same metadata that is written to
 * the document head by `updateSocialGraph`.
 */
export default function SocialCardPreview({ title = '', description = '', image = '', siteName = 'HIGGS.GLOBAL' }) {
  const fallbackImage = '/assets/higgs-logo-white.png';
  const cardImage = image || fallbackImage;

  return (
    <div className="social-card" data-testid="social-card" aria-label="Social share card preview">
      <div className="social-card__image">
        <img src={cardImage} alt="" data-testid="social-card-image" loading="lazy" />
      </div>
      <div className="social-card__body">
        <div className="social-card__site">
          <Globe size={13} />
          <span>{siteName}</span>
        </div>
        <h3 className="social-card__title" data-testid="social-card-title">{title || 'Particle Article'}</h3>
        <p className="social-card__description" data-testid="social-card-description">
          {description || 'Peer-reviewed research particle article published on HIGGS.GLOBAL.'}
        </p>
      </div>
    </div>
  );
}
