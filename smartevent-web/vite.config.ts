import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const api = {
  '/api': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    rewrite: (p: string) => p.replace(/^\/api/, ''),
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // `vite preview` serves the production build, which is the only way to
  // see the app without StrictMode's double-invoked effects. It needs the
  // same proxy as the dev server or every request 404s.
  preview: { port: 4173, proxy: api },
  server: {
    port: 5173,
    // The FastAPI backend runs locally on 8000. Proxying keeps the browser
    // on one origin, so no CORS entry is needed for development — the
    // deployed build talks to https://api.smartevent.date directly.
    proxy: api,
  },
})
