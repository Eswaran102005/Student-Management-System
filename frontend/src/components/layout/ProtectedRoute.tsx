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
      <div className="min-h-screen flex items-center justify-center bg-[#FFF8F6] dark:bg-[#140D11]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-[#800021] dark:text-[#f0abb9] animate-spin" />
          <p className="text-sm text-[#53434B] dark:text-[#a89aa1] font-medium">Loading session...</p>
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
        <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 flex items-center justify-center mx-auto mb-4 font-bold">
          !
        </div>
        <h2 className="text-lg font-bold text-[#292126] dark:text-[#fcf6f8]">Access Restricted</h2>
        <p className="text-sm text-[#53434B] dark:text-[#a89aa1] mt-2">
          You do not have permission to access the <strong>{moduleCode}</strong> module.
        </p>
      </div>
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;
