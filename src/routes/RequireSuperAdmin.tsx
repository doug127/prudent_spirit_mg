import { Navigate, Outlet } from 'react-router-dom';
import { useAuthController } from '../controllers/AuthContext';

export function RequireSuperAdmin() {
  const { loading, isSuperAdmin } = useAuthController();

  if (loading) return null;
  if (!isSuperAdmin) {
    return <Navigate to="/profile" replace />;
  }

  return <Outlet />;
}
