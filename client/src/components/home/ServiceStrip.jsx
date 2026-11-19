import { Package, RotateCcw, Leaf, MessageCircle } from 'lucide-react';

import { FREE_SHIPPING_THRESHOLD_CENTS } from '@/config';
import { formatPrice } from '@/lib/format';

const items = [
  {
    icon: Package,
    title: 'Complimentary shipping',
    text: `On all orders over ${formatPrice(FREE_SHIPPING_THRESHOLD_CENTS)}`,
  },
  { icon: RotateCcw, title: 'Easy returns', text: '30-day return policy' },
  {
    icon: Leaf,
    title: 'Natural fabrics',
    text: 'Wool, linen, silk and cotton',
  },
  {
    icon: MessageCircle,
    title: 'Fit advice',
    text: 'Write to us, we reply within a day',
  },
];

// Text is ink, not umber: umber on bone does not reach 4.5:1 contrast.
export default function ServiceStrip() {
  return (
    <section aria-label="Our promises" className="bg-bone">
      <div className="container-page grid grid-cols-1 gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex items-start gap-4">
            <Icon
              size={24}
              strokeWidth={1.5}
              aria-hidden="true"
              className="shrink-0"
            />
            <div>
              <h2 className="text-small font-medium">{title}</h2>
              <p className="mt-1 text-small">{text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
