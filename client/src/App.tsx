import { Route, Routes } from 'react-router';
import { AdminEventsPage } from './admin/AdminEventsPage';
import { LoginPage } from './auth/LoginPage';
import { RegisterPage } from './auth/RegisterPage';
import { PublicOnly, RequireAdmin, RequireAuth } from './auth/route-guards';
import { MyBookingsPage } from './bookings/MyBookingsPage';
import { EventsPage } from './events/EventsPage';
import { Layout } from './layout/Layout';
import { NotFoundPage } from './layout/NotFoundPage';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route element={<RequireAuth />}>
          <Route index element={<EventsPage />} />
          <Route path="bookings" element={<MyBookingsPage />} />
          <Route element={<RequireAdmin />}>
            <Route path="admin" element={<AdminEventsPage />} />
          </Route>
        </Route>
        <Route element={<PublicOnly />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
