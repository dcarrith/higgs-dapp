import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import SocialCardPreview from './SocialCardPreview';

describe('SocialCardPreview', () => {
  it('renders the article title, description, and site', () => {
    render(
      <SocialCardPreview
        title="Non-Local Quantum Decoherence in DataLayer"
        description="Peer-reviewed research on boson broadcast."
        siteName="HIGGS.GLOBAL"
      />
    );
    expect(screen.getByTestId('social-card-title')).toHaveTextContent('Non-Local Quantum Decoherence in DataLayer');
    expect(screen.getByTestId('social-card-description')).toHaveTextContent('Peer-reviewed research on boson broadcast.');
    expect(screen.getByText('HIGGS.GLOBAL')).toBeInTheDocument();
  });

  it('falls back to defaults and the Concept 3 Editorial Particle card when no metadata is provided', () => {
    render(<SocialCardPreview />);
    expect(screen.getByTestId('social-card-title')).toHaveTextContent('Particle Article');
    expect(screen.getByTestId('social-card-description')).toHaveTextContent(
      'Sovereign long-form Particle article published on HIGGS.GLOBAL via Chia DataLayer.'
    );
    expect(screen.getByTestId('social-card-image')).toHaveAttribute('src', '/assets/og/concept-3-particle-editorial.jpg');
  });

  it('renders the article image when one is available', () => {
    render(<SocialCardPreview image="https://cdn.higgs.global/banners/decoherence.jpg" />);
    expect(screen.getByTestId('social-card-image')).toHaveAttribute('src', 'https://cdn.higgs.global/banners/decoherence.jpg');
  });
});
