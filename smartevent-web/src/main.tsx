import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import './index.css'
import Shell from './components/Shell'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import { AuthProvider, useAuth } from './auth/AuthContext'

function Soon({ name }: { name: string }) {
  return (
    <div className="rounded-[10px] border border-dashed border-line bg-surface px-6 py-16 text-center">
      <h2 className="text-sm font-semibold">{name}</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
        Not built yet. The dashboard sets the pattern this screen will follow.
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Gate />}>
            <Route index element={<Dashboard />} />
            <Route path="events" element={<Soon name="Events" />} />
            <Route path="money" element={<Soon name="Money" />} />
            <Route path="inventory" element={<Soon name="Inventory" />} />
            <Route path="reports" element={<Soon name="Reports" />} />
            <Route path="flagged" element={<Soon name="Flagged expenses" />} />
            <Route path="letters" element={<Soon name="Proposal letters" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>,
)
