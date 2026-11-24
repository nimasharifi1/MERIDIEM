import { Link } from 'react-router-dom';

import ContentPage, { Block, List } from '@/components/layout/ContentPage';

export default function Terms() {
  return (
    <ContentPage
      eyebrow="Meridiem"
      title="Terms of use"
      updated="November 24, 2026"
      intro="Meridiem is a fictional store made as a portfolio project. These terms explain what that means for anyone using it."
    >
      <Block title="Nothing here is for sale">
        <p>
          No order is fulfilled, nothing is shipped, and no payment is taken.
          Checkout runs a simulated payment, so no money moves and no card
          details are collected. Products, prices, discount codes and stock
          exist to show how a store works.
        </p>
      </Block>

      <Block title="Sample pages">
        <p>
          The{' '}
          <Link to="/shipping" className="link-draw text-ink">
            shipping
          </Link>
          ,{' '}
          <Link to="/returns" className="link-draw text-ink">
            returns
          </Link>{' '}
          and FAQ pages show how those pages would read for a real store. They
          are not promises. There is no delivery and nothing to return.
        </p>
      </Block>

      <Block title="Using the demo">
        <p>
          You are welcome to browse, create a test account and place test
          orders. Please:
        </p>
        <List>
          <li>use made-up personal details (see the privacy page);</li>
          <li>do not try to break, overload or attack the site;</li>
          <li>
            do not post anything unlawful or offensive in the contact form.
          </li>
        </List>
      </Block>

      <Block title="Test data">
        <p>
          Accounts, orders, messages and everything else you create may be
          changed or deleted at any time, without notice.
        </p>
      </Block>

      <Block title="The brand and the work">
        <p>
          Meridiem is an invented brand, and any resemblance to a real company
          is a coincidence. The design, text and code are portfolio work.
          Photographs and images are used for demonstration only. Please do not
          reuse them as your own.
        </p>
      </Block>

      <Block title="No guarantees">
        <p>
          The demo is provided as it is. It can be slow, wrong, reset or taken
          offline at any time, and its owner is not responsible for anything
          lost or caused by using it.
        </p>
      </Block>
    </ContentPage>
  );
}
