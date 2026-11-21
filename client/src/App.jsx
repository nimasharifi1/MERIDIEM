import { BrowserRouter, Routes, Route } from 'react-router-dom';

import ScrollToTop from '@/components/layout/ScrollToTop';
import Layout from '@/components/layout/Layout';
import AuthProvider from '@/components/auth/AuthProvider';
import RequireAuth from '@/components/auth/RequireAuth';
import Home from '@/pages/Home';
import Shop from '@/pages/Shop';
import Product from '@/pages/Product';
import Cart from '@/pages/Cart';
import Collections from '@/pages/Collections';
import Collection from '@/pages/Collection';
import Auth from '@/pages/Auth';
import Account from '@/pages/Account';
import DesignSystem from '@/pages/DesignSystem';
import NotFound from '@/pages/NotFound';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollToTop />
        <Routes>
          {/* Every page renders inside the shared header and footer. */}
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/shop/:segment" element={<Shop />} />
            <Route path="/search" element={<Shop scope="search" />} />
            <Route path="/product/:slug" element={<Product />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/collections" element={<Collections />} />
            <Route path="/collections/:slug" element={<Collection />} />
            <Route path="/login" element={<Auth mode="login" />} />
            <Route path="/register" element={<Auth mode="register" />} />

            {/* Pages that need a signed-in user. */}
            <Route element={<RequireAuth />}>
              <Route path="/account" element={<Account />} />
            </Route>

            <Route path="/design" element={<DesignSystem />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
