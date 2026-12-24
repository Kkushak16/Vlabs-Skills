# Vlabs-Skills

A skill for AI coding agents that builds complete [Virtual Labs](https://www.vlab.co.in/) experiments. Type `/vlabs`, name an experiment, and the agent researches the theory, writes the procedure and quizzes, and builds a simulation in which the student does the experiment by hand.

![Example simulation: a wired circuit with live meters, five recorded readings and their V–I graph](docs/example-simulation.png)

*The [example experiment](skills/vlabs/example/exp-verification-of-ohms-law/) in this repository. The student wires the circuit, and wrong wiring gives wrong readings, a melted fuse or a tripped supply.*

## What you get

```
exp-<experiment-name>/
  experiment-name.md   aim.md   theory.md   procedure.md
  pretest.json   posttest.json   references.md   contributors.md
  images/
  simulation/
    index.html   css/   js/
```

This is the content layout of the official [ph3-exp-template](https://github.com/virtual-labs/ph3-exp-template).

## Install

### Claude Code

Run these inside Claude Code:

```
/plugin marketplace add Kkushak16/Vlabs-Skills
/plugin install vlabs@vlabs-skills
```

Start a new session, then type `/vlabs`. If another plugin uses the same name, type `/vlabs:vlabs`.

### Cursor, Codex, Gemini CLI, GitHub Copilot and other agents

With [Node.js](https://nodejs.org/) installed, run this in your lab folder and choose your agent from the list:

```bash
npx skills add Kkushak16/Vlabs-Skills
```

Add `-g` to install it for all your projects.

### By hand

Copy the whole `skills/vlabs` folder, not only `SKILL.md`, into your agent's skills folder. For Claude Code that is `.claude/skills/vlabs` in the project, or `~/.claude/skills/vlabs` for all projects.

If your agent does not support slash commands, write: "Use the vlabs skill to build an experiment on ...".

### What you need

- An agent that can search the web and edit files.
- [Node.js 18 or later](https://nodejs.org/), for the checker.
- A browser tool for the agent, such as Chrome DevTools MCP or Playwright, so that it can test the simulation. Without one, the agent tells you which tests it did not run.

## Use

Open your lab folder in the agent and type:

```
/vlabs Create the experiment "Determination of g using a simple pendulum"
for our Mechanics lab. Use the attached manual for the theory.
The student should measure the length, release the bob and use a stopwatch.
The apparatus photos are in D:\photos\pendulum.
```

The agent asks once for anything that is missing.

### What to provide

| You provide | Needed? | If you leave it out |
|---|---|---|
| Exact experiment name | Yes | The agent asks |
| Images of the apparatus | Yes, or say "make it on your own" | The agent asks, then draws them |
| Lab or course name | Helpful | The agent chooses the level and tells you |
| Theory, lab manual, book pages or links | Helpful | The agent researches the topic from the start |
| How the simulation should work | Helpful | It is designed from the procedure and theory |
| Ranges, constants or sample readings from your real apparatus | Helpful | Typical published values are used |
| Names for the contributors page | Helpful | It is left for you to fill in |

More examples:

```
/vlabs Complete exp-stirling-engine-part-1. Make the images on your own.
/vlabs Check and expand the theory in exp-hydrogen-storage-and-utilization.
/vlabs The simulation in exp-titration is only sliders. Make it hands-on.
```

## How it works

1. **Intake.** Reads your folder and asks for what is missing.
2. **Research.** Uses your sources first, then the web. It checks every claim against two sources, including claims in your own material, and looks for the same experiment in other labs.
3. **Content.** Writes the theory in original words with numbered sections and references.
4. **Images.** Uses yours, and draws the rest.
5. **Quizzes.** Every answer names the theory section that contains it.
6. **Simulation.** HTML, CSS and JavaScript only, on a white background, working offline. The student connects, sets, measures, records and calculates.
7. **Verify.** Runs the checker, plays the simulation through, fixes what it finds, and repeats until both are clean.

## The checker

You can run it on any experiment, including ones made without this skill:

```bash
node skills/vlabs/scripts/check.mjs path/to/exp-folder
```

It reports missing or stub files, formulas that would appear as raw symbols (`H_2O`, `$V_{oc}$`), missing images, quiz errors, answers with no theory section, uncited references, broken or online links in the simulation, JavaScript syntax errors and a background that is not white.

| Option | Use |
|---|---|
| `--against other-lab.txt` | Fails if more than 3% of the theory's eight-word phrases also occur in that text |
| `--latex` | Allows LaTeX. Use it only if your lab's build has `LaTeXinMD` turned on |

The checker cannot judge whether the physics is right or whether the simulation is good. **Have a teacher or subject expert review every experiment before it is published.**

## Contributing

The rules are in [`content.md`](skills/vlabs/references/content.md) and [`simulation.md`](skills/vlabs/references/simulation.md). After a change, run:

```bash
node tests/run.mjs
```

It checks the example, plants 13 defects to confirm that the checker finds them, and tests the example's circuit model against hand calculation.

## License

[MIT](LICENSE). This is an independent project and is not affiliated with the Virtual Labs project of the Ministry of Education, Government of India.
