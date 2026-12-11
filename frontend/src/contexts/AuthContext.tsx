import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

export interface UserPermission {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  canApprove: boolean;
  otherRights?: string | null;
}

export interface MenuItem {
  name: string;
  code: string;
  menuOrder: number;
  icon?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  roleId: string;
  role: string;
  contactNo?: string;
  department?: string;
  designation?: string;
  permissions: Record<string, UserPermission>;
  allowedMenus?: MenuItem[];
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ success?: boolean; mfaRequired?: boolean; mfaChallengeToken?: string; email?: string } | void>;
  verifyMfaLogin: (mfaChallengeToken: string, token: string) => Promise<{ success: boolean }>;
  logout: () => void;
  hasPermission: (moduleCode: string, action?: keyof UserPermission) => boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('eduattend_access_token');
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const res = await api.get('/auth/me');
      if (res.data.success) {
        setUser(res.data.data);
      } else {
        setUser(null);
      }
    } catch (err) {
      localStorage.removeItem('eduattend_access_token');
      localStorage.removeItem('eduattend_refresh_token');
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      if (res.data.mfaRequired) {
        return {
          mfaRequired: true,
          mfaChallengeToken: res.data.data.mfaChallengeToken,
          email: res.data.data.email,
        };
      }
      if (res.data.success) {
        const { user, accessToken, refreshToken } = res.data.data;
        localStorage.setItem('eduattend_access_token', accessToken);
        localStorage.setItem('eduattend_refresh_token', refreshToken);
        setUser(user);
        await refreshUser();
        return { success: true };
      }
    } finally {
      setIsLoading(false);
    }
  };

  const verifyMfaLogin = async (mfaChallengeToken: string, token: string) => {
    setIsLoading(true);
    try {
      const res = await api.post('/auth/mfa/verify-login', { mfaChallengeToken, token });
      if (res.data.success) {
        const { user, accessToken, refreshToken } = res.data.data;
        localStorage.setItem('eduattend_access_token', accessToken);
        localStorage.setItem('eduattend_refresh_token', refreshToken);
        setUser(user);
        await refreshUser();
        return { success: true };
      }
      throw new Error(res.data.message || 'MFA Verification failed');
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem('eduattend_refresh_token');
    try {
      await api.post('/auth/logout', refreshToken ? { refreshToken } : undefined);
    } catch {
      // Ignored
    }
    localStorage.removeItem('eduattend_access_token');
    localStorage.removeItem('eduattend_refresh_token');
    setUser(null);
    window.location.href = '/login';
  };

  const hasPermission = (moduleCode: string, action: keyof UserPermission = 'canView'): boolean => {
    if (!user) return false;
    if (user.role === 'Admin' || user.role === 'Super Admin') return true;
    const mod = user.permissions[moduleCode];
    if (!mod) return false;
    return !!mod[action];
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        verifyMfaLogin,
        logout,
        hasPermission,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
