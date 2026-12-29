import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import App from './App.jsx'

// Older password-based admin logins wrote an invalid player session.
if (localStorage.getItem('biroAuthUser') === 'undefined') {
  localStorage.removeItem('biroAuthUser')
  localStorage.removeItem('biroAuthToken')
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {})
  })
}
