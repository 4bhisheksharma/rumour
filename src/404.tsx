import '@fontsource-variable/shantell-sans/wght.css'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { NotFound } from './kit/NotFound.tsx'
import { Zero } from './Lost.tsx'
import './lost.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NotFound
      siteName="Rumour"
      headline="Somebody made this page up"
      note="We asked around, and nobody has ever seen it."
      act="Tell them the rumour"
      zero={<Zero />}
    />
  </StrictMode>,
)
