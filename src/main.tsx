import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/anek-kannada/standard.css'
import './styles.css'
import { App, fetchPlaces } from './App'

// The page arrives with the list already in it (see prerender.tsx). It stays up until the live one can replace it whole.
const initial = await fetchPlaces().catch(() => undefined)
const root = document.getElementById('root')!
root.dataset.live = ''
createRoot(root).render(<StrictMode><App initial={initial} /></StrictMode>)
