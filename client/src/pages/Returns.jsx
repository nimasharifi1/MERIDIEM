import { Link } from 'react-router-dom';

import ContentPage, { Block, List } from '@/components/layout/ContentPage';
import { CONTACT_EMAIL } from '@/config';

export default function Returns() {
  return (
    <ContentPage
      eyebrow="Help"
      title="Returns and refunds"
      sample
      intro="If something is not right, return it within 30 days of delivery for a refund."
    >
      <Block title="What can be returned">
        <List>
          <li>
            Items that are unworn, unwashed and unaltered, in their original
            condition.
          </li>
          <li>Items with the original tags still attached.</li>
        </List>
        <p>
          For hygiene reasons we cannot accept returns of items that show signs
          of wear, washing or alteration.
        </p>
      </Block>

      <Block title="How to return an item">
        <List>
          <li>
            <Link to="/contact" className="link-draw text-ink">
              Write to us
            </Link>{' '}
            or email {CONTACT_EMAIL} within 30 days of delivery. Include your
            order number and the items you want to return.
          </li>
          <li>We will send you the return address and instructions.</li>
          <li>
            Pack the items securely and send them back. Keep your proof of
            postage.
          </li>
        </List>
        <p>
          The cost of returning an item is paid by you, unless the item is
          faulty or we sent the wrong one.
        </p>
      </Block>

      <Block title="Refunds">
        <p>
          Once we receive and check your return, we refund the price of the
          items to the payment method used for the order. Original shipping is
          refunded only if we cancel the order or the item was faulty. Refunds
          can take several days to appear, depending on your bank.
        </p>
      </Block>

      <Block title="Exchanges">
        <p>
          The quickest way to exchange for another size is to return the item
          for a refund and place a new order, because sizes can sell out. If you
          would like us to hold a size for you, write to us first.
        </p>
      </Block>

      <Block title="Faulty items">
        <p>
          If an item is faulty or not as described, tell us within 14 days of
          delivery. We will arrange a return at our cost and offer a refund or a
          replacement.
        </p>
      </Block>
    </ContentPage>
  );
}
