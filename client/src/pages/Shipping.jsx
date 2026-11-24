import { Link } from 'react-router-dom';

import ContentPage, { Block, List } from '@/components/layout/ContentPage';
import { FREE_SHIPPING_THRESHOLD_CENTS } from '@/config';
import { formatPrice } from '@/lib/format';

/*
  shortcut: these figures are written out here. They match the delivery methods in the database
  (Standard, Express), which have no admin screen yet. Change both together if you change prices.
*/
export default function Shipping() {
  return (
    <ContentPage
      eyebrow="Help"
      title="Shipping and delivery"
      sample
      intro="Two delivery options, with the price and an estimated time shown at checkout before you pay."
    >
      <Block title="Delivery options">
        <List>
          <li>
            <span className="text-ink">Standard</span>: $8, estimated 3 to 5
            days. Free on orders over{' '}
            {formatPrice(FREE_SHIPPING_THRESHOLD_CENTS)} (after any discount).
          </li>
          <li>
            <span className="text-ink">Express</span>: $20, estimated 1 to 2
            days.
          </li>
        </List>
        <p>
          Delivery times are estimates, not guarantees, and can be affected by
          carriers, customs and public holidays.
        </p>
      </Block>

      <Block title="Where we deliver">
        <p>
          Enter your delivery address at checkout. If we cannot deliver to it,
          we will contact you and refund the order in full.
        </p>
      </Block>

      <Block title="Duties and taxes">
        <p>
          Prices are in US dollars. Import duties and local taxes are not
          calculated or added at checkout. For deliveries across borders, the
          carrier or customs authority may ask you to pay them on arrival.
        </p>
      </Block>

      <Block title="Tracking your order">
        <p>
          We do not send tracking emails yet. Signed-in customers can see the
          status of an order under Orders in their{' '}
          <Link to="/account" className="link-draw text-ink">
            account
          </Link>
          . For anything else,{' '}
          <Link to="/contact" className="link-draw text-ink">
            write to us
          </Link>{' '}
          with your order number.
        </p>
      </Block>

      <Block title="Damaged or missing items">
        <p>
          If something arrives damaged, or is missing from your order, tell us
          within 14 days and we will put it right.
        </p>
      </Block>
    </ContentPage>
  );
}
