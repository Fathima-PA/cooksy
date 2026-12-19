import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AdminLoginPage } from "./pages/AdminLoginPage";
import { AdminUsersPage } from "./pages/AdminUsersPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DeliverySignupPage } from "./pages/DeliverySignupPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { LoginPage } from "./pages/LoginPage";
import { OtpVerifyPage } from "./pages/OtpVerifyPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { ShopkeeperSignupPage } from "./pages/ShopkeeperSignupPage";
import { SignupPage } from "./pages/SignupPage";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage portalRole="CUSTOMER" />} />
        <Route path="/signup" element={<SignupPage portalRole="CUSTOMER" />} />
        <Route path="/shopkeeper/login" element={<LoginPage portalRole="SHOPKEEPER" />} />
        <Route path="/shopkeeper/signup" element={<ShopkeeperSignupPage />} />
        <Route path="/delivery/login" element={<LoginPage portalRole="DELIVERY_PARTNER" />} />
        <Route path="/delivery/signup" element={<DeliverySignupPage />} />
        <Route path="/verify-otp" element={<OtpVerifyPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/admin" element={<Navigate to="/admin/login" replace />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin/users" element={<AdminUsersPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
