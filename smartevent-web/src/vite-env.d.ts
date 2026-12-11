/// <reference types="vite/client" />

/* The demo passwords the seed script writes to .env.local. Only ever read
   by QuickLogin, which renders in development alone. Undefined on any
   machine that has not been seeded, which is the normal case. */
interface ImportMetaEnv {
  readonly VITE_DEMO_OFFICER?: string
  readonly VITE_DEMO_ADVISER?: string
  readonly VITE_DEMO_ADMIN?: string
  readonly VITE_DEMO_SDS_STAFF?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
