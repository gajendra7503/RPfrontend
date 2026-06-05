import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import RetirementPage from "./pages/RetirementPage";
import RetirementHistoryPage from "./pages/RetirementHistoryPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import UserManagementPage from "./pages/UserManagementPage";
import ProfilePage from "./pages/ProfilePage";
import AdminClientsPage from "./pages/AdminClientsPage";
import ClientsPage from "./pages/ClientsPage";
import ClientDetailPage from "./pages/ClientDetailPage";
import LeadsPage from "./pages/LeadsPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ClientPortalPage from "./pages/ClientPortalPage";

import ProtectedRoute from "./routes/ProtectedRoute";
import AdminRoute from "./routes/AdminRoute";
import ClientRoute from "./routes/ClientRoute";


function App() {
  return (
    <BrowserRouter>

      <Toaster />

      <Routes>

        {/* Public */}
        <Route path="/" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />

        {/* Protected */}
        <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        <Route path="/retirement" element={<ProtectedRoute><RetirementPage /></ProtectedRoute>} />
        <Route path="/retirement-history" element={<ProtectedRoute><RetirementHistoryPage /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="/clients" element={<ProtectedRoute><ClientsPage /></ProtectedRoute>} />
        <Route path="/clients/:id" element={<ProtectedRoute><ClientDetailPage /></ProtectedRoute>} />
        <Route path="/leads" element={<ProtectedRoute><LeadsPage /></ProtectedRoute>} />

        {/* Client Portal */}
        <Route path="/client-portal" element={<ClientRoute><ClientPortalPage /></ClientRoute>} />

        {/* Admin */}
        <Route path="/admin" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
        <Route path="/admin/users"   element={<AdminRoute><UserManagementPage /></AdminRoute>} />
        <Route path="/admin/clients" element={<AdminRoute><AdminClientsPage /></AdminRoute>} />

      </Routes>

    </BrowserRouter>
  );
}

export default App;
