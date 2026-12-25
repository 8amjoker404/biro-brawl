# Browser review captures

Binary recordings and screenshots are generated when needed and are not stored in this repository.

From `frontend`, set `GAME_URL` to a running test instance and use the scripts in `tests/` to record a review. `tests/film.mjs` creates the story recordings; `tests/navigation.mjs`, `tests/week.mjs`, and `tests/elite.mjs` create browser screenshots. Playwright Chrome and FFmpeg are required for recordings.
