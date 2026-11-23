import { Routes, Route, Navigate } from 'react-router-dom';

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

// Mounted at /admin/* by App.jsx, so these paths are relative to /admin.
// The real lock is on the server (requireAdmin); this only shapes the screens.
export default function AdminApp() {
  return (
    <Routes>
      <Route element={<RequireAdmin />}>
        <Route element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:orderNumber" element={<OrderDetail />} />
          <Route path="products" element={<Products />} />
          <Route path="products/new" element={<ProductEdit mode="new" />} />
          <Route path="products/:id" element={<ProductEdit mode="edit" />} />
          <Route path="catalog" element={<Catalog />} />
          <Route path="customers" element={<Customers />} />
          <Route path="discounts" element={<Discounts />} />
          <Route path="inbox" element={<Inbox />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
