import { FREE_SHIPPING_THRESHOLD_CENTS } from '@/config';
import { formatPrice } from '@/lib/format';

export default function AnnouncementBar() {
  return (
    <div className="bg-ink text-ivory">
      <div className="container-page grid h-10 items-center md:grid-cols-[1fr_auto_1fr]">
        <span aria-hidden="true" className="hidden md:block" />
        <p className="text-center text-small">
          Complimentary shipping on orders over{' '}
          {formatPrice(FREE_SHIPPING_THRESHOLD_CENTS)}
        </p>
        <p className="hidden text-right text-small text-ivory/70 md:block">
          30-day returns
        </p>
      </div>
    </div>
  );
}
