# Biro Brawl gameplay review

Open [marketplace and duel](marketplace-and-duel.mp4) for the Chrome capture trimmed to the shop, customization, introduction, off-centre flick and deliberate self-knockout. The full capture is [spin-verified.webm](spin-verified.webm). The earlier spin.webm is a failed loading capture. The recordings are silent and use a 390 × 844 viewport with software WebGL. They do not measure native phone performance.

[Contact comparison](contact-comparison.mp4) plays the supplied pen.mp4 on the left starting at 9.25 s, alongside spin-verified.webm at 51.84 s. Both play at recorded speed, aligned approximately by release. The reference is a CPU match with a dark pen. The local duel uses Cobalt with grip tape and a rear weight. Contact positions and pen mass are not identical.

| Capture | What changed | Comparison with pen.mp4 |
|---|---|---|
| [Baseline](baseline.webm) | Original timer, chamfered rectangles and scripted bounce | At 9–11 s in the reference the view stays low and both pens remain visible. The original camera is steeper, with heavy window shadows. |
| [Contact](contact.webm) | Profile-based compound bodies, balance and inertia, dry friction, fixed steps, interpolated poses, integrated vertical motion | The pens stop independently. The local turn swap moves the camera more than the CPU turn at 11 s. |
| [Materials](materials2.webm) | Narrower pens, clear resin, rounded clips and drawer, grain and roughness | Softer shadows and visible refills. The wood looks lighter and more uniform than the reference at 20 s. |
| [Workshop](workshop.webm) | Separate inspection camera, visible weights and wrap, stock/current chart | The clip opens on opponent selection, so it provides no matching drawer or customization sequence. Those features were checked against the supplied stills. |
| [Rotation and release](spin-verified.webm) | Fixed-height market rotation, manual drag, closer desk framing, surface contact and finger release | Around 52.8 s the hand releases and the barrel pivots. The blue pen ends at a different angle than the dark pen at 11 s. At 60–62 s the camera follows a self-knockout. The reference at 21–23 s instead frames the winning pen. |

## Scope and reproducibility

Run the frontend and run `node tests/record.mjs spin-check` from frontend with Playwright Chrome and FFmpeg installed. Set GAME_URL to the preview URL if different from port 5174. STATIC=1 serves the production dist files through Playwright interception on the default URL. The script uses real pointer input. Use a new output name for each recording.

The simulation runs two Matter.js substeps per 60 Hz tick. The clock discards wall time beyond 150 ms after a stall. Tests compare simulated poses at four display rates and check the contact span for 32 pens with three balance choices. This verifies consistency of the solver, not on-device frame pacing.

Collision bodies approximate the silhouette in the desk plane. They include the tip or cap, barrel, end, wrap and weight. Clip protrusions, tiny trim rings and changes in cross-section as a pen rolls are not fully resolved. Falling uses vertical integration and damped pitch outside the desk, not a full 3D rigid-body solver. The hand is an animated overlay. The collection and workshop share a Three.js world. Ambient occlusion is texture based.
