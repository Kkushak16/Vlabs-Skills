# Simulation rules

## Technology

- HTML, CSS and JavaScript only. No framework, build step, CDN or network request: the page must work offline.
- It must also work when `index.html` is opened directly from disk, so use plain `<script src="js/main.js"></script>`, not `type="module"` or `fetch()`.
- It runs inside a frame on the Virtual Labs page. Do not rely on `localStorage`, pop-ups or full screen.
- Link files relative to `index.html` (`css/main.css`, not `main.css`), with the exact letter case.

## The student does the experiment

The student handles the apparatus, and the apparatus answers. A page of sliders with a graph is a calculator, and a row of "Confirm step" buttons is a slide show. Neither is accepted.

Build at least three of these, chosen from the real procedure:

- connect or assemble: join terminals, place a sample, fit a tube;
- set: turn a knob, open a valve, add mass, change a source;
- operate: close a key, start a pump, ignite, stir, wait for a steady state;
- measure: read a dial, scale, meniscus or display;
- record: decide when to take a reading and store it;
- conclude: calculate the result from the readings, enter it, and have it checked.

**Mistakes have real consequences.** Let the student do it wrong, then show what would happen: a reversed meter reads negative, a short blows the fuse, an open valve leaks. Say how to recover. Block an action only when the real apparatus would.

**Nothing is given away.** The graph shows only readings the student has recorded. Do not draw the finished curve, the peak or the answer in advance.

**Progress follows the apparatus.** Work out the current step from the state ("circuit complete", "five readings stored"), not from clicks on Next. Tell the student what to do now, and leave them to find where.

## Model

- Use the equations, constants and ranges in `theory.md`. Put the calculation in functions that do not touch the page, so they can be tested alone.
- Compute the readings from the state. Do not switch on "is this step 4?".
- Add small random scatter of about the instrument's accuracy, and round to its resolution. The same settings must not give identical readings for ever.
- Handle zero, the ends of every range, and division by zero. `NaN`, `Infinity` and `-0.00` must never appear.
- Simplifications are fine. State them in the theory.

## Page

- White page background (`#ffffff`), dark text, light theme only.
- One screen at 1366 × 768 if possible: the apparatus largest, then the controls, the observation table and the graph. No page title banner; the host page has one.
- Draw the apparatus as inline SVG, or use the user's pictures with the moving parts over them. Label every part. Labels must not touch wires, tubes or each other.
- Values carry units. Formulas use `<sub>` and `<sup>`, or `<tspan>` inside SVG.
- The observation table allows deleting a bad reading. There is one Reset control for the whole experiment.
- At 360 px wide the page does not scroll sideways (a wide apparatus may scroll inside its own panel). Touch works.
- Every action is possible with the keyboard, focus is visible, and status messages use `aria-live="polite"`. Do not signal state by colour alone. Respect `prefers-reduced-motion`.
- One accent colour. Colour otherwise carries meaning, such as red for positive. No gradients or effects for decoration.

## Pictures

Ask the user for photos or drawings of the apparatus before you build. If they say to make it yourself, draw it from the apparatus section of the theory.

## Play-through

Open `simulation/index.html` in a real browser, with whatever browser tool you have, and:

1. Follow `procedure.md` step by step to the final result. Operate the controls as a student would; do not set variables from the console.
2. Calculate one reading by hand from the theory. The display must agree within the scatter.
3. Make the three likeliest mistakes. Each must show its consequence and be recoverable.
4. Try both ends of every control, press every button twice, and record with nothing connected.
5. Enter a wrong final answer, then the right one.
6. Reset. Everything must return to the start, and a second run must work.
7. Look at screenshots at 1366 px and 360 px wide: overlaps, clipped text, sideways scroll, white background.
8. Read the console. It must hold no errors.

Fix what you find and start again from 1.
