import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';

import ScrollToTop from '@/components/layout/ScrollToTop';
import Layout from '@/components/layout/Layout';
import AuthProvider from '@/components/auth/AuthProvider';
import RequireAuth from '@/components/auth/RequireAuth';
import Home from '@/pages/Home';
import Shop from '@/pages/Shop';
import Product from '@/pages/Product';
import Cart from '@/pages/Cart';
import Checkout from '@/pages/Checkout';
import Order from '@/pages/Order';
import Collections from '@/pages/Collections';
import Collection from '@/pages/Collection';
import Auth from '@/pages/Auth';
import Account from '@/pages/Account';
import About from '@/pages/About';
// import Contact from '@/pages/Contact';
import Faq from '@/pages/Faq';
import Shipping from '@/pages/Shipping';
import Returns from '@/pages/Returns';
import Privacy from '@/pages/Privacy';
import Terms from '@/pages/Terms';
import DesignSystem from '@/pages/DesignSystem';
import NotFound from '@/pages/NotFound';

// The admin is a separate chunk: customers never download it.
const AdminApp = lazy(() => import('@/pages/admin/AdminApp'));

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollToTop />
        <Routes>
          {/* The admin has its own frame: no storefront header, footer or cart. */}
          <Route
            path="/admin/*"
            element={
              <Suspense fallback={null}>
                <AdminApp />
              </Suspense>
            }
          />

          {/* Every storefront page renders inside the shared header and footer. */}
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/shop/:segment" element={<Shop />} />
            <Route path="/search" element={<Shop scope="search" />} />
            <Route path="/product/:slug" element={<Product />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/order/:orderNumber" element={<Order />} />
            <Route path="/collections" element={<Collections />} />
            <Route path="/collections/:slug" element={<Collection />} />
            <Route path="/login" element={<Auth mode="login" />} />
            <Route path="/register" element={<Auth mode="register" />} />

            {/* Pages that need a signed-in user. */}
            <Route element={<RequireAuth />}>
              <Route path="/account" element={<Account />} />
            </Route>

            {/* Text pages (linked from the footer). */}
            <Route path="/about" element={<About />} />
            {/* <Route path="/contact" element={<Contact />} /> */}
            <Route path="/faq" element={<Faq />} />
            <Route path="/shipping" element={<Shipping />} />
            <Route path="/returns" element={<Returns />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />

            <Route path="/design" element={<DesignSystem />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
