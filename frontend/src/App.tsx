import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ToastProvider } from "./context/ToastContext";
import { AccountSettingsPage } from "./pages/AccountSettingsPage";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { AdminLoginPage } from "./pages/AdminLoginPage";
import { AdminShopsPage } from "./pages/AdminShopsPage";
import { AdminUsersPage } from "./pages/AdminUsersPage";
import { CartPage } from "./pages/CartPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DeliverySignupPage } from "./pages/DeliverySignupPage";
import { ExploreShopsPage } from "./pages/ExploreShopsPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { LoginPage } from "./pages/LoginPage";
import { OtpVerifyPage } from "./pages/OtpVerifyPage";
import { ProductDetailsPage } from "./pages/ProductDetailsPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { ShopDetailsPage } from "./pages/ShopDetailsPage";
import { ShopkeeperDashboardPage } from "./pages/ShopkeeperDashboardPage";
import { ShopkeeperSignupPage } from "./pages/ShopkeeperSignupPage";
import { SignupPage } from "./pages/SignupPage";
import { WishlistPage } from "./pages/WishlistPage";

export function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginPage portalRole="CUSTOMER" />} />
          <Route path="/signup" element={<SignupPage portalRole="CUSTOMER" />} />
          <Route path="/shopkeeper/login" element={<LoginPage portalRole="SHOPKEEPER" />} />
          <Route path="/shopkeeper/signup" element={<ShopkeeperSignupPage />} />
          <Route path="/shopkeeper/dashboard" element={<ShopkeeperDashboardPage />} />
          <Route path="/delivery/login" element={<LoginPage portalRole="DELIVERY_PARTNER" />} />
          <Route path="/delivery/signup" element={<DeliverySignupPage />} />
          <Route path="/verify-otp" element={<OtpVerifyPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/shops" element={<ExploreShopsPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/admin" element={<Navigate to="/admin/login" replace />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/users" element={<AdminUsersPage />} />
          <Route path="/admin/shops" element={<AdminShopsPage />} />
          <Route path="/shops" element={<ExploreShopsPage />} />
          <Route path="/shops/:shopId" element={<ShopDetailsPage />} />
          <Route path="/products/:productId" element={<ProductDetailsPage />} />
          <Route path="/account" element={<AccountSettingsPage />} />
          <Route path="/profile" element={<AccountSettingsPage />} />
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
