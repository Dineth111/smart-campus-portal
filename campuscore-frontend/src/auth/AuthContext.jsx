import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { http } from '../api/http'
import { clearAuth, getStoredAuth, storeAuth } from './authStorage'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const initial = getStoredAuth()
  const [token, setToken] = useState(initial.token)
  const [user, setUser] = useState(initial.user)

  const isAuthenticated = Boolean(token)

  const login = useCallback(async (email, password) => {
    const res = await http.post('/api/auth/login', { email, password })
    const data = res.data

    const nextToken = data.token
    const nextUser = {
      userId: data.userId,
      email: data.email,
      name: data.name,
      roles: data.roles ?? [],
    }

    storeAuth({ token: nextToken, user: nextUser })
    setToken(nextToken)
    setUser(nextUser)

    return nextUser
  }, [])

  const logout = useCallback(() => {
    clearAuth()
    setToken(null)
    setUser(null)
  }, [])

  const setAuth = useCallback(({ token: nextToken, user: nextUser }) => {
    if (!nextToken) {
      throw new Error('setAuth requires a token')
    }
    storeAuth({ token: nextToken, user: nextUser })
    setToken(nextToken)
    setUser(nextUser)
  }, [])

  const value = useMemo(
    () => ({ token, user, isAuthenticated, login, logout, setAuth }),
    [token, user, isAuthenticated, login, logout, setAuth],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
