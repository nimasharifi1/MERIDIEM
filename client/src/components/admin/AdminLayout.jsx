import { useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Package,
  Percent,
  ShoppingBag,
  Tags,
  Users,
  X,
} from 'lucide-react';

import { useAuth } from '@/context/auth';
import useDialog from '@/lib/useDialog';

// Each later task adds its page here.
const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/catalog', label: 'Catalog', icon: Tags },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/discounts', label: 'Discounts', icon: Percent },
  { to: '/admin/inbox', label: 'Inbox', icon: Mail },
];
const linkClass = ({ isActive }) =>
  `flex items-center gap-3 px-3 py-3 text-body transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink ${
    isActive ? 'bg-bone text-ink' : 'text-umber hover:text-ink'
  }`;

/*
  The admin frame: no storefront header or footer. On desktop the sidebar is a
  fixed column; on small screens it is a drawer that closes by itself when the page changes.

*/
export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [openedOn, setOpenedOn] = useState(null);
  const open = openedOn === pathname;
  const menuButtonRef = useRef(null);
  const closeButtonRef = useRef(null);
  const sidebarRef = useRef(null);

  // Escape, focus trap, scroll lock and returning focus, shared with the storefront dialogs.
  useDialog({
    open,
    onClose: () => setOpenedOn(null),
    panelRef: sidebarRef,
    initialFocusRef: closeButtonRef,
    returnFocusRef: menuButtonRef,
  });

  return (
    <div className="min-h-screen bg-ivory text-ink lg:grid lg:grid-cols-[240px_1fr]">
      <header className="flex items-center justify-between border-b border-stone px-4 py-3 lg:hidden">
        <span className="font-display text-h3">Meridiem admin</span>
        <button
          ref={menuButtonRef}
          type="button"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="admin-sidebar"
          onClick={() => setOpenedOn(pathname)}
          className="p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <Menu size={22} aria-hidden="true" />
        </button>
      </header>

      {open && (
        <button
          type="button"
          aria-label="Close menu"
          tabIndex={-1}
          onClick={() => setOpenedOn(null)}
          className="fixed inset-0 z-30 bg-ink/40 lg:hidden"
        />
      )}

      <aside
        ref={sidebarRef}
        id="admin-sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex w-65 flex-col border-r border-stone bg-ivory p-4 transition-[transform,visibility] duration-200 lg:sticky lg:top-0 lg:h-screen lg:w-auto lg:translate-x-0 lg:visible ${
          open ? 'translate-x-0' : 'invisible -translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-3 py-2">
          <span className="font-display text-h3">Meridiem</span>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Close menu"
            onClick={() => setOpenedOn(null)}
            className="p-1 lg:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <p className="type-label px-3 text-umber">Admin</p>

        <nav aria-label="Admin" className="mt-6 flex flex-1 flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={linkClass}>
              <Icon size={18} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-stone pt-4">
          <p className="truncate px-3 text-small text-umber">{user.email}</p>
          <Link to="/" className={`${linkClass({ isActive: false })} mt-2`}>
            View store
          </Link>
          <button
            type="button"
            onClick={() => logout().catch(() => {})}
            className={`${linkClass({ isActive: false })} w-full`}
          >
            <LogOut size={18} aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
