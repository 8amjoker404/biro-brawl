# The Last Bell

[Desktop recording](desktop.mp4) · [Mobile recording](mobile.mp4)

Both recordings start with a new profile named Sam and the Midnight starter. The 40-second film ends at Chip’s desk. The recordings continue through a player flick. They contain actual Chrome frames and captured Web Audio, with no replacement soundtrack. Chrome used software WebGL at 1000 × 616 with mouse input and a 390 × 844 mobile viewport with emulated touch. The MP4s use a 24 fps output time base. Rendering speed depends on the device.

## What to look for

- The camera moves from a classroom overview to the writing and ink on the desk. The chosen pen, Ace’s Royal Ink and Chip’s Redline appear in sequence.
- The orbit opens into the gameplay camera. Compare the pen positions as the letterbox retracts and the turn controls appear.
- The recordings predate the control change. The live game now shows only Skip and uses the game sound setting.
- Each rival has separate spoken lines for a first challenge, a retry after losing, a return after winning, victory and defeat. Player names and changing statistics appear in text. Voices are synthesized locally with Kokoro. The game serves the finished clips and generates the music and ambience with Web Audio.

## Verification

Run from frontend with GAME_URL pointing to a local game server and Chrome and FFmpeg available. Use `node tests/film.mjs mobile` and `node tests/film.mjs desktop` to record. The tests check all eight scene changes and require a successful grab and power meter before release. The story unit tests cover branching, legacy signatures and clip timing. The Vite-only reward test supplies winning scores to isolate the save logic, checks a rematch and compares the full save before and after reloading Story.

The review found an equation behind the opening title and tight phone framing on the signature pen. The camera now points lower during the dolly and pulls farther back for portrait close-ups.
