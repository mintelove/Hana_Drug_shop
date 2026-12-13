import { useState, useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { useSellingMode } from "./context/SellingModeContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Layout } from "./components/Layout";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ProductsPage } from "./pages/ProductsPage";
import { SalesPage } from "./pages/SalesPage";
import { PurchasePage } from "./pages/PurchasePage";
import { UsersPage } from "./pages/UsersPage";
import { AdminSettingsPage } from "./pages/AdminSettingsPage";
import { DeveloperConsolePage } from "./pages/DeveloperConsolePage";
import { AboutUs } from "./pages/AboutUs";
import { NotificationDetailPage } from "./pages/NotificationDetailPage";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { Preloader } from "./components/Preloader";

function App() {
  const { user } = useAuth();
  const { salesmanCanViewProfit } = useSellingMode();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  if (isLoading) {
    return <Preloader />;
  }

  return (
    <>
      <LanguageSwitcher />
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />

        <Route
          path="/"
          element={
            <ProtectedRoute roles={["admin", "salesman", "purchaser"]}>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={user?.role === "purchaser" ? <Navigate to="/products" replace /> : <DashboardPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="sales" element={user?.role === "purchaser" ? <Navigate to="/products" replace /> : <SalesPage />} />
          <Route
            path="purchases"
            element={
              <ProtectedRoute roles={salesmanCanViewProfit ? ["admin", "salesman"] : ["admin"]}>
                <PurchasePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="users"
            element={
              <ProtectedRoute roles={["admin"]}>
                <UsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="settings"
            element={
              <ProtectedRoute roles={["admin"]}>
                <AdminSettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="developer"
            element={
              <ProtectedRoute roles={["developer_super_admin"]}>
                <DeveloperConsolePage />
              </ProtectedRoute>
            }
          />
          <Route path="about" element={<AboutUs />} />
          <Route path="notifications/:id" element={<NotificationDetailPage />} />
        </Route>

        <Route path="*" element={<Navigate to={user ? "/" : "/login"} replace />} />
      </Routes>
    </>
  );
}

export default App;
