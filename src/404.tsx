import '@fontsource-variable/shantell-sans/wght.css'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { NotFound } from './kit/NotFound.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NotFound
      siteName="Rumour"
      headline="Nobody told us about this page"
      note="That route must have started as a rumour."
    />
  </StrictMode>,
)
