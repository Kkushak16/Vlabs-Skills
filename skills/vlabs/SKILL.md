---
name: vlabs
description: Use when the user types /vlabs or asks to create, complete, expand or fix a Virtual Labs (vlab.co.in, vlabs.ac.in) experiment, including its aim, theory, procedure, pretest, posttest or interactive simulation, or when working in an exp-* folder that holds theory.md, pretest.json and simulation/.
license: MIT
---

# Virtual Labs experiment builder

Build one complete experiment: researched content first, then a simulation in which the student does the experiment by hand. The work is finished when the checker passes **and** you have played the simulation from start to finish in a browser.

`SKILL_DIR` below means the folder that contains this file. The skill works in any agent: use whatever tools yours has for searching the web, editing files, running commands and opening a browser.

## Output

Keep these names exactly; the Virtual Labs build looks for them.

```
exp-<experiment-name-in-kebab-case>/
  experiment-name.md   one heading: the experiment's name
  aim.md
  theory.md
  procedure.md
  pretest.json
  posttest.json
  images/              the pictures shown in the theory and procedure
  simulation/
    index.html
    css/bench.css      copied from the example
    js/kit.js          copied from the example
    js/physics.js      js/apparatus.js      js/main.js
    images/            only if the simulation uses pictures
```

Do not create `references.md` or `contributors.md`; a reference goes at the end of `theory.md`. If the folder already has these files, leave them as they are.

If the repository follows the official template, the same files live in `experiment/`. If the lab has a README table of experiments, add or update the row.

`SKILL_DIR/example/exp-verification-of-ohms-law/` is a finished experiment that passes every check. Look at it before you write your first one. Match its standard, and reuse its `css/bench.css` and `js/kit.js`. Do not copy its text or apparatus.

## Workflow

Track the seven steps as a task list. Do not start a step until the one before it is done.

### 1. Intake

Read the target folder, everything the user has sent, and one finished experiment beside it. Then ask for what is still missing, **in one message**. Never ask for something you already have:

| Ask | Only if |
|---|---|
| "What is the exact name of the experiment, and which lab is it for?" | the message and the folder do not say |
| "Do you have a photo or diagram of the apparatus? I will turn it into the simulation." | no image was attached, linked or found in the folder |
| "Describe your simulation, or say *make it on your own*." | the user has not described it or said so |

Add one line: they may also send a theory, manual, book or link to work from.

Use plain words: the user may be a student who has never used an AI agent. **If nothing in the table is missing, ask nothing and start.** "Make it on your own" answers both the image and the description: design the simulation and draw the images yourself, and do not ask again. Everything else has a default: research it, and state what you assumed.

An image the user gave is the design of the simulation. `rules/simulation.md` says how to build from it.

If a file already holds the user's own text, that text is source material. Expand and correct it; never throw it away silently.

### 2. Research

Read `SKILL_DIR/rules/content.md` now. Then:

- Go to the sources the user named first. After that search the web: textbooks, university lab manuals, standards, papers, manufacturer data sheets.
- Look for the same experiment on [vlab.co.in](https://www.vlab.co.in/) (Broad Areas, then the discipline, then the lab) and with a web search for `"<topic>" site:vlabs.ac.in`. Save the theory text of each match to a temporary `.txt` file outside the experiment folder, for the overlap check in step 7.
- Check every claim, constant and equation against two independent sources, **including the ones the user gave you**. Keep a list of what you corrected.

### 3. Content

Write in this order: `experiment-name.md`, `aim.md`, `theory.md`, `procedure.md`. Follow `rules/content.md`.

### 4. Images

Put the user's images in `images/` under descriptive names. Draw what is missing as SVG. The theory needs at least one figure. Open each image and look at it before you use it.

### 5. Quizzes

Write `pretest.json` and `posttest.json` from the finished `theory.md`, not from memory. Every correct explanation ends with `(Theory, Section N)`, naming the section that contains the answer. If no section does, change the question or add the material to the theory.

### 6. Simulation

Read `SKILL_DIR/rules/simulation.md` now, then build. The order of authority is: the user's image and description, then `procedure.md`, then the theory. The equations and constants in the code are the ones in `theory.md`.

### 7. Verify, and repeat until clean

```bash
node SKILL_DIR/scripts/check.mjs <experiment-folder> --against <other-lab.txt>
```

Leave out `--against` if no other lab has the experiment. Add `--latex` only if the lab's build turns on `LaTeXinMD`.

Then do the play-through in `rules/simulation.md`. Fix every error, and run **both** again after the last fix. Keep going until both are clean. Stop early only for something the user alone can supply, and say exactly what that is.

If Node or a browser is not available, do the same checks by reading the files, and tell the user which checks did not run.

## Hand-over

Tell the user, briefly:

- the folder, and how to open the simulation;
- the checker's result line and what you did in the play-through;
- claims in their material you corrected, each with its source;
- assumptions you made, and anything still needed from them.

Do not commit or push unless they ask.

## Do not finish while any of these is true

| Thought | What to do |
|---|---|
| "The checker passes, so the simulation works." | The checker does not run it. Play it through. |
| "The user's theory is from their teacher, so it is right." | Check it against two sources anyway. |
| "The step has a Confirm button, so it is interactive." | The student must operate the apparatus. Read `rules/simulation.md` again. |
| "It works, the drawing can stay simple." | Put your screenshot beside the example's. Flat boxes and still pictures are not finished. |
| "The user's image is just for reference." | It is the design. Compare your bench with it part by part. |
| "This reference probably exists." | Open it. Leave it out if you cannot. |
| "The question is about the topic, so it matches the theory." | The answer must be written in a numbered section. |
| "I changed a few words from the other lab's page." | Write from your own notes with your own structure and example. |
