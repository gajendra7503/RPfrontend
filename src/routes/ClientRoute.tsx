import { Navigate } from "react-router-dom";
import { useAuthStore } from "../store/auth.store";

interface Props { children: React.ReactNode }

const ClientRoute = ({ children }: Props) => {
  const { user, token } = useAuthStore();
  if (!token) return <Navigate to="/" />;
  // Only portal clients (CUSTOMER role + linked clientId) may access this route
  const isPortalClient = user?.role === "CUSTOMER" && user?.clientId != null;
  if (!isPortalClient) return <Navigate to="/dashboard" />;
  return children;
};

export default ClientRoute;
