import { Link } from 'react-router-dom';

import Button from '@/components/ui/Button';

// Drop your campaign photograph at client/public/images/hero.jpg
const HERO_IMAGE = '/images/hero.jpg';

export default function Hero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative isolate flex h-[70vh] min-h-140 max-h-190 items-center overflow-hidden bg-umber text-ivory"
    >
      {/* The section's own color shows if the photo is missing. The text below describes the scene. */}
      <img
        src={HERO_IMAGE}
        alt=""
        fetchPriority="high"
        onError={(event) => {
          event.currentTarget.hidden = true;
        }}
        className="absolute inset-0 -z-10 size-full object-cover"
      />
      {/* Flat scrim (no gradient) so text stays readable on any photograph. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-ink/25" />

      <div className="container-page">
        <div className="max-w-130">
          <p className="text-small text-ivory/90">Autumn / Winter 2026</p>
          <h1
            id="hero-heading"
            className="mt-4 font-display text-h1 font-light"
          >
            Light, worn well.
          </h1>
          <p className="mt-6 max-w-[40ch] text-body text-ivory/90">
            Considered pieces in wool, linen and silk, cut quietly and made to
            last beyond the season.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button as={Link} to="/shop/women">
              Shop women
            </Button>
            <Button as={Link} to="/shop/men" variant="light">
              Shop men
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
