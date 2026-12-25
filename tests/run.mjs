// Run with: node tests/run.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const skill = fileURLToPath(new URL("../skills/vlabs/", import.meta.url));
const name = "exp-verification-of-ohms-law";
const example = join(skill, "example", name);
const check = (...args) => {
  const run = spawnSync(process.execPath, [join(skill, "scripts/check.mjs"), ...args], { encoding: "utf8" });
  return { code: run.status, output: run.stdout + run.stderr };
};

// The example is the standard the skill points to, so it must pass.
const clean = check(example);
assert.equal(clean.code, 0, clean.output);

// Each defect, planted alone, must be caught.
const defects = [
  ["theory.md", (t) => t + "\nThe value is $V_{oc}$.\n", /LaTeX/],
  ["theory.md", (t) => t + "\nWater is H2O.\n", /formula without subscripts/],
  ["theory.md", (t) => t + "\nThe area is x^2.\n", /caret/],
  ["theory.md", (t) => t.replace("images/vi-graph.svg", "images/VI-graph.svg"), /VI-graph\.svg not found/],
  ["theory.md", (t) => t.replace("## 2. Principle", "A claim [9].\n\n## 2. Principle"), /cites \[9\]/],
  ["theory.md", (t) => t + "2. A second book. ISBN 1\n3. A third book. ISBN 2\n", /3 references, at most 2/],
  ["theory.md", (t) => t.replaceAll("[1]", ""), /reference 1 is never cited/],
  ["experiment-name.md", () => "## Another Name\n", /<title>/],
  ["pretest.json", (t) => t.replace("(Theory, Section 2.1)", "(Theory, Section 8)"), /Section 8, which does not exist/],
  ["pretest.json", (t) => t.replace(" (Theory, Section 2.1)", ""), /must end with/],
  ["posttest.json", (t) => t.replace('"correctAnswer": "c"', '"correctAnswer": "e"'), /not one of its answers/],
  ["simulation/css/bench.css", (t) => t.replace("background: #ffffff", "background: #111"), /must be white/],
  ["simulation/index.html", (t) => t.replace("css/bench.css", "bench.css"), /bench\.css not found/],
  ["simulation/index.html", (t) => t.replace("js/main.js", "https://cdn.example.com/x.js"), /from the network/],
  ["simulation/js/main.js", (t) => t + "\nconst = 1;\n", /syntax error/],
  ["simulation/js/apparatus.js", (t) => t.replace("Kit.stage(", "Object("), /nothing moves/],
  ["simulation/index.html", (t) => t.replace(/.*name="viewport".*/, ""), /to work on a phone/],
  ["simulation/css/bench.css", (t) => t.replaceAll("max-width", "min-width"), /no phone layout/],
  ["simulation/js/apparatus.js", (t) => t.replace(/Kit\.(metal|wood|glass|liquid|panel|gradient)\(/g, "Kit.box("), /apparatus is flat/],
];
for (const [file, change, expected] of defects) {
  const folder = mkdtempSync(join(tmpdir(), "vlabs-"));
  try {
    const copy = join(folder, name);
    cpSync(example, copy, { recursive: true });
    const before = readFileSync(join(copy, file), "utf8");
    const after = change(before);
    assert.notEqual(after, before, `the defect for ${expected} was not planted`);
    writeFileSync(join(copy, file), after);
    const result = check(copy);
    assert.equal(result.code, 1, `not caught: ${expected}`);
    assert.match(result.output, expected);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

// The 3D page is the 2D page with other scripts, and passes as an experiment's index.html.
const page = (file) => readFileSync(join(example, "simulation", file), "utf8");
const scripts = /  <script src=[\s\S]*(?=<\/body>)/;
assert.equal(page("index-3d.html").replace(scripts, ""), page("index.html").replace(scripts, ""), "index-3d.html differs from index.html");
const solid = mkdtempSync(join(tmpdir(), "vlabs-"));
try {
  const copy = join(solid, name), js = join(copy, "simulation/js");
  cpSync(example, copy, { recursive: true });
  cpSync(join(copy, "simulation/index-3d.html"), join(copy, "simulation/index.html"));
  rmSync(join(js, "apparatus.js"));
  assert.equal(check(copy).code, 0, check(copy).output);
} finally {
  rmSync(solid, { recursive: true, force: true });
}

// A theory that used no book needs no references.
const folder = mkdtempSync(join(tmpdir(), "vlabs-"));
try {
  const copy = join(folder, name);
  cpSync(example, copy, { recursive: true });
  const file = join(copy, "theory.md");
  writeFileSync(file, readFileSync(file, "utf8").split("## 7.")[0].replaceAll(" [1]", ""));
  assert.equal(check(copy).code, 0, check(copy).output);
} finally {
  rmSync(folder, { recursive: true, force: true });
}

// Overlap: a copied theory fails, an unrelated text passes.
assert.match(check(example, "--against", join(example, "theory.md")).output, /ERROR .*limit 3%/);
assert.equal(check(example, "--against", join(example, "procedure.md")).code, 0);

// The example's circuit model against hand calculation.
const physics = vm.createContext({});
vm.runInContext(readFileSync(join(example, "simulation/js/physics.js"), "utf8"), physics);
const near = (value, expected) => assert.ok(Math.abs(value - expected) <= 1e-3 * Math.max(1, Math.abs(expected)), `${value} is not ${expected}`);
const wires = [["S+", "K1"], ["K2", "A+"], ["A-", "R1"], ["R2", "S-"], ["V+", "R1"], ["V-", "R2"]];
const setting = { volts: 10, keyClosed: true, fuseGood: true, resistance: 99 };
const solve = (w, s = {}) => physics.solveCircuit(w, { ...setting, ...s });
near(solve(wires).ammeter, 0.1); // 10 V / (99 + 0.5 + 0.5) Ω
near(solve(wires).voltmeter, 9.9);
near(solve(wires, { keyClosed: false }).ammeter, 0);
near(solve([["S+", "A+"], ["A-", "S-"]]).ammeter, 10); // ammeter across the supply
near(solve([["S+", "V-"], ["S-", "V+"]]).voltmeter, -10); // reversed voltmeter
near(solve([]).voltmeter, 0);
for (const amps of solve(wires).wires.slice(0, 4)) near(Math.abs(amps), 0.1); // the loop's wires carry the loop's current
near(solve(wires).specimen, 0.1);
near(physics.wireResistance(1e-6, 0.5, 1e-4), 63.66); // ρL / A by hand
assert.equal(physics.isWiredCorrectly(wires, 99), true);
assert.equal(physics.isWiredCorrectly(wires.slice(0, 5), 99), false);

// Every agent's plugin file names the same plugin and version.
const manifest = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));
const { version } = manifest(".claude-plugin/plugin.json");
for (const file of [".codex-plugin/plugin.json", ".cursor-plugin/plugin.json", ".antigravity-plugin/plugin.json", "gemini-extension.json"]) {
  assert.deepEqual([manifest(file).name, manifest(file).version], ["vlabs", version], file);
}
for (const file of [".claude-plugin/marketplace.json", ".github/plugin/marketplace.json"]) assert.equal(manifest(file).plugins[0].version, version, file);
assert.equal(manifest(".agents/plugins/marketplace.json").plugins[0].name, "vlabs");

console.log(`PASS: example in 2D and 3D, ${defects.length} planted defects, overlap, circuit model, plugin files`);
