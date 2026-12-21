# Desk and pen contact review

These are Chrome captures of the same saved loadout with rear weight and grip tape. Desktop uses 1152 × 740. The narrow view uses 390 × 844. Motion is reduced to compare resting positions. Open each image at its original resolution to inspect the contact shadow.

| Scene | Original | Revised |
| --- | --- | --- |
| Home | [Before](before-home.jpg) | [After](after-home.jpg) |
| Black Market | [Before](before-market.jpg) | [After](after-market.jpg) |
| My Pens | [Before](before-drawer.jpg) | [After](after-drawer.jpg) |
| Customization | [Before](before-custom.jpg) | [After](after-custom.jpg) |
| Match | [Before](before-match.jpg) | [After](after-match.jpg) |
| Narrow match | [Before](before-phone.jpg) | [After](after-phone.jpg) |

## Contact audit

The mesh origin is the barrel midpoint. Matter positions track the mass centre, and both match renderers already subtract the longitudinal balance offset. The shared profile describes the body, taper, grip and weight as two-dimensional collision sections. The clip, trim and grip ridges extend outside that simplified profile. The solver uses the actual assembled vertices for vertical support and keeps the existing planar colliders and impulses.

The desk spans 960 × 540 with its top at zero. The drawer liner sits at −103 and the floor at −394. The support calculation projects the rolled geometry, finds the lower hull segment underneath the balance point and derives rest angle and elevation from it. Translation and yaw reuse the cached result. The small occlusion plane has no collider.

Run `node --test tests/contact.test.mjs` from frontend to inspect 640 combinations of model, modifications, rotation, scale and resting plane. The test compares the lowest transformed mesh vertex with the intended surface. It excludes the transparent shadow plane.

## Materials

[Wood Table 001 by Poly Haven](https://polyhaven.com/a/wood_table_001) supplies the CC0 base colour, OpenGL normal and roughness maps. Local derivatives rotate the grain and normal directions together, adjust the stain and varnish and reduce map resolution for narrow or touch displays. The arena felt, terrazzo and exam laminate retain their distinct finishes.

## Arena previews

[Classroom](arena-0.jpg) · [Library](arena-1.jpg) · [Examination hall](arena-2.jpg) · [Lecture theatre](arena-3.jpg) · [Cafeteria](arena-4.jpg) · [Tournament arena](arena-5.jpg)

The supplied reference shows close contact shadows, warm directional light and visible grain beneath the pens. The first render review exposed an untextured strip near the front edge. The final desktop and phone match captures show continuous grain there. The mobile captures test a narrow browser viewport. Physical phone frame rates were not measured.
