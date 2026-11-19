import { Link } from 'react-router-dom';
import ImageFrame from '@/components/ui/ImageFrame';
import TextLink from '@/components/ui/TextLink';

// Photograph: client/public/images/brand.jpg (landscape, about 4:3).
export default function BrandIntro() {
  return (
    <section
      aria-labelledby="brand-heading"
      className="container-page py-16 md:py-24 lg:py-32"
    >
      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7">
          <ImageFrame
            src="/images/brand.jpg"
            alt=""
            label="Atelier"
            ratio="aspect-[4/3]"
          />
        </div>

        <div className="lg:col-span-4 lg:col-start-9">
          <p className="type-label text-umber">The label</p>
          <h2 id="brand-heading" className="mt-4 font-display text-h2">
            Made for the middle of the day.
          </h2>
          <p className="mt-6 text-body text-umber">
            Meridiem makes a small range of clothing for women and men. We
            choose natural fabrics, keep the cuts simple, and make each piece to
            be worn for years rather than a season.
          </p>
          <p className="mt-4 text-body text-umber">
            Fewer pieces, better cloth, and colors taken from stone, clay and
            shadow.
          </p>
          <div className="mt-8">
            <TextLink as={Link} to="/about">
              About Meridiem
            </TextLink>
          </div>
        </div>
      </div>
    </section>
  );
}
