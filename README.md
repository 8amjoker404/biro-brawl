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

The server pairs the first two waiting sessions in the same queue. Ranked requires sign-in and uses each player’s equipped pen and unlocked modifications. A win earns 10 trophies and a loss costs up to 5, with a minimum balance of zero. The leaderboard sorts by trophies, then ranked wins and name. Elo is retained internally for compatibility. Casual uses each player’s equipped pen and leaves trophies unchanged. The server checks the match ID, shot sequence, turn, strike location and power, then runs the shared simulation. A turn expires after 90 seconds. Leaving forfeits a live duel. Loss of contact for 30 seconds also forfeits.

VS Friends offers same-screen turns or an invite link for two devices. Invite URLs carry a six-character room code and a rule ID, such as `/?join=GGNMKM&r=firstblood`. Rooms support Straight Fight, Extreme Rules, Squad Battle, and First Blood; waiting rooms expire after five minutes of host inactivity and all invite rooms expire after one hour. Invite rooms are held in backend memory, so restarting the backend ends them.

Players can continue as guests or sign in with Google. Google profile, revocable sessions, cloud saves, and signed-in attendance are stored in MySQL. The `users` router serves the profile and saved game state, daily claims, story reset, and logout. Google accounts whose email matches `ADMIN_EMAIL` can open the admin dashboard. The running API stores competition data in the same MySQL database as accounts. SQLite is used only by the isolated test service. Queues, active duels and invite rooms are in memory and require a single game server. Completed matches, guest attendance, trophies and Biro player training persist across restarts. Signed-in competition records use the verified MySQL user ID. Browser saves cannot set the standings. Game progress is saved locally first; signed-in players sync save snapshots to MySQL in the background.

## Database setup and Biro players

For a new MySQL installation, apply the numbered SQL files in backend/migrations in order, 001 through 007. Existing installations should apply the remaining files in order, including [005_online_competition.sql](backend/migrations/005_online_competition.sql) [006_health_reports.sql](backend/migrations/006_health_reports.sql) and [007_classmates_shop.sql](backend/migrations/007_classmates_shop.sql) as needed. Include these files in the backend deployment. The API runs them at startup against MYSQL_DATABASE. The migration seeds three players once. It preserves existing MySQL scores and deletions on subsequent runs. This is a fresh competition season. Legacy SQLite scores, recordings and guest receipts are left in their original file and are not imported. Keep database exports private.

Use Node 24 and run `npm run db:check` in backend to check all 20 tables. Run `npm test` for isolated HTTP and persistence tests. `BIRO_TEST_MYSQL=1 npm test` also creates and removes a separate temporary MySQL database for migration and scoring tests. The database user needs permission to create and drop that test database.

The online opening uses the supplied @KHYNETIC short film in frontend/public/story/online-opening.mp4. It loads only when the story opens. Finishing or skipping saves a receipt in online_intro. Replay story is available from the lobby. Ensure distribution rights are in place for the animation and its soundtrack before publication.

In the admin dashboard, open Biro players to add an opponent or select an existing card to change its name, portrait, Casual pen, playing style and availability. Delete removes an idle player and their training and standings after confirmation. Recorded matches retain the names shown at the time. Tunde Bello, Amaka Okafor and Zainab Musa start with zero trophies. After eight seconds without a human opponent, public queues can match an available Biro player near the waiting player’s trophy count. Private invites always require a human opponent. To test only human matchmaking, turn off all Biro players.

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

## Live matches and diagnostics

Run `npm ci` in backend before starting the updated API. Keep one API process for all players and spectators because the active queues, clocks and matches live in memory. Restarting it ends active games. Set FRONTEND_ORIGINS to the exact allowed web origins, separated by commas. Forward WebSocket upgrades on `/api/play/ws` to that same process. HTTPS clients use WSS. Clients reconnect and use HTTP snapshots during interruptions.

Admin → Health shows schema checks, suggested repairs, WebSocket connections and the last 12 scheduled reports. The server records checks at startup and every five minutes and retains seven days in health_reports. GET `/api/health` returns 503 for failed checks. If MySQL is unavailable, reports cannot be saved. Run `npm run db:check` from backend and restart the API after correcting a startup failure.

## Hosting the website and API separately

Build the website with `npm run build` inside frontend and upload the contents of dist to the web root. The production API origin comes from frontend/.env.production. Both production websites use the public VITE_GOOGLE_CLIENT_ID in frontend/.env.production. Keep it aligned with GOOGLE_CLIENT_ID on the API. Vercel environment variables override file values, so remove empty or outdated overrides and redeploy. For local sign-in set VITE_GOOGLE_CLIENT_ID in frontend/.env.local. Keep OAuth client secrets out of the frontend. Register both `https://biro-brawl.vercel.app` and `https://biro-brawl.copup.app` as separate Authorized JavaScript origins on the same Google web client. Set `VITE_GOOGLE_AUTH_ORIGINS=https://biro-brawl.vercel.app,https://biro-brawl.copup.app` for both builds. Rebuild after changing frontend variables. Keep MySQL credentials exclusively on the API host.

For cPanel, run `npm run build` in backend after each API update. Upload `output/biro-cpanel.zip` and extract it in the API application root, replacing the packaged files. Keep the existing root .env and .htaccess. The ZIP includes production dependencies. Keep `biro-live.cjs` as the startup file and restart the app. Run `node biro-live.cjs --db-check` in that directory for diagnostics. GET / confirms the process is running. GET /api/health reports readiness and can briefly return starting while the database initializes. Configure MYSQL_* and GOOGLE_CLIENT_ID on the API host and set `FRONTEND_ORIGINS=https://biro-brawl.vercel.app,https://biro-brawl.copup.app`. The cPanel launcher includes both sites even when the existing .env lists only Vercel. Additional configured origins also have HTTP and WebSocket access. Use exact HTTPS origins without trailing slashes. For local development use `npm run dev` with server.js. The API uses backend/shared locally. Keep the simulation files in sync with frontend/src when changing game rules.

## Classmates and the school shop

Deploy the cPanel API first and restart biro-live.cjs. Startup applies 007 to MYSQL_DATABASE and inserts missing stock items. Check Admin → Health, then deploy the frontend to Vercel.

- Signed-in players choose a display name and unique @username in Profile → Change name and look. Friends opens the class register from Profile or VS Friends. Search by username, open a profile, send a request, then have the recipient accept. Only public game details appear in searches.
- Admin → Players supports top-ups in cheese. Search by email, name or @username. Confirm the player and amount. Credits are recorded in wallet_entries. Players see refreshed balances in Profile, Settings, My pens or the shop.
- Admin → Shop creates coloured skins and pens based on existing models. Search Prices to change any price, including the per-pen Mod workshop price. Reopen the Black market to see changes. New 3D shapes still require game assets and code.
- An account imports prior cloud-save cheese and inventory once. Signed-in trades use the server wallet. Guests keep device-only purchases. Standard skins are cosmetic. Hardware controls unlock separately for each pen model, initially 150 cheese per pen. Existing workshop purchases cover the pens already owned. Selling a pen preserves its unlock for a later repurchase.
- Offline story and daily rewards depend on local progress and are capped by chapter or date. Practice reward claims include winning moves for replay checks. Cheese is game currency only.
