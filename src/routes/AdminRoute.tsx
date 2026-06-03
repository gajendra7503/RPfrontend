import { Navigate } from "react-router-dom";
import { useAuthStore } from "../store/auth.store";

interface Props {
  children: React.ReactNode;
}

const AdminRoute = ({ children }: Props) => {

  const { user } = useAuthStore();

  if (!user) return <Navigate to="/" />;
  if (user.role !== "ADMIN") return <Navigate to="/dashboard" />;

  return children;
};

export default AdminRoute;
