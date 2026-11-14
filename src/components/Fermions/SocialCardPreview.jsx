import React from 'react';
import { Globe } from 'lucide-react';
import { SOCIAL_CARD_ASSETS } from '../../utils/socialGraph';

/**
 * Live preview of how the article renders as a third-party social share card
 * (Open Graph / Twitter Card), using the same metadata that is written to
 * the document head by `updateSocialGraph`.
 */
export default function SocialCardPreview({ title = '', description = '', image = '', siteName = 'HIGGS.GLOBAL' }) {
  const fallbackImage = SOCIAL_CARD_ASSETS.particle;
  const cardImage = image || fallbackImage;

  return (
    <div className="social-card" data-testid="social-card" aria-label="Social share card preview">
      <div className="social-card__image">
        <img src={cardImage} alt="" width="1200" height="630" data-testid="social-card-image" loading="lazy" />
      </div>
      <div className="social-card__body">
        <div className="social-card__site">
          <Globe size={13} />
          <span>{siteName}</span>
        </div>
        <h3 className="social-card__title" data-testid="social-card-title">{title || 'Particle Article'}</h3>
        <p className="social-card__description" data-testid="social-card-description">
          {description || 'Sovereign long-form Particle article published on HIGGS.GLOBAL via Chia DataLayer.'}
        </p>
      </div>
    </div>
  );
}
