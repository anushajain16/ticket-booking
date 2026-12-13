import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as authApi from '../api/auth.js'
import { clearStoredToken, getStoredToken, setUnauthorizedHandler, storeToken } from '../api/client.js'

const AuthContext = createContext(null)

/**
 * Holds the signed-in user for the whole app. Context fits here because auth is
 * read by many distant components (navbar, route guards, pages) and changes rarely.
 * The role always comes from GET /auth/me, never from the token on the client.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(() => !getStoredToken())

  const logout = useCallback(() => {
    clearStoredToken()
    setUser(null)
  }, [])

  // Restore the session on first load.
  useEffect(() => {
    if (!getStoredToken()) return
    let active = true
    authApi
      .fetchMe()
      .then((me) => active && setUser(me))
      .catch(() => {}) // a 401 is handled by the interceptor; other errors leave the user signed out
      .finally(() => active && setReady(true))
    return () => {
      active = false
    }
  }, [])

  // Any 401 on an authenticated request ends the session. Route guards then redirect to /login.
  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(() => {})
  }, [logout])

  const login = useCallback(async (email, password) => {
    const { access_token } = await authApi.login({ email, password })
    storeToken(access_token)
    const me = await authApi.fetchMe()
    setUser(me)
    return me
  }, [])

  const register = useCallback(
    async ({ name, email, password }) => {
      await authApi.register({ name, email, password })
      return login(email, password)
    },
    [login],
  )

  const value = useMemo(
    () => ({ user, ready, isAdmin: user?.role === 'admin', login, register, logout }),
    [user, ready, login, register, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}