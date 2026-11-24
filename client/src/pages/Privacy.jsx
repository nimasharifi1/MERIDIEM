import ContentPage, { Block, List } from '@/components/layout/ContentPage';

export default function Privacy() {
  return (
    <ContentPage
      eyebrow="Meridiem"
      title="Privacy"
      updated="November 24, 2026"
      intro="Meridiem is a fictional store built as a portfolio project. This page says plainly what the demo stores and who can see it."
    >
      <Block title="Please use made-up details">
        <p>
          Nothing here is a real shop, so there is no reason to give real
          personal information. Use an invented name, address and email address,
          and do not reuse a password from anywhere else.
        </p>
      </Block>

      <Block title="What the demo stores">
        <p>
          To make the shop work, the demo keeps whatever you enter in its
          database:
        </p>
        <List>
          <li>
            <span className="text-ink">An account:</span> name, email address
            and a password. The password is stored only as a one-way scrambled
            value, never as text.
          </li>
          <li>
            <span className="text-ink">Saved addresses</span> you add to an
            account.
          </li>
          <li>
            <span className="text-ink">Test orders:</span> the items, the
            address and email you typed, the amounts, and the result of the
            simulated payment.
          </li>
          <li>
            <span className="text-ink">Your bag and wishlist.</span>
          </li>
          <li>
            <span className="text-ink">
              Contact messages and newsletter sign-ups:
            </span>{' '}
            the name, email and message you type. Nothing is sent out: no emails
            go to anyone, and the newsletter does not exist.
          </li>
        </List>
      </Block>

      <Block title="What it does not do">
        <p>
          No real payment is taken and no card details are collected or stored.
          There are no advertising or analytics trackers, and your information
          is not sold or passed to other companies.
        </p>
      </Block>

      <Block title="Cookies">
        <p>Only two, both needed for the shop to work:</p>
        <List>
          <li>
            <span className="text-ink">meridiem_sid</span> keeps you signed in
            for up to 14 days or until you sign out.
          </li>
          <li>
            <span className="text-ink">meridiem_cart</span> remembers your bag
            if you are not signed in, for up to 30 days.
          </li>
        </List>
      </Block>

      <Block title="Who can see it">
        <p>
          The site&apos;s owner can see everything stored in the demo, including
          test orders and messages. The company hosting the site stores the data
          on its servers.
        </p>
      </Block>

      <Block title="Removal">
        <p>
          The demo&apos;s data can be reset or deleted at any time without
          notice. If you entered something you want removed, ask the site&apos;s
          owner through the portfolio where you found this link.
        </p>
      </Block>
    </ContentPage>
  );
}
