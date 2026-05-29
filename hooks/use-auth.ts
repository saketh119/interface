/**
 * Authentication Hook for Keycloak OIDC
 * 
 * Per HLD: OIDC SSO for Next.js frontend with PKCE flow.
 * Integrates with Keycloak for authentication and RBAC.
 */

import { useState, useEffect, useCallback, createContext, useContext, ReactNode } from 'react';
import CryptoJS from 'crypto-js';

// Types
export interface User {
  id: string;
  username: string;
  email: string;
  firstName?: string;
  lastName?: string;
  roles: string[];
  groups: string[];
}

export interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: User | null;
  error: Error | null;
}

export interface AuthContextType extends AuthState {
  login: () => void;
  logout: () => void;
  refreshToken: () => Promise<void>;
  hasRole: (role: string) => boolean;
  hasAnyRole: (roles: string[]) => boolean;
  isAdmin: boolean;
  isOperator: boolean;
  isViewer: boolean;
}

// Keycloak configuration
const KEYCLOAK_URL = process.env.NEXT_PUBLIC_KEYCLOAK_URL || 'http://localhost:8080';
const KEYCLOAK_REALM = process.env.NEXT_PUBLIC_KEYCLOAK_REALM || 'aegisops';
const KEYCLOAK_CLIENT_ID = process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID || 'aegisops-frontend';
const REDIRECT_URI = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

// PKCE helpers
function generateCodeVerifier(): string {
  const randomBytes = CryptoJS.lib.WordArray.random(32);
  return randomBytes.toString(CryptoJS.enc.Base64)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const hash = CryptoJS.SHA256(verifier);
  return hash.toString(CryptoJS.enc.Base64)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function parseJwt(token: string): Record<string, unknown> {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return {};
  }
}

