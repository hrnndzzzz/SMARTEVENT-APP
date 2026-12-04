import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import Shell from './components/Shell'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import Money from './pages/Money'
import { AuthProvider, useAuth } from './auth/AuthContext'

/* The whole tree lives here rather than in main.tsx so react-refresh has a
   boundary it can hot-replace. With createRoot and these components in one
   module, editing a route re-executed the entry, mounted a second root and
   left components reading a stale context — which surfaced as
   "useAuth must be used inside AuthProvider" even though the provider was
   right there. Keep main.tsx free of components. */

function Soon({ name }: { name: string }) {
  return (
    <div className="rounded-[10px] border border-dashed border-line bg-surface px-6 py-16 text-center">
      <h2 className="text-sm font-semibold">{name}</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
        Not built yet. Money and the dashboard set the pattern this screen will follow.
      </p>
    </div>
  )
}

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
            <Route path="events" element={<Soon name="Events" />} />
            <Route path="money" element={<Money />} />
            <Route path="inventory" element={<Soon name="Inventory" />} />
            <Route path="reports" element={<Soon name="Reports" />} />
            <Route path="flagged" element={<Soon name="Flagged expenses" />} />
            <Route path="letters" element={<Soon name="Proposal letters" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
