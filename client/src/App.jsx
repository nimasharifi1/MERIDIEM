import { BrowserRouter, Routes, Route } from 'react-router-dom';

import ScrollToTop from '@/components/layout/ScrollToTop';
import Layout from '@/components/layout/Layout';
import Home from '@/pages/Home';
import Shop from '@/pages/Shop';
import Product from '@/pages/Product';
import Collections from '@/pages/Collections';
import Collection from '@/pages/Collection';
import DesignSystem from '@/pages/DesignSystem';
import NotFound from '@/pages/NotFound';

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        {/* Every page renders inside the shared header and footer. */}
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/shop/:segment" element={<Shop />} />
          <Route path="/search" element={<Shop scope="search" />} />
          <Route path="/product/:slug" element={<Product />} />
          <Route path="/collections" element={<Collections />} />
          <Route path="/collections/:slug" element={<Collection />} />
          <Route path="/design" element={<DesignSystem />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
