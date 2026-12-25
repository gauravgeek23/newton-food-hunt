# Newton Food Hunt

A short list of the best places to eat, drink and take the team in Jayanagar and JP Nagar, near the Newton School office at Adwitiya Knowledge Park, Bannerghatta Road.

Open it: https://gauravgeek23.github.io/newton-food-hunt/

## Run it

```bash
npm install
npm run dev      # http://localhost:5180
npm test
npm run build    # static site in dist/
```

Every push to `main` runs the tests and publishes the site to GitHub Pages.

The build is a static site with relative paths, so any static host works, at a domain root or in a sub-folder. There is no server.

## The list

`data/picks.json` is the list. Add, edit or remove a place there, then run `npm run data`, which joins it with OpenStreetMap locations, hours and Kannada names and writes `public/places.json`. Do not edit that output by hand. `picks.json` also holds places in other areas. To show them, add the area to `AREAS` in both `scripts/build-data.mjs` and `src/lib.ts`.

| Field | Meaning |
| --- | --- |
| `osm_id` or `at` | Where it is. `at` is a geocoded address, and `approx` means the pin is on the street, not the door |
| `diet` | `veg` is pure vegetarian, `both` serves non-veg, `null` is not confirmed |
| `alcohol` | `true`, `false`, or `null` when not confirmed |
| `rating`, `cost_for_two` | As shown by the listing site in the matching `_source` field |
| `check` | A listing site showed it as closed. The app tells people to call first |

Things to know before relying on it:

- Ratings, prices, diet and alcohol were collected from search results of listing sites in December 2026. They were not confirmed with the restaurants.
- Unconfirmed diet or alcohol keeps a place out of both sides of that filter, so nobody is promised something we do not know.
- Per-head prices are half the listed cost for two.

## How the filters work

People tend to pick the kind of food first, then rule places out on area, price and reviews, and groups start from the occasion. So the occasion row comes first, the pills under it cover the usual deal-breakers, and everything else is in the filter panel. Each option shows how many places it would leave, search understands phrases like "pure veg under 300", and an empty result offers the one filter to drop.

## Map tiles

- Map and Night: [OpenFreeMap](https://openfreemap.org), no key needed.
- Satellite: Esri World Imagery. Check Esri's terms for company use before a wide launch, or swap the tile address in `src/map.ts`.
