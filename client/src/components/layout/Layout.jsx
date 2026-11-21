import { Outlet } from 'react-router-dom';

import AnnouncementBar from '@/components/layout/AnnouncementBar';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import CartProvider from '@/components/cart/CartProvider';
import QuickViewProvider from '@/components/shop/QuickViewProvider';

/*
  The shell around every page. Each page renders its own <main>,
  so the skip link targets this wrapper div instead.
  CartProvider holds the bag and its drawer; QuickViewProvider sits inside it
  because quick view adds to the bag.
*/
export default function Layout() {
  return (
    <CartProvider>
      <QuickViewProvider>
        <a
          href="#main"
          className="type-label sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-ink focus:px-4 focus:py-3 focus:text-ivory"
        >
          Skip to content
        </a>

        <AnnouncementBar />
        <Header />

        <div id="main" tabIndex={-1} className="outline-none">
          <Outlet />
        </div>

        <Footer />
      </QuickViewProvider>
    </CartProvider>
  );
}
