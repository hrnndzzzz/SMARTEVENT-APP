import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { prefetchForCurrentRoute } from './api/boot'

// Before the first render, so the opening screen's requests travel
// alongside /auth/me rather than queueing behind it.
prefetchForCurrentRoute()

// Entry point only — no components here. See the note in App.tsx.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
