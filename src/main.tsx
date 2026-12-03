import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App'
import { applyAppearance, useSettings } from './store/settings'
import { flushLibrary, useLibrary } from './store/library'
import { seedIfFirstRun } from './seed'

applyAppearance(useSettings.getState().settings)

useLibrary
  .getState()
  .hydrate()
  .then(seedIfFirstRun)
  .catch((e) => {
    console.error('Failed to open the local database', e)
    useLibrary.setState({ ready: true })
  })

// Persist pending edits when the tab is backgrounded or closed.
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && void flushLibrary())
window.addEventListener('pagehide', () => void flushLibrary())

registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
