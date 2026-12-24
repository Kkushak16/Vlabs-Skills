# Simulation rules

The simulation is a laboratory bench that fills the screen: realistic apparatus that the student sets up, connects, runs, measures and concludes from, with everything on it moving because of the physics. Build it to the standard of `SKILL_DIR/example/exp-verification-of-ohms-law/simulation/`. Open that example in a browser, or read its code, before you design yours.

## Start from the kit

Copy these two files from the example without changing them:

| File | Gives you |
|---|---|
| `css/bench.css` | The whole page: header, control panel, status banner, metric cards, toolbar, stage, graph window, phone layout |
| `js/kit.js` | Sharp scaling canvas with hit-testing; metal, wood, glass, liquid, flame; instrument panels, dials, displays, knobs, lamps; cables and pipes with particles moving along them; bubbles; outlines, callouts and drop-in motion; graph; PNG and CSV export; status banner |

Then write your own:

| File | Holds |
|---|---|
| `index.html` | The page structure. Take the example's and change the controls, cards and texts |
| `js/physics.js` | The model. No page access, so it can be tested alone |
| `js/apparatus.js` | Where each part is and how it is drawn. Reads the state, never changes it |
| `js/main.js` | State, actions, guidance, events |

Put extra styles in `css/main.css`. Draw what the kit lacks (a piston, a burner, a pendulum) in `apparatus.js`, to the same level of detail. The example's circuit is only an example: the apparatus, layout, parts and actions come from *your* experiment.

## If the user gave an image, build that image

The user's picture is the design of the bench. The student should recognise it at once.

1. Open the image and look at it closely. Write a parts list: each part's name, shape, colours, labels, position and size as a fraction of the picture, and what it is connected to.
2. Give the bench the picture's proportions, and turn the fractions into the coordinates in `apparatus.js`. Keep the arrangement, the connections, the colours and the words on the labels.
3. Redraw every part as a live drawing. Then decide what moves in each: which level rises, needle turns, valve opens, piston travels, bubble forms, lamp lights.
4. If a photo holds detail that cannot be redrawn well, save it in `simulation/images/`, draw it on the canvas with `drawImage`, and put the live parts exactly over it. A photo with buttons beside it is not a simulation.
5. Put a screenshot beside the original. Fix every missing part, wrong connection and wrong proportion, and compare again.

If the picture contradicts the theory, for example a reversed connection, build the correct version and tell the user. With several pictures, use the one that shows the whole apparatus for the layout and the others for detail.

Without an image, design the bench from the apparatus section of the theory.

## What must be on the screen

1. **Opening window**, if the experiment has more than one part: one card for each, saying what is measured and which graph results. Offer two or three parts when the theory supports them, such as another specimen or another variable.
2. **Control panel** on the left: operating conditions with their values and units, then *Record reading*, *Graph and result*, and *Reset*.
3. **Status banner**: what to do now, worked out from the state of the apparatus. Warnings appear here and say how to recover.
4. **Metric cards**: four to six live values with units.
5. **Toolbar** for the current stage: the parts to place, then the connections to make.
6. **The bench**, larger than everything else together.
7. **Graph window**: the student's readings, the observation table with a delete button on each row, PNG and CSV export, and the box where the result is entered and checked.

## What the bench must show

- **Real-looking parts.** Metal, glass and liquid have shading; vessels have a back, contents and a front; things stand on the bench with a shadow; instruments have a dial or lit display showing the live value; scales are graduated. A plain rectangle with a name on it is a placeholder, not a drawing.
- **Setting up.** Empty places appear as dashed outlines, the next one with a callout. Each part drops into place. Then the student makes the connections by dragging.
- **Motion from the model.** Whatever flows, rises, turns, heats or reacts is seen doing so, at a rate taken from the calculated state: electrons along the wires, gas bubbles from an electrode, liquid in a tube, a needle, a glow. When the state is zero, it stops.
- **Labels** on every part and terminal, clear of cables, tubes and each other in every state.

## The student does the experiment

A page of sliders with a graph is a calculator, and a row of "Confirm step" buttons is a slide show. Neither is accepted. Include setting up or connecting, operating, measuring, recording and concluding, all chosen from the real procedure.

**Mistakes have real consequences.** Let the student do it wrong, then show what would happen: a reversed meter reads negative, a short melts the fuse, an open valve leaks. Say how to recover. Block an action only when the real apparatus would.

**Nothing is given away.** The graph shows only readings the student has recorded. The fitted line or theoretical curve appears after the student has found the result.

**Progress follows the apparatus.** Work out the current step from the state ("circuit complete", "five readings stored"), not from clicks on Next.

## Model

- Use the equations, constants and ranges in `theory.md`.
- Compute the readings from the state. Do not switch on "is this step 4?".
- Add random scatter of about the instrument's accuracy, and round to its resolution.
- Handle zero, the ends of every range, and division by zero. `NaN`, `Infinity` and `-0.00` must never appear.
- State simplifications in the theory.

## Technology and page

- HTML, CSS and JavaScript only. No framework, build step, CDN or network request.
- It must work when `index.html` is opened directly from disk and inside a frame: plain `<script src="js/main.js"></script>`, no `type="module"`, `fetch()`, `localStorage` or pop-ups.
- Link files relative to `index.html`, with the exact letter case.
- White page background (`#ffffff`), light theme only. The page itself stays black, white and grey, so that colour belongs to the apparatus and carries meaning, such as red for positive.
- The whole experiment fits one screen at 1366 × 768. At 360 px wide the page does not scroll sideways; the bench scrolls inside its own panel. Touch works.
- Formulas use `<sub>` and `<sup>`; `Kit.text` understands both on the canvas.
- Every action on the canvas also has a button, list or slider, because a canvas cannot be used with a keyboard. Focus is visible. State is never shown by colour alone.

## Play-through

Open `simulation/index.html` in a real browser, with whatever browser tool you have, and:

1. Follow `procedure.md` step by step to the final result. Operate the controls as a student would; do not set variables from the console.
2. Calculate one reading by hand from the theory. The display must agree within the scatter.
3. Make the three likeliest mistakes. Each must show its consequence and be recoverable.
4. Try both ends of every control, press every button twice, and record with nothing connected.
5. Enter a wrong final answer, then the right one.
6. Reset. Everything must return to the start, and a second run must work.
7. Take screenshots at 1366 px of the empty bench, the running bench and the graph window, and one at 360 px. **Look at them** beside the example's: is any part a flat box, any text touching or clipped, any large area empty? With a user's image, compare against that too.
8. Read the console. It must hold no errors.

Fix what you find and start again from 1.
