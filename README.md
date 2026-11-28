# Lyfe

A private "second brain" for health, food, training, study and money. It runs as an installable web app (PWA) on iPhone and Windows from one codebase, and keeps your data encrypted on your own devices.

## Modules

| Module | Status |
| --- | --- |
| Today (overview) | Phase 0: shell and cards |
| Health (WHOOP, wellbeing, PTSD) | Phase 0: daily check-in; WHOOP in Phase 1 |
| Nutrition (targets, food log, pantry, meal plans) | Phase 1–2 |
| Training and coach | Phase 2 |
| Academic (timetable, attendance, grades) | Phase 3 |
| Finance (assets, budgets) | Phase 4 |

## Layout

- `apps/web`: the app (React, TypeScript, Vite, Tailwind, vite-plugin-pwa)
  - `src/lib/crypto.ts`: AES-256-GCM record encryption; data key wrapped by a passcode-derived key (PBKDF2-SHA256, 600k iterations)
  - `src/lib/vault.ts`: encrypted IndexedDB store
  - `src/core/`: session lock and the module contract
  - `src/modules/*`: one folder per module; add or remove modules in `src/modules/index.ts`
- `services/api`: Cloudflare Worker for WHOOP sign-in, a read-only WHOOP proxy and WHOOP webhooks

## Run it

```sh
pnpm install
pnpm dev        # app on http://localhost:5173
pnpm test       # all tests
pnpm build
```

## Install on your devices

- **iPhone:** open the app's URL in Safari, tap Share, then **Add to Home Screen**.
- **Windows:** open the URL in Edge, then **… > Apps > Install this site as an app**.

## Deploy (free tiers)

1. **App:** Cloudflare Workers connected to this repo. Build command `pnpm run build`, deploy command `npx wrangler deploy` (uses the root `wrangler.jsonc`, which serves `apps/web/dist`).
2. **API:** in `services/api`:
   ```sh
   npx wrangler kv namespace create LYFE_KV   # put the id in wrangler.toml
   npx wrangler secret put WHOOP_CLIENT_ID
   npx wrangler secret put WHOOP_CLIENT_SECRET
   npx wrangler deploy
   ```
   Set `APP_ORIGIN` and `WHOOP_REDIRECT_URI` in `wrangler.toml`.
3. **WHOOP:** create an app at https://developer-dashboard.whoop.com with the scopes in `services/api/src/whoop.ts`, redirect URL `https://<your-worker>/auth/whoop/callback`, and webhook URL `https://<your-worker>/webhooks/whoop`.

## Privacy

Health, PTSD and finance records are only ever stored encrypted on your device. The passcode is never stored and cannot be recovered. The backend holds WHOOP tokens and webhook event ids, never your records.
