import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import Shell from './components/Shell'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import Money from './pages/Money'
import Events from './pages/Events'
import Inventory from './pages/Inventory'
import Reports from './pages/Reports'
import Flagged from './pages/Flagged'
import Letters from './pages/Letters'
import { AuthProvider, useAuth } from './auth/AuthContext'

/* The whole tree lives here rather than in main.tsx so react-refresh has a
   boundary it can hot-replace. With createRoot and these components in one
   module, editing a route re-executed the entry, mounted a second root and
   left components reading a stale context — which surfaced as
   "useAuth must be used inside AuthProvider" even though the provider was
   right there. Keep main.tsx free of components. */

/** Nothing renders until /me has answered. Flashing the app and then
    bouncing to login is worse than a brief spinner. */
function Gate() {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Loader2 className="animate-spin text-muted" size={22} />
      </div>
    )
  }
  if (!user) return <Login />
  return <Shell />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Gate />}>
            <Route index element={<Dashboard />} />
            <Route path="events" element={<Events />} />
            <Route path="money" element={<Money />} />
            <Route path="inventory" element={<Inventory />} />
            <Route path="reports" element={<Reports />} />
            <Route path="flagged" element={<Flagged />} />
            <Route path="letters" element={<Letters />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
