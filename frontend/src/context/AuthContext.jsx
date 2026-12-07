import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { clearAccessToken, registerUnauthorizedHandler } from '../services/api.js';
import {
  getMeRequest,
  loginRequest,
  logoutRequest,
  refreshSessionRequest,
} from '../services/authService.js';

const AuthContext = createContext(null);

// Module-level guard so React StrictMode double-mount does not double-rotate the refresh cookie
let initialRestorePromise = null;

function restoreSessionOnce() {
  if (!initialRestorePromise) {
    initialRestorePromise = refreshSessionRequest().catch(() => null);
  }
  return initialRestorePromise;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const clearSession = useCallback(() => {
    clearAccessToken();
    setUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(clearSession);
    return () => registerUnauthorizedHandler(null);
  }, [clearSession]);

  // Restore existing HTTP-only cookie session on app startup
  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const result = await restoreSessionOnce();
        if (active) {
          if (result?.user) {
            setUser(result.user);
          } else {
            clearAccessToken();
            setUser(null);
          }
        }
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async ({ username, password }) => {
    const { user: authenticatedUser } = await loginRequest({ username, password });
    setUser(authenticatedUser);
    return authenticatedUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      clearAccessToken();
      setUser(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const freshUser = await getMeRequest();
    setUser(freshUser);
    return freshUser;
  }, []);

  const hasPermission = useCallback(
    (permissionKey) => {
      if (!permissionKey) return true;
      return Boolean(user?.permissions?.includes(permissionKey));
    },
    [user]
  );

  const hasAnyPermission = useCallback(
    (permissionKeys = []) => {
      if (!permissionKeys.length) return true;
      return permissionKeys.some((key) => user?.permissions?.includes(key));
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      login,
      logout,
      refreshUser,
      hasPermission,
      hasAnyPermission,
    }),
    [user, isInitializing, login, logout, refreshUser, hasPermission, hasAnyPermission]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
