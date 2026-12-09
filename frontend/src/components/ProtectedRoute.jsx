import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { PageLoader } from "./PageLoader";
import { ROLE_ADMIN, ROLE_DEV_SUPER_ADMIN } from "../utils/roles";

export const ProtectedRoute = ({ roles, children }) => {
  const { user, loading } = useAuth();

  if (loading) return <PageLoader loading={true} message="Please wait while session is being verified." />;
  if (!user) return <Navigate to="/login" replace />;

  const isPrivilegedDeveloper = user.role === ROLE_DEV_SUPER_ADMIN && roles?.includes(ROLE_ADMIN);
  if (roles && !roles.includes(user.role) && !isPrivilegedDeveloper) {
    return <Navigate to="/" replace />;
  }

  return children;
};
