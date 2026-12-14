# BIG ZERO DOCK: landing page

Static site (no build step): `index.html`, `app.js`, `models.js` (3D models embedded), `img/`.

## Publish on GitHub Pages
1. Put all files from this folder at the TOP LEVEL of the repo (not inside a subfolder).
2. Settings -> Pages -> Deploy from a branch -> `main` / `(root)` -> Save.
3. Live in 1-2 minutes at https://<username>.github.io/<repo>/

## Run locally
Do not double-click index.html (browsers block the 3D models from file://).
    python3 -m http.server 8000
then open http://localhost:8000

## Edit placeholders
- Name, tagline, copy, specs table: `index.html`
- Prices, module names, currency: search `BZD_CONFIG` in `index.html`
- Capacities / specs are concept placeholders; checkout is not connected.

## Notes
- three.js, GSAP and Lenis load from public CDNs (internet needed).
- Google Fonts are loaded from Google; the page falls back to system fonts if blocked.
