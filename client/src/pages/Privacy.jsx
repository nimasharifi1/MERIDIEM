import { Link } from 'react-router-dom';

import ContentPage, { Block, List } from '@/components/layout/ContentPage';
import { CONTACT_EMAIL } from '@/config';

export default function Privacy() {
  return (
    <ContentPage
      eyebrow="Meridiem"
      title="Privacy policy"
      updated="November 23, 2026"
      intro="This page explains what personal information Meridiem keeps, why, and what you can ask us to do with it."
    >
      <Block title="What we keep">
        <List>
          <li>
            <span className="text-ink">Your account:</span> your name, your
            email address and your password. The password is never stored as
            text, only as a one-way scrambled value that we cannot read back.
          </li>
          <li>
            <span className="text-ink">Addresses:</span> the delivery addresses
            you choose to save in your account.
          </li>
          <li>
            <span className="text-ink">Orders:</span> what you ordered, the
            delivery address and email used, the amounts, the discount code
            used, and whether the payment succeeded. We keep order records for
            as long as we need them for accounting and legal reasons.
          </li>
          <li>
            <span className="text-ink">Your bag and wishlist.</span>
          </li>
          <li>
            <span className="text-ink">Messages you send us</span> through the
            contact form: your name, email and message.
          </li>
          <li>
            <span className="text-ink">The newsletter:</span> your email
            address, if you subscribe.
          </li>
        </List>
      </Block>

      <Block title="What we do not keep">
        <p>
          We never collect or store card numbers or other payment card details.
          We do not use advertising or analytics trackers on this site, and we
          do not sell your information.
        </p>
      </Block>

      <Block title="Cookies">
        <p>
          We use only the cookies the shop needs to work. They are not used to
          follow you around the web.
        </p>
        <List>
          <li>
            <span className="text-ink">Sign-in cookie</span> (meridiem_sid):
            keeps you signed in for up to 14 days or until you sign out.
          </li>
          <li>
            <span className="text-ink">Bag cookie</span> (meridiem_cart):
            remembers your bag if you are not signed in, for up to 30 days.
          </li>
        </List>
      </Block>

      <Block title="Who sees your information">
        <p>
          Right now your information stays within this shop. We do not pass it
          to other companies. If we later add services such as a payment
          provider, a delivery carrier or an email service, we will share only
          what they need to do their job, and update this page first.
        </p>
      </Block>

      <Block title="Your choices">
        <p>
          You can change your name, password and saved addresses in your{' '}
          <Link to="/account" className="link-draw text-ink">
            account
          </Link>
          . You can ask us to show you the information we hold about you,
          correct it, delete it, or remove you from the newsletter by writing to{' '}
          {CONTACT_EMAIL}. We may need to keep order records that the law
          requires us to keep.
        </p>
      </Block>

      <Block title="Changes">
        <p>
          If we change this policy we will update the date at the top of this
          page.
        </p>
      </Block>
    </ContentPage>
  );
}
