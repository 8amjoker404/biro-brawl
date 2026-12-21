# Biro Brawl

Use Node 24 and Chrome with WebGL. Run these commands from the project root.

```sh
cd frontend
npm ci
npm run build
cd ../backend
npm start
```

Open http://localhost:3000. For development, run `npm run dev` in frontend instead. The Vite server includes the same API. Each server process has its own queues, so both players must use the same server. For local testing use two separate browser profiles. Two tabs in the same profile share a player identity.

## Online duels

The server pairs the first two waiting sessions in the same queue. Ranked uses identical stock pens and updates Elo from 1000 with K = 32. Casual uses the selected base pen and leaves ratings alone. The server checks the match ID, shot sequence, turn, strike location and power, then runs the shared simulation. A turn expires after 90 seconds. Leaving forfeits a live duel. Loss of contact for 30 seconds also forfeits.

Ratings persist in backend/ladder.sqlite. Active matches and queues are in memory and end on restart. The browser session token is the identity. Clearing site data loses access to that rating. Inventory, story progress and daily challenge scores remain browser saves. The server stores daily attendance separately. This is a single-server implementation without account recovery or cross-device saves.

## Daily attendance and story

The register uses the same guest token as online duels. Keep the SQLite file on persistent storage and serve the app over HTTPS in production. Set `BIRO_DB` to change the file location. Clearing the token loses access to the register.

Each UTC day allows one claim per token. Missing a claim restarts the cycle. Day 7 draws from the non-starter pens and avoids previous attendance draws until the pool is exhausted. A draw can match a pen acquired elsewhere. Repeat finishes and grips convert to 75 coins. The browser applies new receipts to the local inventory, saving the last applied day alongside the inventory so refreshing does not re-credit coins or restore sold pens. Market purchases and sales are still local.

Story continues into Backbench Elite after onboarding. Practice earns reputation. Defeated rivals remain available for rematches with no additional first-win payout.

## Verification

See the [browser captures and test notes](review/navigation/README.md). From frontend, run `node --test tests/*.test.mjs` for the simulation and HTTP suites. With the built server running, set GAME_URL to its address and run `FULL=1 node tests/navigation.mjs` and `node tests/online.mjs` on an isolated test server. The story reward test uses the Vite dev server because it replaces the match outcome module.

With GAME_URL pointing at a running test instance, run `node tests/elite.mjs` for story navigation and `node tests/week.mjs` for seven touch claims and customization. The latter forwards API requests to a temporary server whose clock advances between claims. See the [register and rival captures](review/register/).
