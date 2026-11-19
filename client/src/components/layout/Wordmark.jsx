import { Link } from 'react-router-dom';
import { BRAND_NAME } from '@/config';

/*
  The logo is typographic: Newsreader capitals with wide tracking.
  It inherits its color, so it works on ivory (header) and on ink (footer).

  The negative right margin cancels the trailing letter-space so the word is
  optically centered. Tracking is tighter below 400px so the wordmark fits
  between the menu button and the bag on small phones.
*/
export default function Wordmark({ className = '' }) {
  return (
    <Link
      to="/"
      aria-label={`${BRAND_NAME}, home`}
      className={[
        'whitespace-nowrap font-display text-h3 font-normal uppercase',
        'tracking-[0.14em] mr-[-0.14em]',
        'min-[400px]:tracking-[0.22em] min-[400px]:mr-[-0.22em]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {BRAND_NAME}
    </Link>
  );
}
