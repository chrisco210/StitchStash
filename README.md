# Stitch Stash

A needlepoint pattern library, thread stash tracker and shopping list.

## Decided

- **Frontend.** React.
- **Backend framework.** Rust with axum.
- **Hosting.** AWS, with API Gateway in front and Lambda running the backend.
- **Authentication.** Passkeys (WebAuthn) only. No passwords, and no social or enterprise login.
- **Session cookies.** The cookie holds a plain random session ID with no extra encryption (no KMS, no private cookie jar). All session data stays on the server.

## Open decisions

### Proposed, not yet confirmed

Application:

- Core crates: `webauthn-rs` for passkeys, `tower-sessions` for sessions, and `lambda_http` to run the same axum router on Lambda and locally.
- No `axum-login`, since there is only one login method. A small `CurrentUser` extractor reads the user ID from the session.
- Keep passkey challenge state in the server-side session between the "start" and "finish" steps. This needs the `danger-allow-state-serialisation` feature of `webauthn-rs`, which is safe only because the session store is server-side. Delete that state when the "finish" step completes.
- Session handling: issue a fresh session ID at login, use a short idle expiry, and delete the session at logout.
- Cookie settings: `__Host-` name prefix, `HttpOnly`, `Secure`, `SameSite=Lax`.

Passkey flows:

- Sign-up: enter a username, create a passkey, and you are logged in. The WebAuthn user handle is a random UUID, never the email.
- Sign-in: username first. Usernameless and autofill sign-in are deferred, partly because `webauthn-rs` advises against conditional UI.
- Multiple passkeys per user, with a prompt to add a second one after sign-up.
- Settings page: list, rename, add and remove passkeys, with a fresh passkey check before any change. The last passkey can't be deleted.
- After each login, update the stored credential (`update_credential`).

AWS infrastructure:

- API Gateway HTTP API, not REST, with a single Lambda handling everything (`ANY /api/{proxy+}`) and routing done in axum.
- Lambda on arm64, built with cargo lambda.
- WAF on CloudFront for rate limits on the login and registration routes, plus API Gateway throttling as an overall ceiling.
- DynamoDB for users, passkeys and sessions. Sessions use TTL, and the code also checks expiry itself because TTL deletion can lag.
- A custom DynamoDB `SessionStore` rather than the lightly maintained community crate.
- Terraform for the infrastructure.

### Not yet discussed

- Frontend tooling (build tool, TypeScript or JavaScript) and where the frontend is hosted. The WAF proposal assumes CloudFront in front.
- Database for library documents (patterns, threads, folders).
- File storage for uploaded patterns and covers.
- Where the backend keeps the Anthropic API key.
- How to replace claude.ai's live sync (`onSnapshot`).
- API routes and repo layout.
- Custom domain.

## Status

- [x] Frontend exported from claude.ai (unchanged, in `index.html`)
- [ ] Data export from claude.ai (patterns, threads, folders, uploaded files)
- [ ] axum backend with passkey sign-in, running locally and on Lambda
- [x] React port of `index.html`
- [ ] Thread reading through a backend endpoint that calls the Anthropic API
- [ ] Deploy to AWS
- [ ] Import the claude.ai export
- [ ] `manifest.json` and icon for the Home Screen

## Data model

Every item is one JSON document with an `id` and a `kind`:

- `pattern`: `name, designer, status, mesh, notes, threads[{brand, code, name, qty}], assetId, coverId, fileName, fileType, created`
- `thread`: `brand, code, name, color, qty, created`
- `folder` (id `f-<hash>`): `key, coverId, fit ("contain"|"cover"), bg ("#rrggbb")`

`status` is one of `Wishlist`, `Not started`, `In progress`, `Needs finishing`, `Finished`. Threads are matched by brand + number, ignoring case.
