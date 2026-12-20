# Biro Brawl

Use Node 24. Run `npm ci` then `npm run dev` in this folder. Open the printed address in a WebGL 2 browser. Run `npm run lint` and `npm run build` before shipping.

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

Run `node --test tests/physics.test.mjs` for mechanics tests. With Chrome installed and Vite running, run `node tests/smoke.mjs` for the browser flow or `node scripts/portraits.mjs` to regenerate portraits from the character models. Set GAME_URL if the server differs from http://localhost:5173.

The menu runs an isolated exhibition match in src/game/exhibition.js. Its camera is in src/scenes/menuCamera.js. Reduced motion disables background playback. Ladder tactics in src/game/rivals.js drive both the preview and CPU shots. Run `node tests/motion.mjs` to exercise these screens in Chrome.
