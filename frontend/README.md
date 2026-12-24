# Biro Brawl

Use Node 24. Run `npm ci` then `npm run dev` in this folder. Start `npm run dev` in `../backend` as well for Google accounts, cloud saves, attendance, and API features. Open the frontend address in a WebGL 2 browser. Run `npm run lint` and `npm run build` before shipping.

## Playing

Story opens name, portrait and difficulty setup. Watch or skip the classroom introduction, choose a permanent starter, and enter the ten-place ladder. Each free-period win gives 50 rep. A first ladder victory gives 100 rep. Rank ten requires 50 rep and subsequent challenges require 150 more per rank. Change the difficulty at the ladder.

Free period and CPU practice are also available directly. Vs friend shares one device. Pull back from your pen to aim, then release. Grab near either end for spin or return to the starting point to cancel. Switch between the two camera angles at the bottom right. First to two knockouts wins. Both pens falling replays the round.

## Frontend structure

- `src/pages` contains Home, Starter, Ladder, and Match.
- `src/components` contains reusable character previews and pen illustrations.
- `src/scenes` contains Three.js classroom and character models.
- `src/game` contains the Matter.js simulation and flick mechanics.
- `src/data`, `src/lib`, and `src/styles` hold the catalog, audio helpers, and shared CSS.
- `src/App.jsx` controls navigation and saves the local profile in biro1.

Drag the 3D character preview or focus it and use the arrow keys. Redline has balanced handling, Midnight resists spin and Ice Blue glides farther. Wins unlock the rival’s pen. Reactions and progress are local.

Run `node --test tests/*.test.mjs` for mechanics tests. With Chrome installed and Vite running, run `node tests/smoke.mjs` for the browser flow or `node scripts/portraits.mjs` to regenerate portraits from the character models. Set GAME_URL if the server differs from http://localhost:5173.

The menu camera circles stationary pens. Opening the collection moves it to the sliding drawer. Camera logic lives in src/scenes/menuCamera.js. Reduced motion disables background playback. Ladder tactics in src/game/rivals.js drive both the preview and CPU shots. Run `node tests/motion.mjs` to exercise these screens in Chrome.

## Battle environments

Open the location button on the home screen or change the venue before a CPU, free-period or local duel. Story ladder rivals have assigned home courts. The venue stays fixed through a match and rematches.

Venue names, surfaces, relative drag and rival assignments are in src/data/venues.js. Resistance is a tuned simulation multiplier on Matter.js damping, not a lab measurement. Classroom oak is 1.00×. Libraries and cafeterias reward controlled shots, while the examination hall and arena shorten slides. The 3D architecture and generated surface maps live in src/scenes/environment.js and src/scenes/surfaces.js.

Run `node tests/venues.mjs` with Chrome and the dev server running to check venue selection, persistence and a local shot.

## Pen collection

Open My pens for owned models or Shop for all 32. Navigate with arrows or use the model selector. Drag the drawer view to rotate the selected pen. Customize saves the finish, grip tape and optional 2 g end weight per model on this device. Earn cheese in solo matches. All models are available to preview.

Data lives in src/data/pens.js. The models use eight construction families with distinct dimensions, barrel finishes, clips, caps and grips. The balance offset moves the Matter.js center of mass. Weight and inertia affect launch speed and spin, while grip affects damping and contact friction. Values are tuned game parameters. The overhead camera frames the 960 × 540 table. Once a pen crosses an edge, its planar motion continues with a scripted vertical fall and two bounces.

Run `node tests/collection.mjs` with Chrome and Vite running for the drawer, saved customization, top view and a deliberate knockout.
