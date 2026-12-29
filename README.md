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

The server pairs the first two waiting sessions in the same queue. Ranked requires sign-in and uses identical stock pens. A win earns 10 trophies and a loss costs up to 5, with a minimum balance of zero. The leaderboard sorts by trophies, then ranked wins and name. Elo is retained internally for compatibility. Casual uses each player’s selected base pen and leaves trophies unchanged. The server checks the match ID, shot sequence, turn, strike location and power, then runs the shared simulation. A turn expires after 90 seconds. Leaving forfeits a live duel. Loss of contact for 30 seconds also forfeits.

VS Friends offers same-screen turns or an invite link for two devices. Invite URLs carry a six-character room code and a rule ID, such as `/?join=GGNMKM&r=firstblood`. Rooms support Straight Fight, Extreme Rules, Squad Battle, and First Blood; waiting rooms expire after five minutes of host inactivity and all invite rooms expire after one hour. Invite rooms are held in backend memory, so restarting the backend ends them.

Players can continue as guests or sign in with Google. Google profile, revocable sessions, cloud saves, and signed-in attendance are stored in MySQL. The `users` router serves the profile and saved game state, daily claims, story reset, and logout. Google accounts whose email matches `ADMIN_EMAIL` can open the admin dashboard. The online store uses SQLite at BIRO_DB, resolved relative to backend. Mount it on persistent storage. Queues, active duels and invite rooms are in memory and require a single game server. Completed matches, guest attendance, trophies and Biro player training persist across restarts. Signed-in competition records use the verified MySQL user ID. Browser saves cannot set the standings. Game progress is saved locally first; signed-in players sync save snapshots to MySQL in the background.

## Database setup and Biro players

For a fresh default MySQL installation, apply the numbered SQL files in backend/migrations in order, 001 through 004. The API applies backend/migrations/sqlite/online.sql to the separate SQLite game database at startup. With Node 24, run npm run db:check in backend after the API starts to verify both databases. Run npm test there for isolated HTTP and persistence checks. Keep local database exports private.

In the admin dashboard, open Biro players to add an opponent or select an existing card to change its name, portrait, Casual pen, playing style and availability. Tunde Bello, Amaka Okafor and Zainab Musa start with zero trophies. After eight seconds without a human opponent, public queues can match an available Biro player near the waiting player’s trophy count. Private invites always require a human opponent. To test only human matchmaking, turn off all Biro players.

Each Biro player records wins and games by strategy after matches in which it took a shot. The planner balances its preferred style with successful alternatives and increases its search depth after 8 and 30 training matches. Changes to active profiles apply on future pairings. Trophies only change in Ranked.

## Daily attendance and story

Guest attendance uses the same guest token as the game service. Signed-in attendance is stored in MySQL by Google user ID and survives backend restarts. Signing out revokes the current Google session. Resetting story progress replaces the cloud save while preserving attendance history.

Each UTC day allows one claim per token. Missing a claim restarts the cycle. Day 7 draws from the non-starter pens and avoids previous attendance draws until the pool is exhausted. A draw can match a pen acquired elsewhere. Repeat finishes and grips convert to 75 cheese. The browser applies new receipts to the local inventory, saving the last applied day alongside the inventory so refreshing does not re-credit cheese or restore sold pens. Market purchases and sales are still local.

Story continues into Backbench Elite after onboarding. Practice earns reputation. Defeated rivals remain available for rematches with no additional first-win payout.

## Shared match flow

Story, Practice, VS Computer, Friends and Online all render `frontend/src/pages/Match/Match.jsx`. The screen owns the controls, aiming, shot playback, audio, pause and results. Story adds its films and chapter rewards. The server and client both use `game/competition.js` for legal shots, simulation and scoring. Add rule descriptions and progress in `game/matchInfo.js` and any extra indicators in `pages/Match/RuleExtras.jsx`. The table camera frames the live pens from their poses.

## Verification

See [review capture instructions](review/README.md). From frontend, run `node --test tests/*.test.mjs` for the simulation and HTTP suites. With the built server running, set GAME_URL to its address and run `FULL=1 node tests/navigation.mjs` and `node tests/online.mjs` on an isolated test server. Run `node tests/reward.mjs` to check Story and Practice payouts by resuming a decisive shot. Set `LIGHTWEIGHT=1` for these browser checks to exercise the canvas fallback on machines without WebGL.

With GAME_URL pointing at a running test instance, run `node tests/elite.mjs` for story navigation and `node tests/week.mjs` for seven touch claims and customization. The latter forwards API requests to a temporary server whose clock advances between claims.
