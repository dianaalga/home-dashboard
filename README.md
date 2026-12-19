# home-dashboard

A small wall dashboard for home: BVG departures near Lindenstraße and Checkpoint Charlie, with a weather section to come.

Plain HTML, CSS and ES5 JavaScript with no build step and no libraries. Open `index.html` in a browser.
Departures come from the [VBB transport.rest API](https://v6.vbb.transport.rest) and refresh every minute.

Kept compatible with old tablets (iPad 4 on iOS 10, Silk on the Kindle Fire HDX):
no `fetch`, arrow functions, template literals or `String.includes` in the JS, and no CSS grid or custom properties.
