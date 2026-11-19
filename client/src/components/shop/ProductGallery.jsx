import { useState } from 'react';
import ImageFrame from '@/components/ui/ImageFrame';

// Each product shows at least these three views (full length, detail, texture).
// Slots without a photo show a labeled tonal panel.
const LABELS = ['Full length', 'Detail', 'Texture'];

function buildSlides(product) {
  const count = Math.max(LABELS.length, product.images.length);
  return Array.from({ length: count }, (_, index) => {
    const label = LABELS[index] ?? `View ${index + 1}`;
    return {
      src: product.images[index] ?? null,
      label,
      alt: `${product.name}, ${label.toLowerCase()}`,
    };
  });
}

/*
  Two layouts, designed separately:
   - Phones/tablets: a full-bleed horizontal strip that snaps image by image,
     with a "1 / 3" counter.
   - Desktop (1024px+): thumbnails on the left, large image on the right.
     Images are stacked and crossfade (opacity only).
  Both are in the DOM; CSS shows one. The hidden one is display:none, so it
  is ignored by screen readers and the keyboard.
*/
export default function ProductGallery({ product }) {
  const slides = buildSlides(product);
  const [active, setActive] = useState(0);
  const [stripIndex, setStripIndex] = useState(0);

  function handleStripScroll(event) {
    const strip = event.currentTarget;
    setStripIndex(Math.round(strip.scrollLeft / strip.clientWidth));
  }

  return (
    <div>
      {/* Phones and tablets */}
      <div className="-mx-5 md:-mx-8 lg:hidden">
        <div
          tabIndex={0}
          role="region"
          aria-label={`${product.name} images`}
          onScroll={handleStripScroll}
          className="flex snap-x snap-mandatory overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden"
        >
          {slides.map((slide) => (
            <div key={slide.label} className="w-full shrink-0 snap-center">
              <ImageFrame
                src={slide.src}
                alt={slide.alt}
                label={slide.label}
                ratio="aspect-[3/4]"
              />
            </div>
          ))}
        </div>
        <p
          className="type-price mt-3 px-5 text-umber md:px-8"
          aria-hidden="true"
        >
          {stripIndex + 1} / {slides.length}
        </p>
      </div>

      {/* Desktop */}
      <div className="hidden lg:grid lg:grid-cols-[72px_1fr] lg:gap-4">
        <div className="flex flex-col gap-3">
          {slides.map((slide, index) => (
            <button
              key={slide.label}
              type="button"
              aria-label={`Show ${slide.label.toLowerCase()} image`}
              aria-pressed={index === active}
              onClick={() => setActive(index)}
              className={[
                'block border transition-[border-color] duration-(--duration-hover) ease-meridiem',
                index === active
                  ? 'border-ink'
                  : 'border-transparent hover:border-stone',
              ].join(' ')}
            >
              <ImageFrame
                src={slide.src}
                alt=""
                label=""
                ratio="aspect-[3/4]"
              />
            </button>
          ))}
        </div>

        <div className="relative aspect-3/4 bg-bone">
          {slides.map((slide, index) => (
            <div
              key={slide.label}
              aria-hidden={index !== active}
              className={[
                'absolute inset-0 transition-opacity duration-(--duration-panel) ease-meridiem',
                index === active ? 'opacity-100' : 'opacity-0',
              ].join(' ')}
            >
              <ImageFrame
                src={slide.src}
                alt={slide.alt}
                label={slide.label}
                className="size-full"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
