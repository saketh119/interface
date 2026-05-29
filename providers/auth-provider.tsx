"use client"

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { useAppStore } from '@/lib/store'
import CryptoJS from 'crypto-js'

/**
 * AuthProvider — Target: user-interface
 * Supports:
 * 1. Keycloak OIDC (SSO)
 * 2. User Service (Local Auth - PostgreSQL)
 * 3. Dev Mode (Bypass for local development)
 */

// Types
interface User {
  id: string
  username: string
  email: string
  firstName?: string
  lastName?: string
  roles: string[]
  groups: string[]
}

interface AuthContextType {
  isAuthenticated: boolean
  isLoading: boolean
  user: User | null
  error: Error | null
  login: () => void
  logout: () => void
  hasRole: (role: string) => boolean
  hasAnyRole: (roles: string[]) => boolean
  isAdmin: boolean
  isOperator: boolean
  isViewer: boolean
}

// Keycloak configuration
const KEYCLOAK_URL = process.env.NEXT_PUBLIC_KEYCLOAK_URL || 'http://localhost:8080'
const KEYCLOAK_REALM = process.env.NEXT_PUBLIC_KEYCLOAK_REALM || 'aegisops'
const KEYCLOAK_CLIENT_ID = process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID || 'aegisops-frontend'

