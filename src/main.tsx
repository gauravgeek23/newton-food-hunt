import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import '@fontsource-variable/anek-kannada/standard.css'
import './styles.css'
import { App, fetchPlaces, opensAsBuilt } from './App'

// The page arrives with the list already in it (see prerender.tsx). An ordinary visit takes that page over as it is.
// A link to one place or search, or a saved night view, replaces it whole.
const initial = await fetchPlaces().catch(() => undefined)
const root = document.getElementById('root')!
root.dataset.live = ''
if (initial && root.firstElementChild && opensAsBuilt()) hydrateRoot(root, <StrictMode><App initial={initial} built /></StrictMode>)
else createRoot(root).render(<StrictMode><App initial={initial} /></StrictMode>)
