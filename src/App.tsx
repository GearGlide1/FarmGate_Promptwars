import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './app/AppContext';
import { RequireRole } from './app/RouteGuards';
import { LoginPage } from './features/auth/LoginPage';
import { BuyerDashboardPage } from './features/buyer/BuyerDashboardPage';
import { BuyerRequirementsPage } from './features/buyer/BuyerRequirementsPage';
import { PostRequirementPage } from './features/buyer/PostRequirementPage';
import { DealPage } from './features/deals/DealPage';
import { FarmerDashboardPage } from './features/farmer/FarmerDashboardPage';
import { FarmerListingsPage } from './features/farmer/FarmerListingsPage';
import { FarmerSellPage } from './features/farmer/FarmerSellPage';
import { HubDashboardPage } from './features/hub/HubDashboardPage';
import { HubDispatchPage } from './features/hub/HubDispatchPage';
import { MarketplacePage } from './features/marketplace/MarketplacePage';
import { OrderConfirmPage } from './features/orders/OrderConfirmPage';
import { OrderDetailPage } from './features/orders/OrderDetailPage';
import { OrdersListPage } from './features/orders/OrdersListPage';
import { ProfilePage } from './features/profile/ProfilePage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/farmer/dashboard"
        element={
          <RequireRole allowed={['farmer']}>
            <FarmerDashboardPage />
          </RequireRole>
        }
      />
      <Route
        path="/farmer/sell"
        element={
          <RequireRole allowed={['farmer']}>
            <FarmerSellPage />
          </RequireRole>
        }
      />
      <Route
        path="/farmer/listings"
        element={
          <RequireRole allowed={['farmer']}>
            <FarmerListingsPage />
          </RequireRole>
        }
      />

      <Route
        path="/buyer/dashboard"
        element={
          <RequireRole allowed={['buyer']}>
            <BuyerDashboardPage />
          </RequireRole>
        }
      />
      <Route
        path="/buyer/requirements/new"
        element={
          <RequireRole allowed={['buyer']}>
            <PostRequirementPage />
          </RequireRole>
        }
      />
      <Route
        path="/buyer/requirements"
        element={
          <RequireRole allowed={['buyer']}>
            <BuyerRequirementsPage />
          </RequireRole>
        }
      />

      <Route
        path="/marketplace"
        element={
          <RequireRole allowed={['farmer', 'buyer']}>
            <MarketplacePage />
          </RequireRole>
        }
      />
      <Route
        path="/deal/:id"
        element={
          <RequireRole allowed={['farmer', 'buyer']}>
            <DealPage />
          </RequireRole>
        }
      />

      <Route
        path="/orders/:id/confirm"
        element={
          <RequireRole allowed={['farmer', 'buyer']}>
            <OrderConfirmPage />
          </RequireRole>
        }
      />
      <Route
        path="/orders"
        element={
          <RequireRole allowed={['farmer', 'buyer', 'hub']}>
            <OrdersListPage />
          </RequireRole>
        }
      />
      <Route
        path="/orders/:id"
        element={
          <RequireRole allowed={['farmer', 'buyer', 'hub']}>
            <OrderDetailPage />
          </RequireRole>
        }
      />

      <Route
        path="/hub/dashboard"
        element={
          <RequireRole allowed={['hub']}>
            <HubDashboardPage />
          </RequireRole>
        }
      />
      <Route
        path="/hub/dispatch"
        element={
          <RequireRole allowed={['hub']}>
            <HubDispatchPage />
          </RequireRole>
        }
      />

      <Route
        path="/profile"
        element={
          <RequireRole allowed={['farmer', 'buyer', 'hub']}>
            <ProfilePage />
          </RequireRole>
        }
      />

      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}
