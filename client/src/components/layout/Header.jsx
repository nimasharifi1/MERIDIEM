import { useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, Search, ShoppingBag, User } from 'lucide-react';

import IconButton from '@/components/ui/IconButton';
import Wordmark from '@/components/layout/Wordmark';
import MobileMenu from '@/components/layout/MobileMenu';
import { useCart } from '@/context/cart';
import { NAV_LINKS } from '@/config';

export default function Header() {
  const menuButtonRef = useRef(null);
  const { pathname } = useLocation();
  const { itemCount, openDrawer, bagButtonRef } = useCart();

  // Instead of a true/false flag, remember WHICH page the menu was opened on.
  // The menu is open only while we are still on that page, so navigating
  // anywhere closes it automatically. No effect is needed.
  const [menuOpenedOn, setMenuOpenedOn] = useState(null);
  const menuOpen = menuOpenedOn === pathname;

  return (
    <header className="sticky top-0 z-40 border-b border-stone bg-ivory">
      <div className="container-page grid h-16 grid-cols-[1fr_auto_1fr] items-center">
        {/* Left: menu button on mobile, wordmark on desktop */}
        <div className="flex min-w-0 items-center">
          <IconButton
            ref={menuButtonRef}
            label="Open menu"
            className="-ml-3 lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpenedOn(pathname)}
          >
            <Menu size={22} strokeWidth={1.5} />
          </IconButton>
          <Wordmark className="hidden lg:inline-block" />
        </div>

        {/* Center: navigation on desktop, wordmark on mobile */}
        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex gap-12">
            {NAV_LINKS.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  className={({ isActive }) =>
                    [
                      'type-label link-draw inline-block',
                      isActive ? 'bg-size-[100%_1px]' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <Wordmark className="lg:hidden" />

        {/* Right: search, account, bag.
            Search and account are hidden below 640px with max-sm:hidden
            (account is inside the mobile menu instead). */}
        <div className="-mr-3 flex min-w-0 items-center justify-end">
          <IconButton
            as={Link}
            to="/search"
            label="Search"
            className="max-sm:hidden"
          >
            <Search size={20} strokeWidth={1.5} />
          </IconButton>
          <IconButton
            as={Link}
            to="/account"
            label="Account"
            className="max-sm:hidden"
          >
            <User size={20} strokeWidth={1.5} />
          </IconButton>
          <IconButton
            ref={bagButtonRef}
            label={
              itemCount > 0
                ? `Bag, ${itemCount} ${itemCount === 1 ? 'item' : 'items'}`
                : 'Bag'
            }
            aria-haspopup="dialog"
            onClick={openDrawer}
          >
            <ShoppingBag size={20} strokeWidth={1.5} />
            {itemCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute right-0.5 top-0.5 flex size-4 items-center justify-center rounded-full bg-ink text-[0.625rem] leading-none text-ivory"
              >
                {itemCount}
              </span>
            )}
          </IconButton>
        </div>
      </div>

      <MobileMenu
        open={menuOpen}
        onClose={() => setMenuOpenedOn(null)}
        links={NAV_LINKS}
        triggerRef={menuButtonRef}
      />
    </header>
  );
}
