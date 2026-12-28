import '@fontsource-variable/shantell-sans/wght.css'
import '../kit/kit.css'
import '../app.css'
import './rooms/rooms.css'
import './multiplayer.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { game } from './game.tsx'
import Together from './rooms/Together.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Together game={game} />
  </StrictMode>,
)
