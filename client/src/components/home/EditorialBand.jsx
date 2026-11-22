import { Link } from 'react-router-dom';

import Button from '@/components/ui/Button';

// Photograph: client/public/images/editorial.jpg (landscape, quiet area on the left).
const EDITORIAL_IMAGE = '/images/editorial.jpg';

/*
  Full-bleed seasonal campaign band. The flat scrim keeps the text readable
  on any photograph (same approach as the hero).
*/
export default function EditorialBand() {
  return (
    <section
      aria-labelledby="editorial-heading"
      className="relative isolate flex h-[60vh] min-h-120 max-h-170 items-end overflow-hidden bg-umber text-ivory"
    >
      <img
        src={EDITORIAL_IMAGE}
        alt=""
        loading="lazy"
        onError={(event) => {
          event.currentTarget.hidden = true;
        }}
        className="absolute inset-0 -z-10 size-full object-cover"
      />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-ink/30" />

      <div className="container-page pb-12 md:pb-16">
        <div className="max-w-130">
          <p className="type-label text-ivory/90">Seasonal campaign</p>
          <h2
            id="editorial-heading"
            className="mt-4 font-display text-h1 font-light"
          >
            The long afternoon.
          </h2>
          <p className="mt-4 max-w-[44ch] text-body text-ivory/90">
            Precise tailoring and clean trousers, made for the hours when the
            light is highest.
          </p>
          <div className="mt-8">
            <Button as={Link} to="/collections/meridiem" variant="light">
              Explore Meridiem
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
