# Vlabs-Skills

A skill for AI coding agents that builds complete [Virtual Labs](https://www.vlab.co.in/) experiments. Type `/vlabs`, name an experiment, and the agent researches the theory, writes the procedure and quizzes, and builds a simulation in which the student does the experiment by hand.

![Example simulation: a laboratory bench with a DC supply, plug key, ammeter, voltmeter and nichrome wire, joined by cables with electrons moving along them](docs/example-simulation.png)

![The same experiment in 3D: an isometric bench with the supply, key, meters and wire, joined by cables](docs/example-simulation-3d.png)

*The [example experiment](skills/vlabs/example/exp-verification-of-ohms-law/) in this repository, in 2D and in 3D. The student sets up the bench and wires the circuit, and wrong wiring gives wrong readings, a melted fuse or a tripped supply.*

It works in **Antigravity, Codex, GitHub Copilot, Cursor, Gemini CLI, Claude Code** and any other agent that supports [Agent Skills](https://agentskills.io/).

## Install

**1.** Install [Node.js 18 or later](https://nodejs.org/).

**2.** Open a terminal in your lab folder and run this one command. It installs the skill for all six agents:

```bash
npx skills add Kkushak16/Vlabs-Skills -s vlabs -a antigravity codex github-copilot cursor gemini-cli claude-code -y
```

**3.** Open the same folder in your agent, start a new chat, and call the skill:

| Agent | Type this |
|---|---|
| Antigravity | `/vlabs` and your request |
| GitHub Copilot (VS Code, Agent mode) | `/vlabs` and your request |
| Cursor | `/vlabs` and your request |
| Claude Code | `/vlabs` and your request |
| Codex | `$vlabs` and your request |
| Gemini CLI | "Use the vlabs skill to ..." |

"Use the vlabs skill to ..." works in every agent if the short command does not appear.

### Install as a plugin instead

This installs the skill for all your projects. Use the lines for your agent, or the command above, not both.

**Antigravity**
```bash
agy plugin install https://github.com/Kkushak16/Vlabs-Skills
```

**Codex**
```bash
codex plugin marketplace add Kkushak16/Vlabs-Skills
codex plugin add vlabs@vlabs-skills
```

**GitHub Copilot CLI**
```bash
copilot plugin marketplace add Kkushak16/Vlabs-Skills
copilot plugin install vlabs@vlabs-skills
```

**Gemini CLI**
```bash
gemini extensions install https://github.com/Kkushak16/Vlabs-Skills
```

**Claude Code**
```
/plugin marketplace add Kkushak16/Vlabs-Skills
/plugin install vlabs@vlabs-skills
```

**Cursor and Copilot in VS Code:** use the `npx` command above.

To update later, run `npx skills update vlabs`.

<details>
<summary>Other ways to install</summary>

**Another agent:** run `npx skills add Kkushak16/Vlabs-Skills` and choose it from the list.

**Without the installer:** download this repository and copy the whole `skills/vlabs` folder, not only `SKILL.md`, into your lab folder:

- Antigravity, Codex, Copilot, Cursor and Gemini CLI: `.agents/skills/vlabs`
- Claude Code: `.claude/skills/vlabs`

**An agent without skills support:** put the `skills/vlabs` folder in your lab folder and write: "Read skills/vlabs/SKILL.md and follow it to build an experiment on ...".

</details>

Your agent must be able to search the web and edit files. If it can also control a browser, it tests the simulation itself; if not, it tells you what to test by hand.

## What you get

```
exp-<experiment-name>/
  experiment-name.md   aim.md   theory.md   procedure.md
  pretest.json   posttest.json
  images/              pictures shown in the theory and procedure
  simulation/
    index.html   css/   js/
```

If a book was used, the reference is at the end of `theory.md`, one or two at most. There is no separate references or contributors file. The official [Virtual Labs template](https://github.com/virtual-labs/ph3-exp-template) does have `references.md` and `contributors.md`, so add them before publishing if your institute asks for them.

## Use

The shortest request is enough:

```
/vlabs Simple pendulum. Make it on your own.
```

The more you give, the closer the result is to your real lab:

```
/vlabs Create the experiment "Determination of g using a simple pendulum"
for our Mechanics lab. Use the attached manual for the theory.
The student should measure the length, release the bob and use a stopwatch.
The apparatus photos are in D:\photos\pendulum.
```

The agent asks up to three questions, once, and skips any you have already answered:

1. Do you have a photo or diagram of the apparatus?
2. Describe your simulation, or say "make it on your own".
3. 2D or 3D?

**Have a photo or diagram of the apparatus?** Attach it, or give its path. The agent rebuilds that picture as the simulation: the same parts in the same places, working. **No photo?** It searches the web for pictures of the real apparatus and builds from those.

```
/vlabs Make the experiment in this diagram: D:\photos\electrolyser.png
```

### What to provide

| You provide | Needed? | If you leave it out |
|---|---|---|
| Exact experiment name | Yes | The agent asks |
| Photo or diagram of the apparatus, which becomes the simulation | Helpful | The agent asks once, then finds reference photos on the web |
| 2D or 3D | Yes | The agent asks |
| Lab or course name | Helpful | The agent chooses the level and tells you |
| Theory, lab manual, book pages or links | Helpful | The agent researches the topic from the start |
| How the simulation should work | Helpful | It is designed from the procedure and theory |
| Ranges, constants or sample readings from your real apparatus | Helpful | Typical published values are used |

More examples (in Codex, write `$vlabs`):

```
/vlabs Complete exp-stirling-engine-part-1. Make the images on your own.
/vlabs Check and expand the theory in exp-hydrogen-storage-and-utilization.
/vlabs The simulation in exp-titration is only sliders. Make it hands-on.
```

## How it works

1. **Intake.** Reads your folder and asks for what is missing.
2. **Research.** Uses your sources first, then the web. It checks every claim against two sources, including claims in your own material, and looks for the same experiment in other labs.
3. **Content.** Writes the theory in original words with numbered sections, and one or two references if a book was used.
4. **Images.** Uses yours, and draws the rest.
5. **Quizzes.** Every answer names the theory section that contains it.
6. **Simulation.** HTML, CSS and JavaScript only, on a white background, working offline. A realistic, animated bench that the student sets up, connects and runs, with live meters, a graph window, and CSV and PNG export. In 2D, or in 3D with an isometric view that turns. Zoom in to read any instrument. It works on phones, tablets and large screens.
7. **Verify.** Runs the checker, plays the simulation through on a laptop and a phone size, checks a 3D bench for parts that collide or flicker, fixes what it finds, and repeats until both are clean.

## The checker

You can run it on any experiment, including ones made without this skill:

```bash
node skills/vlabs/scripts/check.mjs path/to/exp-folder
```

It reports missing or stub files, formulas that would appear as raw symbols (`H_2O`, `$V_{oc}$`), missing images, quiz errors, answers with no theory section, more than two references, unused images, broken or online links in the simulation, JavaScript syntax errors, a simulation with no motion, only flat shapes or no phone layout, and a background that is not white.

| Option | Use |
|---|---|
| `--against other-lab.txt` | Fails if more than 3% of the theory's eight-word phrases also occur in that text |
| `--latex` | Allows LaTeX. Use it only if your lab's build has `LaTeXinMD` turned on |

The checker cannot judge whether the physics is right or whether the simulation is good. **Have a teacher or subject expert review every experiment before it is published.**

## Which file is for which agent

All agents use the same skill, [`skills/vlabs`](skills/vlabs/). The other files only tell each agent where to find it.

| Agent | File |
|---|---|
| Antigravity | `.antigravity-plugin/plugin.json` |
| Codex | `.codex-plugin/plugin.json`, `.agents/plugins/marketplace.json` |
| GitHub Copilot | `.github/plugin/marketplace.json` |
| Cursor | `.cursor-plugin/plugin.json` |
| Gemini CLI | `gemini-extension.json` |
| Claude Code | `.claude-plugin/` |
| Any other agent that opens this repository | `AGENTS.md` |

## Contributing

The rules are in [`content.md`](skills/vlabs/rules/content.md), [`simulation.md`](skills/vlabs/rules/simulation.md) and [`simulation-3d.md`](skills/vlabs/rules/simulation-3d.md). For a release, raise the version in every plugin file; the test fails if they differ. After a change, run:

```bash
node tests/run.mjs
```

It checks the example, plants 19 defects to confirm that the checker finds them, and tests the example's circuit model against hand calculation.

## License

[MIT](LICENSE). The 3D simulations include [three.js](https://threejs.org/), also under the MIT License. This is an independent project and is not affiliated with the Virtual Labs project of the Ministry of Education, Government of India.