// Auth Context
const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    isAuthenticated: false,
    isLoading: true,
    user: null,
    error: null,
  });

  // Check for existing tokens on mount
  useEffect(() => {
    const checkAuth = async () => {
      const accessToken = localStorage.getItem('access_token');
      const tokenExpires = localStorage.getItem('token_expires');

      if (accessToken && tokenExpires) {
        const expiresAt = parseInt(tokenExpires, 10);
        
        if (Date.now() < expiresAt) {
          // Token still valid
          const payload = parseJwt(accessToken);
          const user = extractUserFromToken(payload);
          setState({
            isAuthenticated: true,
            isLoading: false,
            user,
            error: null,
          });
          return;
        } else {
          // Try to refresh
          try {
            await refreshTokenInternal();
            return;
          } catch {
            clearTokens();
          }
        }
      }

      // Check for auth code in URL (callback from Keycloak)
      const urlParams = new URLSearchParams(window.location.search);
      const code = urlParams.get('code');
      
      if (code) {
        try {
          await exchangeCodeForTokens(code);
          // Clean up URL
          window.history.replaceState({}, document.title, window.location.pathname);
          return;
        } catch (error) {
          setState({
            isAuthenticated: false,
            isLoading: false,
            user: null,
            error: error as Error,
          });
          return;
        }
      }

      setState({
        isAuthenticated: false,
        isLoading: false,
        user: null,
        error: null,
      });
    };

    checkAuth();
  }, []);

  const extractUserFromToken = (payload: Record<string, unknown>): User => {
    const realmAccess = payload.realm_access as { roles?: string[] } | undefined;
    const roles = realmAccess?.roles || [];
    const groups = (payload.groups as string[]) || [];

    return {
      id: payload.sub as string,
      username: payload.preferred_username as string,
      email: payload.email as string,
      firstName: payload.given_name as string,
      lastName: payload.family_name as string,
      roles,
      groups,
    };
  };

  const clearTokens = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('id_token');
    localStorage.removeItem('token_expires');
    localStorage.removeItem('code_verifier');
  };

  const exchangeCodeForTokens = async (code: string) => {
    const codeVerifier = localStorage.getItem('code_verifier');
    if (!codeVerifier) {
      throw new Error('Code verifier not found');
    }

    const tokenUrl = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;
    
    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: KEYCLOAK_CLIENT_ID,
        code,
        redirect_uri: REDIRECT_URI,
        code_verifier: codeVerifier,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to exchange code for tokens');
    }

    const tokens = await response.json();
    
    localStorage.setItem('access_token', tokens.access_token);
    localStorage.setItem('refresh_token', tokens.refresh_token);
    // Store id_token for proper logout (required by Keycloak)
    if (tokens.id_token) {
      localStorage.setItem('id_token', tokens.id_token);
    }
    localStorage.setItem('token_expires', String(Date.now() + tokens.expires_in * 1000));
    localStorage.removeItem('code_verifier');

    const payload = parseJwt(tokens.access_token);
    const user = extractUserFromToken(payload);

    setState({
      isAuthenticated: true,
      isLoading: false,
      user,
      error: null,
    });
  };

  const refreshTokenInternal = async () => {
    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) {
      throw new Error('No refresh token');
    }

    const tokenUrl = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;
    
    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: KEYCLOAK_CLIENT_ID,
        refresh_token: refreshToken,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to refresh token');
    }

    const tokens = await response.json();
    
    localStorage.setItem('access_token', tokens.access_token);
    localStorage.setItem('refresh_token', tokens.refresh_token);
    // Store id_token for proper logout (required by Keycloak)
    if (tokens.id_token) {
      localStorage.setItem('id_token', tokens.id_token);
    }
    localStorage.setItem('token_expires', String(Date.now() + tokens.expires_in * 1000));

    const payload = parseJwt(tokens.access_token);
    const user = extractUserFromToken(payload);

    setState({
      isAuthenticated: true,
      isLoading: false,
      user,
      error: null,
    });
  };

  const login = useCallback(async () => {
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = await generateCodeChallenge(codeVerifier);
    
    localStorage.setItem('code_verifier', codeVerifier);

    const authUrl = new URL(`${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/auth`);
    authUrl.searchParams.set('client_id', KEYCLOAK_CLIENT_ID);
    authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid profile email');
    authUrl.searchParams.set('code_challenge', codeChallenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');

    window.location.href = authUrl.toString();
  }, []);

  const logout = useCallback(async () => {
    const idToken = localStorage.getItem('id_token');
    clearTokens();

    setState({
      isAuthenticated: false,
      isLoading: false,
      user: null,
      error: null,
    });

    // Redirect to Keycloak logout
    const logoutUrl = new URL(`${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/logout`);
    logoutUrl.searchParams.set('client_id', KEYCLOAK_CLIENT_ID);
    logoutUrl.searchParams.set('post_logout_redirect_uri', REDIRECT_URI);
    if (idToken) {
      logoutUrl.searchParams.set('id_token_hint', idToken);
    }

    window.location.href = logoutUrl.toString();
  }, []);

  const refreshToken = useCallback(async () => {
    try {
      await refreshTokenInternal();
    } catch (error) {
      clearTokens();
      setState({
        isAuthenticated: false,
        isLoading: false,
        user: null,
        error: error as Error,
      });
    }
  }, []);

  const hasRole = useCallback((role: string): boolean => {
    return state.user?.roles.includes(role) || false;
  }, [state.user]);

  const hasAnyRole = useCallback((roles: string[]): boolean => {
    return roles.some((role) => state.user?.roles.includes(role));
  }, [state.user]);

  const value: AuthContextType = {
    ...state,
    login,
    logout,
    refreshToken,
    hasRole,
    hasAnyRole,
    isAdmin: hasRole('admin'),
    isOperator: hasRole('operator') || hasRole('admin'),
    isViewer: hasRole('viewer') || hasRole('operator') || hasRole('admin'),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

/**
 * HOC for protecting routes based on roles
 */
export function withAuth<P extends object>(
  Component: React.ComponentType<P>,
  requiredRoles?: string[]
) {
  return function AuthenticatedComponent(props: P) {
    const { isAuthenticated, isLoading, hasAnyRole, login } = useAuth();

    useEffect(() => {
      if (!isLoading && !isAuthenticated) {
        login();
      }
    }, [isLoading, isAuthenticated, login]);

    if (isLoading) {
      return <div>Loading...</div>;
    }

    if (!isAuthenticated) {
      return null;
    }

    if (requiredRoles && !hasAnyRole(requiredRoles)) {
      return <div>Access Denied</div>;
    }

    return <Component {...props} />;
  };
}

export default useAuth;
