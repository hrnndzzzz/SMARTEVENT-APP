import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import './index.css'
import Shell from './components/Shell'
import Dashboard from './pages/Dashboard'

/** Sections not built yet. Keeps the nav honest instead of dead links. */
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="events" element={<Soon name="Events" />} />
          <Route path="money" element={<Soon name="Money" />} />
          <Route path="inventory" element={<Soon name="Inventory" />} />
          <Route path="reports" element={<Soon name="Reports" />} />
          <Route path="flagged" element={<Soon name="Flagged expenses" />} />
          <Route path="letters" element={<Soon name="Proposal letters" />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