// PKCE helpers
function generateCodeVerifier(): string {
  const randomBytes = CryptoJS.lib.WordArray.random(32)
  return randomBytes.toString(CryptoJS.enc.Base64)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const hash = CryptoJS.SHA256(verifier)
  return hash.toString(CryptoJS.enc.Base64)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function parseJwt(token: string): Record<string, unknown> {
  try {
    const base64Url = token.split('.')[1]
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    )
    return JSON.parse(jsonPayload)
  } catch {
    return {}
  }
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  
  const storeLogin = useAppStore((state) => state.login)
  const storeLogout = useAppStore((state) => state.logout)
  const isAuthenticated = useAppStore((state) => state.isAuthenticated)

  const extractUserFromToken = (payload: Record<string, unknown>): User => {
    const realmAccess = payload.realm_access as { roles?: string[] } | undefined
    const roles = realmAccess?.roles || []
    const groups = (payload.groups as string[]) || []

    return {
      id: payload.sub as string,
      username: payload.preferred_username as string,
      email: payload.email as string,
      firstName: payload.given_name as string,
      lastName: payload.family_name as string,
      roles,
      groups,
    }
  }

  const clearTokens = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      localStorage.removeItem('id_token')
      localStorage.removeItem('token_expires')
      localStorage.removeItem('code_verifier')
      localStorage.removeItem('user')
      localStorage.removeItem('auth_type')
      localStorage.removeItem('remember_me')
      sessionStorage.removeItem('access_token')
      sessionStorage.removeItem('user')
      sessionStorage.removeItem('auth_type')
    }
  }

  const getStoredToken = () => {
    if (typeof window === 'undefined') return null
    return localStorage.getItem('access_token') || sessionStorage.getItem('access_token')
  }

  const getStoredUser = () => {
    if (typeof window === 'undefined') return null
    const userStr = localStorage.getItem('user') || sessionStorage.getItem('user')
    return userStr ? JSON.parse(userStr) : null
  }

  const getAuthType = () => {
    if (typeof window === 'undefined') return null
    return localStorage.getItem('auth_type') || sessionStorage.getItem('auth_type')
  }

  const syncUser = (user: User) => {
    setCurrentUser(user)
    // Filter to only custom app roles (Keycloak JWTs always contain system roles like
    // 'offline_access' and 'uma_authorization' which must not affect the role mapping)
    const CUSTOM_ROLES = ['admin', 'operator', 'viewer']
    const appRoles = user.roles.filter(r => CUSTOM_ROLES.includes(r))
    const role = appRoles.includes('admin') ? 'admin'
      : appRoles.includes('operator') ? 'operator'
      : appRoles.includes('viewer') ? 'viewer'
      : 'operator' // Default: any authenticated user can send messages
    storeLogin({
      id: user.id,
      name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username,
      email: user.email,
      role,
    })
  }

  const exchangeCodeForTokens = async (code: string) => {
    const codeVerifier = localStorage.getItem('code_verifier')
    if (!codeVerifier) {
      throw new Error('Code verifier not found')
    }

    const redirectUri = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'
    const tokenUrl = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`
    
    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: KEYCLOAK_CLIENT_ID,
        code,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
      }),
    })

    if (!response.ok) {
      throw new Error('Failed to exchange code for tokens')
    }

    const tokens = await response.json()
    
    localStorage.setItem('access_token', tokens.access_token)
    localStorage.setItem('refresh_token', tokens.refresh_token)
    if (tokens.id_token) {
      localStorage.setItem('id_token', tokens.id_token)
    }
    localStorage.setItem('token_expires', String(Date.now() + tokens.expires_in * 1000))
    localStorage.removeItem('code_verifier')

    const payload = parseJwt(tokens.access_token)
    const user = extractUserFromToken(payload)
    syncUser(user)
  }

  const refreshTokenInternal = async () => {
    const refreshToken = localStorage.getItem('refresh_token')
    if (!refreshToken) {
      throw new Error('No refresh token')
    }

    const tokenUrl = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`
    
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
    })

    if (!response.ok) {
      throw new Error('Failed to refresh token')
    }

    const tokens = await response.json()
    
    localStorage.setItem('access_token', tokens.access_token)
    localStorage.setItem('refresh_token', tokens.refresh_token)
    if (tokens.id_token) {
      localStorage.setItem('id_token', tokens.id_token)
    }
    localStorage.setItem('token_expires', String(Date.now() + tokens.expires_in * 1000))

    const payload = parseJwt(tokens.access_token)
    const user = extractUserFromToken(payload)
    syncUser(user)
  }

  // Check auth on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        // ── DEV MODE bypass ────────────────────────────────────────────────────
        if (process.env.NEXT_PUBLIC_DEV_MODE === 'true') {
          const devLoggedOut = sessionStorage.getItem('dev_logged_out')
          if (!devLoggedOut) {
            syncUser({
              id: 'dev-user',
              username: 'developer',
              email: 'dev@localhost',
              roles: ['admin', 'operator'],
              groups: []
            })
          }
          setIsLoading(false)
          return
        }

        const accessToken = getStoredToken()
        const tokenExpires = localStorage.getItem('token_expires')
        const authType = getAuthType()

        // Check for local auth (PostgreSQL)
        if (authType === 'local' && accessToken) {
          const storedUser = getStoredUser()
          if (storedUser) {
            syncUser({
              id: storedUser.id,
              username: storedUser.username,
              email: storedUser.email,
              firstName: storedUser.first_name,
              lastName: storedUser.last_name,
              roles: storedUser.roles || [],
              groups: storedUser.groups || []
            })
            setIsLoading(false)
            return
          }
        }

        // Check for Keycloak auth
        if (accessToken && tokenExpires) {
          const expiresAt = parseInt(tokenExpires, 10)
          
          if (Date.now() < expiresAt) {
            const payload = parseJwt(accessToken)
            const user = extractUserFromToken(payload)
            syncUser(user)
            setIsLoading(false)
            return
          } else {
            try {
              await refreshTokenInternal()
              setIsLoading(false)
              return
            } catch {
              clearTokens()
            }
          }
        }

        // Check for auth code in URL (callback from Keycloak)
        if (typeof window !== 'undefined') {
          const urlParams = new URLSearchParams(window.location.search)
          const code = urlParams.get('code')
          if (code) {
            try {
              await exchangeCodeForTokens(code)
              window.history.replaceState({}, document.title, window.location.pathname)
              setIsLoading(false)
              return
            } catch (err) {
              setError(err as Error)
            }
          }
        }

        setIsLoading(false)
      } catch (err) {
        setError(err as Error)
        setIsLoading(false)
      }
    }

    checkAuth()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const login = async () => {
    if (process.env.NEXT_PUBLIC_DEV_MODE === 'true') {
      sessionStorage.removeItem('dev_logged_out')
      syncUser({
        id: 'dev-user',
        username: 'developer',
        email: 'dev@localhost',
        roles: ['admin', 'operator'],
        groups: []
      })
      return
    }

    if (typeof window === 'undefined') return
    const codeVerifier = generateCodeVerifier()
    const codeChallenge = await generateCodeChallenge(codeVerifier)
    localStorage.setItem('code_verifier', codeVerifier)

    const redirectUri = window.location.origin
    const authUrl = new URL(`${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/auth`)
    authUrl.searchParams.set('client_id', KEYCLOAK_CLIENT_ID)
    authUrl.searchParams.set('redirect_uri', redirectUri)
    authUrl.searchParams.set('response_type', 'code')
    authUrl.searchParams.set('scope', 'openid profile email')
    authUrl.searchParams.set('code_challenge', codeChallenge)
    authUrl.searchParams.set('code_challenge_method', 'S256')

    window.location.href = authUrl.toString()
  }

  const logout = () => {
    if (process.env.NEXT_PUBLIC_DEV_MODE === 'true') {
      sessionStorage.setItem('dev_logged_out', 'true')
      setCurrentUser(null)
      storeLogout()
      if (typeof window !== 'undefined') window.location.href = "/"
      return
    }

    const authType = getAuthType()
    const idToken = typeof window !== 'undefined' ? localStorage.getItem('id_token') : null
    
    clearTokens()
    setCurrentUser(null)
    storeLogout()

    if (authType === 'keycloak' && typeof window !== 'undefined') {
      const redirectUri = window.location.origin
      const logoutUrl = new URL(`${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/logout`)
      logoutUrl.searchParams.set('client_id', KEYCLOAK_CLIENT_ID)
      logoutUrl.searchParams.set('post_logout_redirect_uri', redirectUri)
      if (idToken) {
        logoutUrl.searchParams.set('id_token_hint', idToken)
      }
      window.location.href = logoutUrl.toString()
    } else if (typeof window !== 'undefined') {
      window.location.href = '/login'
    }
  }

  const hasRole = (role: string): boolean => {
    return currentUser?.roles.includes(role) || false
  }

  const hasAnyRole = (roles: string[]): boolean => {
    return roles.some((role) => currentUser?.roles.includes(role))
  }

  const value: AuthContextType = {
    isAuthenticated,
    isLoading,
    user: currentUser,
    error,
    login,
    logout,
    hasRole,
    hasAnyRole,
    isAdmin: hasRole('admin'),
    isOperator: hasRole('operator') || hasRole('admin'),
    isViewer: hasRole('viewer') || hasRole('operator') || hasRole('admin'),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
