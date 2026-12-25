# Biro Brawl

Use Node 24 and Chrome with WebGL. Run the frontend and API in separate terminals.

```sh
cd frontend
npm ci
npm run dev
```

```sh
cd backend
npm ci
npm run dev
```

Open the Vite address, usually http://localhost:5173. The API runs at http://localhost:3000; set `VITE_API_URL` in the frontend environment if it runs elsewhere. The backend loads database and Google OAuth settings from `backend/.env`. Set `ADMIN_EMAIL` there to the Google email allowed to open the admin dashboard (defaults to `8amlight@gmail.com`). For deployment, build from `frontend` and run the backend as a separate service.

## Online duels

The server pairs the first two waiting sessions in the same queue. Ranked uses identical stock pens and updates Elo from 1000 with K = 32. Casual uses the selected base pen and leaves ratings alone. The server checks the match ID, shot sequence, turn, strike location and power, then runs the shared simulation. A turn expires after 90 seconds. Leaving forfeits a live duel. Loss of contact for 30 seconds also forfeits.

VS Friends offers same-screen turns or an invite link for two devices. Invite URLs carry a six-character room code and a rule ID, such as `/?join=GGNMKM&r=firstblood`. Rooms support Straight Fight, Extreme Rules, Squad Battle, and First Blood; waiting rooms expire after five minutes of host inactivity and all invite rooms expire after one hour. Invite rooms are held in backend memory, so restarting the backend ends them.

Players can continue as guests or sign in with Google. Google profile, revocable sessions, cloud saves, and signed-in attendance are stored in MySQL. The `users` router serves the profile and saved game state, daily claims, story reset, and logout. Google accounts whose email matches `ADMIN_EMAIL` can open the admin dashboard. Guest match ratings, queues, and attendance use the guest game service and reset when its process restarts. Game progress is saved locally first; signed-in players sync save snapshots to MySQL in the background.

## Daily attendance and story

Guest attendance uses the same guest token as the game service. Signed-in attendance is stored in MySQL by Google user ID and survives backend restarts. Signing out revokes the current Google session. Resetting story progress replaces the cloud save while preserving attendance history.

Each UTC day allows one claim per token. Missing a claim restarts the cycle. Day 7 draws from the non-starter pens and avoids previous attendance draws until the pool is exhausted. A draw can match a pen acquired elsewhere. Repeat finishes and grips convert to 75 cheese. The browser applies new receipts to the local inventory, saving the last applied day alongside the inventory so refreshing does not re-credit cheese or restore sold pens. Market purchases and sales are still local.

Story continues into Backbench Elite after onboarding. Practice earns reputation. Defeated rivals remain available for rematches with no additional first-win payout.

## Shared match flow

Story, Practice, VS Computer, Friends and Online all render `frontend/src/pages/Match/Match.jsx`. The screen owns the controls, aiming, shot playback, audio, pause and results. Story adds its films and chapter rewards. The server and client both use `game/competition.js` for legal shots, simulation and scoring. Add rule descriptions and progress in `game/matchInfo.js` and any extra indicators in `pages/Match/RuleExtras.jsx`. The table camera frames the live pens from their poses.

## Verification

See [review capture instructions](review/README.md). From frontend, run `node --test tests/*.test.mjs` for the simulation and HTTP suites. With the built server running, set GAME_URL to its address and run `FULL=1 node tests/navigation.mjs` and `node tests/online.mjs` on an isolated test server. Run `node tests/reward.mjs` to check Story and Practice payouts by resuming a decisive shot. Set `LIGHTWEIGHT=1` for these browser checks to exercise the canvas fallback on machines without WebGL.

With GAME_URL pointing at a running test instance, run `node tests/elite.mjs` for story navigation and `node tests/week.mjs` for seven touch claims and customization. The latter forwards API requests to a temporary server whose clock advances between claims.
