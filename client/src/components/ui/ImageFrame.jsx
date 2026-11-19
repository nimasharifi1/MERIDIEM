import { useState } from 'react';

/**
 * A photo slot. If `src` is missing or fails to load, a flat tonal panel is
 * shown instead, so layouts never collapse or show a broken-image icon.
 *
 *   <ImageFrame src="/images/hero.jpg" alt="..." ratio="aspect-[4/5]" />
 *
 * Pass full Tailwind classes for `ratio` and `tone` (written out literally,
 * so Tailwind can find them). `children` render on top (used for the hover image).
 */
export default function ImageFrame({
  src,
  alt = '',
  ratio = '',
  tone = 'bg-bone',
  label = 'Photograph',
  className = '',
  imgClassName = '',
  children,
}) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  return (
    <div
      className={['relative overflow-hidden', tone, ratio, className]
        .filter(Boolean)
        .join(' ')}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          className={['absolute inset-0 size-full object-cover', imgClassName]
            .filter(Boolean)
            .join(' ')}
        />
      ) : (
        label && (
          <span
            aria-hidden="true"
            className="type-label absolute inset-0 flex items-center justify-center text-umber"
          >
            {label}
          </span>
        )
      )}
      {children}
    </div>
  );
}
