# Stitch Stash

A needlepoint pattern library, thread stash tracker and shopping list, built for Safari on iPad (Add to Home Screen).

This repo starts as an exact export of the claude.ai version of the app (`index.html`, one self-contained file: HTML, CSS and JS). The frontend works as-is; the backend is being moved off claude.ai.

## Status

- [x] Frontend exported (unchanged from the claude.ai version)
- [ ] `backend.js` adapter so the UI doesn't depend on claude.ai
- [ ] Data export from claude.ai (patterns, threads, folders, uploaded files)
- [ ] New backend (auth, database, file storage, Claude API proxy)
- [ ] GitHub Pages deploy + `manifest.json` / icon for the Home Screen

Until the backend is swapped, opening `index.html` outside claude.ai shows the banner "Sign in to claude.ai to save your library" and nothing is saved.

## Where the backend plugs in

All of these are in the `<script>` block of `index.html`. Line numbers are as of the initial export.

| Line(s) | What it does now | What replaces it |
|---|---|---|
| 499–503 | `claude.use('user' \| 'db' \| 'assets' \| 'sample')` at boot | Sign-in + init of the new backend |
| 504 | `db.collection('data/users/' + uid)` | A per-user collection/table |
| 505–509 | `S.col.onSnapshot(...)` live sync of all docs | Initial load + realtime subscription (or polling) |
| 217 | `S.col.doc(id).set(data)` save | Upsert a document by id |
| 218 | `S.col.doc(id).delete()` | Delete a document by id |
| 202, 208 | `'/_blob/' + id` file URLs | URL from the storage service (public or signed) |
| 332, 337, 388 | `S.assets.upload(file)` → `{id, contentType}` | Upload to storage, return an id |
| 333, 337, 340, 343, 390, 452 | `S.assets.delete(id)` | Delete from storage |
| 412 | `S.sample.limits()` → `{images:{maxCount}}` | Constant (e.g. 6) or a server endpoint |
| 437 | `S.sample.json(prompt, {signal, images})` → parsed JSON | POST to a server function that calls the Anthropic API |

The app reads availability as feature flags: if `S.assets` is null the upload buttons are disabled; if `S.sample` is null the "Read threads from pattern" button is hidden. So each piece can be brought back one at a time.

## Data model

Every item is one JSON document with an `id` and a `kind`:

- `pattern`: `name, designer, status, mesh, notes, threads[{brand, code, name, qty}], assetId, coverId, fileName, fileType, created`
- `thread`: `brand, code, name, color, qty, created`
- `folder` (id `f-<hash>`): `key, coverId, fit ("contain"|"cover"), bg ("#rrggbb")`

`status` is one of `Wishlist`, `Not started`, `In progress`, `Needs finishing`, `Finished`. Threads are matched by brand + number, ignoring case.

## Security note

The "Read threads from pattern" feature will call the Anthropic API with your own key. **Never put the API key in `index.html` or anywhere in this repo.** It belongs only in the backend function's secret settings.

## External dependencies

- Google Fonts (DM Serif Display, Nunito Sans)
- pdf.js 3.11.174 from cdnjs (loaded on demand for covers and thread reading)
