# Newton Food Hunt

A map of places to eat, drink and take the team within 6 km of the Newton School office at Adwitiya Knowledge Park, Bannerghatta Road.

## Run it

```bash
npm install
npm run dev      # http://localhost:5180
npm test
npm run build    # static site in dist/
```

The build is a static site with relative paths, so any static host works, at a domain root or in a sub-folder. There is no server. Shortlists stay in each person's browser and are shared by link.

## Where the data comes from

| What | Source | File |
| --- | --- | --- |
| Places, hours, phones, Kannada names | OpenStreetMap (ODbL), 25 December 2026 | `data/osm-places.json` |
| Cost for two, dish notes | Listing sites, collected from search results in December 2026 | `data/research-*.json` |
| Team-friendly list, dropped prices | Our own rules | `data/curation.json` |

`npm run data` joins these into `public/places.json`. Edit the files in `data/`, not the output.

Things to know before relying on it:

- **Prices are a guide.** Per-head figures are half the listed cost for two. Where a chain's price came from another outlet, the app says so.
- **Most places have no price.** They show as plain dots, and a budget filter hides them unless you choose to show them.
- **Team-friendly is a judgement by format** (buffet, brewery, large dining room), not a confirmed booking policy.
- **Dish notes and some pure-veg marks** have not been checked with the restaurants.
- **`check: true`** means one listing site marked the place closed. The app warns people to call first.

## Map tiles

- Map and Night: [OpenFreeMap](https://openfreemap.org), no key needed.
- Satellite: Esri World Imagery. Check Esri's terms for company use before a wide launch, or swap the tile address in `src/map.ts`.
