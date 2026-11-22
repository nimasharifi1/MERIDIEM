import { Link } from 'react-router-dom';

import ContentPage, { Block } from '@/components/layout/ContentPage';
import { CONTACT_EMAIL } from '@/config';

export default function Terms() {
  return (
    <ContentPage
      eyebrow="Meridiem"
      title="Terms and conditions"
      updated="November 23, 2026"
      intro="These terms apply when you browse this site or place an order with Meridiem."
    >
      <Block title="Orders">
        <p>
          When you place an order you are asking to buy the items in it. Your
          order is confirmed when you see the confirmation page with an order
          number. We may cancel an order if an item turns out to be unavailable,
          or if a price was shown by mistake. If we do, we will tell you and
          refund anything you paid.
        </p>
      </Block>

      <Block title="Prices and availability">
        <p>
          Prices are shown in US dollars and can change at any time, but the
          price you saw when you placed your order is the price you pay. Stock
          is limited, and items can sell out. Delivery costs are shown at
          checkout. Duties and local taxes are not added at checkout.
        </p>
      </Block>

      <Block title="Payment">
        <p>
          Checkout currently runs in a test mode that simulates a payment. No
          money is taken and no card details are collected. Real payment terms
          will be added here when payment is connected.
        </p>
      </Block>

      <Block title="Discount codes">
        <p>
          One code can be used per order. A code can have a minimum spend, a
          start and end date and a limited number of uses, and it cannot be
          exchanged for money. We may withdraw a code at any time. A code that
          has not been used on an order is then no longer valid.
        </p>
      </Block>

      <Block title="Delivery and returns">
        <p>
          Delivery is described on the{' '}
          <Link to="/shipping" className="link-draw text-ink">
            shipping page
          </Link>{' '}
          and returns and refunds on the{' '}
          <Link to="/returns" className="link-draw text-ink">
            returns page
          </Link>
          . Both form part of these terms.
        </p>
      </Block>

      <Block title="Your account">
        <p>
          You are responsible for keeping your password private and for what
          happens under your account. Tell us at {CONTACT_EMAIL} if you think
          someone else has used it.
        </p>
      </Block>

      <Block title="Our content">
        <p>
          The text, photographs, designs and logo on this site belong to
          Meridiem. You may view them for your own use, but you may not copy or
          reuse them without our written permission.
        </p>
      </Block>

      <Block title="Our responsibility">
        <p>
          We take care to describe our products accurately, but colors can look
          different on different screens. To the extent the law allows, we are
          not liable for indirect or consequential losses. Nothing in these
          terms limits rights you have by law as a consumer.
        </p>
      </Block>

      <Block title="Changes and questions">
        <p>
          We may update these terms, and will change the date at the top when we
          do. Orders are governed by the terms in force when they were placed.
          Questions? Write to {CONTACT_EMAIL}.
        </p>
      </Block>
    </ContentPage>
  );
}
