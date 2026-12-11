import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, tokens, login as apiLogin, logout as apiLogout } from '../api/client'

export type Role = 'officer' | 'adviser' | 'sds_staff' | 'admin' | 'super_admin'

/** Mirrors UserOut in app/schemas.py. */
export interface User {
  id: string
  full_name: string
  email: string
  role: Role
  position: string | null
  department_id: string | null
  organization_id: string | null
  organization_name: string | null
  department_name: string | null
  is_active: boolean
  is_suspended: boolean
  must_change_password: boolean
  created_at: string
}

interface AuthValue {
  user: User | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // On a reload the access token may still be good, or the refresh token
  // may renew it. Either way /me is the authority on who is signed in —
  // never trust a cached user object.
  useEffect(() => {
    if (!tokens.access && !tokens.refresh) { setLoading(false); return }
    api.get<User>('/auth/me')
      .then(setUser)
      .catch(() => tokens.clear())
      .finally(() => setLoading(false))
  }, [])

  const signIn = async (email: string, password: string) => {
    await apiLogin(email, password)
    setUser(await api.get<User>('/auth/me'))
  }

  const signOut = async () => {
    await apiLogout()
    setUser(null)
  }

  return <Ctx.Provider value={{ user, loading, signIn, signOut }}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth must be used inside AuthProvider')
  return v
}
