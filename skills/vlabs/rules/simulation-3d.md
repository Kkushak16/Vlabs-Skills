# 3D simulation rules

For an experiment the user wants in 3D. Everything in `simulation.md` still applies. The example is `SKILL_DIR/example/exp-verification-of-ohms-law/simulation/index-3d.html`.

## Files

Copy `js/three.min.js` and `js/kit3d.js` from the example without changing them, next to `kit.js` and `bench.css`. Take `index-3d.html` as your `index.html`, and `apparatus3d.js` as the pattern for your `apparatus.js`. Load the scripts in this order: `kit.js`, `three.min.js`, `kit3d.js`, `physics.js`, `apparatus.js`, `main.js`. `three.min.js` is a local copy that works offline; never load it from a CDN.

## The view

- The view opens **isometric**, on a white background, with the whole bench visible. The kit does this. *Reset view* returns to it.
- The student turns it by dragging, moves it with the right button or two fingers, and zooms with the wheel, a pinch or the buttons.
- *Look at* flies to one part, turns to its front and fades the cables, so that the reading is large and nothing hides it.

## Building the apparatus

`kit3d.js` uses 1 unit = 10 cm, y up, and the bench top at y = 0. Instrument fronts face +z.

| Need | Use |
|---|---|
| Materials | `mat.steel()`, `brass`, `copper`, `plastic(color)`, `rubber`, `wood`, `glass`, `liquid(color)`, `glow(color)` |
| Shapes | `box` (rounded), `rod`, `turned` (flasks, bulbs, funnels), or any three.js geometry through `mesh` |
| Vessels | `vessel(radius, height, color)` with `setLevel()`, and `bubbles()` |
| Instruments | `face()`: a surface painted with the 2D kit's `dial`, `display` and `text`, redrawn when its value changes; `knob()`; `print()` for lettering |
| Connections | `post()` for terminals and `stage.cable()`, which finds a path that touches nothing |
| Flow | `flow()`: dots moving exactly along a cable or pipe |
| Setting up | `ghost()` outlines, `stage.callout()`, `dropIn()` |

- Build each part from many pieces, as the real one is: a body, a front panel, feet, screws, vents, terminals, a scale. One box with a label is a placeholder.
- Take proportions from the photos and real sizes. Keep the true relative sizes of the parts.
- Tall parts go to the back and low ones to the front, so that nothing hides a dial from the isometric view.
- Put every movable thing (a valve, lever, piston, slider) in its own group, so that it turns about its real hinge.
- Give each clickable object `userData.id`. Give invisible or decorative helpers `userData.helper = true`, so that the collision check skips them.
- Keep a gap of at least 0.01 between two parallel surfaces. Surfaces in one plane flicker.
- Create geometry and textures once. In `update()` change only positions, levels and values; if you must rebuild a cable, dispose of the old one.
- Phones: stay under about 200 objects, one light with shadows, and no transmission, reflection or blur effects.

## Checks before you give it to the user

Do all of these yourself, in a real browser. Do not hand over with any of them failing.

1. **Collisions.** Run `bench.check()` in the console with the bench complete. Run it again in every state: each lab, every switch open and closed, every moving part at both ends of its travel and in steps between, and the correct wiring. It must return `[]` each time. It reports parts that touch, sink, float or hang over the edge, cables through parts or through each other, and surfaces that flicker. It works with bounding boxes, so for a slanted or hollow part look closely and judge for yourself.
2. **Moving parts.** Operate each one slowly and watch it. It must not pass through anything or jump.
3. **Turning.** Turn the view all the way round, and from above to low. Look for flicker, gaps, missing backs, and parts not attached to anything.
4. **Zooming.** *Look at* each part. Every value must be sharp and not hidden.
5. **Phone.** Repeat 2 to 4 at 390 × 844 and 844 × 390 with touch. Tapping a terminal must select that terminal. Two fingers must not press anything.
6. **Speed.** The motion must look smooth, about 30 frames per second or more, with everything running.
7. **Pictures.** Put a screenshot beside the user's image or the photos you found, and fix what does not match.
