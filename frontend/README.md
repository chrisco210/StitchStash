# Stitch Stash frontend

The React port of the root `index.html`, built with Vite and TypeScript.

## Commands

Run these from `frontend/`.

| Command | What it does |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Start the dev server. Nothing is saved, and the "Sign in to save your library" banner shows. |
| `VITE_BACKEND=memory npm run dev` | Start the dev server with an in-memory store and uploads, so every feature except thread reading works until you reload |
| `npm test` | Run the unit and UI tests once (Vitest, React Testing Library, jsdom) |
| `npm run test:watch` | Rerun tests on change |
| `npm run build` | Type-check and build to `dist/` |

## Layout

- `src/lib/` holds code with no React in it. `domain.ts` has the library rules (thread matching, shopping list, ready to stitch, bulk paste, folder ids). `library.ts` keeps the documents in memory and syncs them with the store. `backend.ts` defines the services a backend provides. `readThreads.ts` and `pdf.ts` power "Read threads from pattern".
- `src/state/` holds the React providers: library, toast, confirm dialog, and the hash router.
- `src/components/` holds reusable UI pieces such as `Modal`, `PatternCard`, `FolderCard`, `EmptyState` and `Group`.
- `src/views/` has one component per tab. `src/dialogs/` has the editors.

## Connecting a backend

`main.tsx` passes a `Backend` to the app. It has three nullable services:

- `store` loads, live-syncs, saves and deletes documents.
- `assets` uploads and deletes files.
- `sampler` sends a prompt to Claude.

`fileUrl(id)` turns an asset id into a URL. With `assets` null, the upload buttons are disabled. With `sampler` null, the "Read threads from pattern" button is hidden. `offlineBackend()` sets all three to null. `memoryBackend()` is what the tests use.

The document shapes are in `src/lib/types.ts` and match the data model in the root README.
