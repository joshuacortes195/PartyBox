import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { installInteractions } from './ui/interactions'

// turns on the press pulse, toggle squash and magnetic buttons for the whole app
installInteractions()

// mounts the app
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
