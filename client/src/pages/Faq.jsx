import { Link } from 'react-router-dom';

import ContentPage from '@/components/layout/ContentPage';
import Accordion from '@/components/ui/Accordion';
import { CONTACT_EMAIL, FREE_SHIPPING_THRESHOLD_CENTS } from '@/config';
import { formatPrice } from '@/lib/format';

const link = (to, label) => (
  <Link to={to} className="link-draw text-ink">
    {label}
  </Link>
);

const ITEMS = [
  {
    title: 'How do I find my size?',
    content: (
      <p>
        Each product page has a size guide with measurements. If you are between
        two sizes, choose the larger one for a relaxed fit and the smaller one
        for a closer fit. If you are unsure, {link('/contact', 'write to us')}{' '}
        and we will help.
      </p>
    ),
  },
  {
    title: 'Where is my order?',
    content: (
      <p>
        If you ordered while signed in, open your {link('/account', 'account')}{' '}
        and look under Orders. If you ordered as a guest, the confirmation page
        shown right after checkout has your order details, so note your order
        number. We do not send confirmation or tracking emails yet.{' '}
        {link('/contact', 'Write to us')} with your order number and we will
        tell you where it is.
      </p>
    ),
  },
  {
    title: 'Can I change or cancel an order?',
    content: (
      <p>
        Write to us as soon as you can with your order number. We can change or
        cancel an order that has not been shipped yet.
      </p>
    ),
  },
  {
    title: 'How long does delivery take, and what does it cost?',
    content: (
      <p>
        Standard delivery costs $8 and takes an estimated 3 to 5 days. It is
        free on orders over {formatPrice(FREE_SHIPPING_THRESHOLD_CENTS)}.
        Express costs $20 and takes an estimated 1 to 2 days. Details are on the{' '}
        {link('/shipping', 'shipping page')}.
      </p>
    ),
  },
  {
    title: 'How do returns work?',
    content: (
      <p>
        You can return unworn items within 30 days of delivery. Read the full
        process on the {link('/returns', 'returns page')}.
      </p>
    ),
  },
  {
    title: 'Which payment methods do you accept?',
    // shortcut: update this answer when a real payment provider is integrated and tested.
    content: (
      <p>
        Checkout currently runs in a test mode: it simulates a payment, takes no
        money and collects no card details. Real payment methods will be listed
        here once they are connected.
      </p>
    ),
  },
  {
    title: 'How do I use a discount code?',
    content: (
      <p>
        Enter it in your bag before checkout. One code can be used per order.
        Some codes need a minimum spend or end on a certain date, and the bag
        tells you if a code cannot be applied.
      </p>
    ),
  },
  {
    title: 'How should I care for my clothes?',
    content: (
      <p>
        Each product page lists its material and care instructions. As a rule,
        air wool and brush it rather than washing it often, wash linen and
        cotton cool, and follow the label for silk. Write to us if you are not
        sure about a particular piece.
      </p>
    ),
  },
  {
    title: 'A size I want is sold out. Will it come back?',
    content: (
      <p>
        We make small runs, so we cannot promise a restock. Sizes marked as sold
        out are not available right now. You can write to us to ask whether a
        size is planned.
      </p>
    ),
  },
  {
    title: 'What happens to my personal information?',
    content: (
      <p>
        We keep only what we need to run your account and orders, and we never
        collect or store card details. The {link('/privacy', 'privacy policy')}{' '}
        lists exactly what we store. You can also ask us to delete your data at{' '}
        {CONTACT_EMAIL}.
      </p>
    ),
  },
];

export default function Faq() {
  return (
    <ContentPage
      sample
      eyebrow="Help"
      title="Frequently asked questions"
      intro="The quick answers. If yours is not here, write to us."
    >
      <Accordion items={ITEMS} />
    </ContentPage>
  );
}
