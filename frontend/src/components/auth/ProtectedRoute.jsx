import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import UnauthorizedPage from '../../pages/auth/UnauthorizedPage.jsx';
import { LoadingState } from '../ui/index.js';

export function ProtectedRoute({ children, permission }) {
  const { isAuthenticated, isInitializing, hasPermission } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-cream">
        <LoadingState label={t('common.loading')} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (permission && !hasPermission(permission)) {
    return <UnauthorizedPage />;
  }

  return children;
}

export function PermissionGuard({ permission, fallback = null, children }) {
  const { hasPermission } = useAuth();
  if (!hasPermission(permission)) {
    return fallback;
  }
  return children;
}
