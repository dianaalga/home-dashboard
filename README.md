# home-dashboard

A small, whimsical pixel-style wall dashboard for home: BVG departures near Lindenstraße and Checkpoint Charlie, plus today's high, low and chance of rain.

There are two layouts of the same data:

- `index.html` (https://dianaalga.github.io/home-dashboard/): departures in columns, for the iPad.
- `board.html` (https://dianaalga.github.io/home-dashboard/board.html): a departure board with one row per line and big minutes, readable from across the room on the Kindle Fire HDX.

Both pages share `style.css`, `script.js`, the fonts and the pixel art; `board.css` adds the board layout.

Plain HTML, CSS and ES5 JavaScript with no build step and no libraries. Open `index.html` in a browser.
Departures come from the [VBB transport.rest API](https://v6.vbb.transport.rest) and refresh every minute.
The weather comes from [Open-Meteo](https://open-meteo.com) and refreshes every 15 minutes.

The layout is made to fit one landscape tablet screen with no scrolling: each column shows as many departures as fit.
In portrait the page stacks and scrolls instead. On the iPad, "Add to Home Screen" gives the most room.

When you change `style.css`, `board.css` or `script.js`, bump the `?v=` number on their links in both `index.html` and `board.html` so devices fetch the new files.

Kept compatible with old tablets (iPad 4 on iOS 10, Silk on the Kindle Fire HDX):
no `fetch`, arrow functions, template literals or `String.includes` in the JS, and no CSS grid or custom properties.

## Assets

- `img/` holds the pixel art (clouds, sparkles, bus, sky and bricks) as small SVGs.
- `fonts/` holds [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) and [VT323](https://fonts.google.com/specimen/VT323), both under the SIL Open Font License, served locally as WOFF so the page doesn't depend on Google Fonts.
