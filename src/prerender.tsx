import { renderToStaticMarkup } from 'react-dom/server'
import raw from '../public/places.json?raw'
import { App, type Data } from './App'

/** The opening list as plain HTML. scripts/prerender.mjs writes it into index.html after the build. */
export const data = JSON.parse(raw) as Data
export const html = renderToStaticMarkup(<App initial={data} />)
