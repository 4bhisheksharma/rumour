import '@fontsource-variable/shantell-sans/wght.css'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Support } from './kit/Support.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Support siteName="Rumour" line="If you hear that I like momo, that one isn’t a rumour." />
  </StrictMode>,
)
