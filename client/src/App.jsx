import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import ScrollToTop from '@/components/layout/ScrollToTop';
import Layout from '@/components/layout/Layout';
import AuthProvider from '@/components/auth/AuthProvider';
import RequireAuth from '@/components/auth/RequireAuth';
import RequireAdmin from '@/components/admin/RequireAdmin';
import AdminLayout from '@/components/admin/AdminLayout';
import Dashboard from '@/pages/admin/Dashboard';
import Products from '@/pages/admin/Products';
import ProductEdit from '@/pages/admin/ProductEdit';
import Catalog from '@/pages/admin/Catalog';
import Orders from '@/pages/admin/Orders';
import OrderDetail from '@/pages/admin/OrderDetail';
import Customers from '@/pages/admin/Customers';
import Discounts from '@/pages/admin/Discounts';
import Inbox from '@/pages/admin/Inbox';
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
import Contact from '@/pages/Contact';
import Faq from '@/pages/Faq';
import Shipping from '@/pages/Shipping';
import Returns from '@/pages/Returns';
import Privacy from '@/pages/Privacy';
import Terms from '@/pages/Terms';
import DesignSystem from '@/pages/DesignSystem';
import NotFound from '@/pages/NotFound';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollToTop />
        <Routes>
          {/* The admin has its own frame: no storefront header, footer or cart. */}
          <Route element={<RequireAdmin />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<Dashboard />} />
              <Route path="/admin/orders" element={<Orders />} />
              <Route
                path="/admin/orders/:orderNumber"
                element={<OrderDetail />}
              />
              <Route path="/admin/products" element={<Products />} />
              <Route
                path="/admin/products/new"
                element={<ProductEdit mode="new" />}
              />
              <Route
                path="/admin/products/:id"
                element={<ProductEdit mode="edit" />}
              />
              <Route path="/admin/catalog" element={<Catalog />} />
              <Route path="/admin/customers" element={<Customers />} />
              <Route path="/admin/discounts" element={<Discounts />} />
              <Route path="/admin/inbox" element={<Inbox />} />
              <Route
                path="/admin/*"
                element={<Navigate to="/admin" replace />}
              />
            </Route>
          </Route>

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
            <Route path="/contact" element={<Contact />} />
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
