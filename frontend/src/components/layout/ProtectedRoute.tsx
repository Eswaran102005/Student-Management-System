import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth, UserPermission } from '../../contexts/AuthContext';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  moduleCode?: string;
  requiredAction?: keyof UserPermission;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  moduleCode,
  requiredAction = 'canView',
}) => {
  const { user, isLoading, hasPermission } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-brand-600 animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (moduleCode && !hasPermission(moduleCode, requiredAction)) {
    return (
      <div className="p-8 text-center max-w-md mx-auto">
        <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
          !
        </div>
        <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
        <p className="text-sm text-slate-500 mt-2">
          You do not have permission to access the <strong>{moduleCode}</strong> module.
        </p>
      </div>
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;
