import { Link } from 'react-router-dom';
import Wordmark from '@/components/layout/Wordmark';

const groups = [
  {
    title: 'Shop',
    links: [
      { label: 'New in', to: '/shop/new' },
      { label: 'Women', to: '/shop/women' },
      { label: 'Men', to: '/shop/men' },
      { label: 'Collections', to: '/collections' },
    ],
  },
  {
    title: 'Help',
    links: [
      { label: 'FAQ', to: '/faq' },
      { label: 'Shipping', to: '/shipping' },
      { label: 'Returns', to: '/returns' },
      // { label: 'Contact', to: '/contact' },
    ],
  },
  {
    title: 'Meridiem',
    links: [
      { label: 'About', to: '/about' },
      { label: 'Privacy', to: '/privacy' },
      { label: 'Terms', to: '/terms' },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="bg-ink text-ivory">
      <div className="container-page py-16 md:py-24">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <Wordmark />
            <p className="mt-6 max-w-[40ch] text-small text-ivory/70">
              Considered clothing for women and men, designed around the light
              of the day. Natural fabrics, quiet cuts, made to last.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            {groups.map((group) => (
              <nav key={group.title} aria-label={group.title}>
                <h2 className="type-label font-sans text-ivory/70">
                  {group.title}
                </h2>
                <ul className="mt-4 flex flex-col gap-3">
                  {group.links.map((link) => (
                    <li key={link.to}>
                      <Link to={link.to} className="link-draw text-small">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-2 border-t border-ivory/20 pt-8 text-small text-ivory/70 md:flex-row md:justify-between">
          <p>
            © {new Date().getFullYear()} Meridiem, a fictional brand made for a
            portfolio.
          </p>
          <p>Prices in US dollars.</p>
        </div>
      </div>
    </footer>
  );
}
