#!/usr/bin/env node
// Checks one Virtual Labs experiment folder. Needs Node 18+, no packages.
// Usage: node check.mjs <experiment-folder> [--latex] [--against other-lab.txt]...
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";

const argv = process.argv.slice(2);
const against = [];
let latex = false;
let target;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--latex") latex = true;
  else if (argv[i] === "--against") against.push(argv[++i]);
  else target = argv[i];
}
if (!target || !existsSync(target) || against.some((f) => !f || !existsSync(f))) {
  console.error("Usage: node check.mjs <experiment-folder> [--latex] [--against other-lab.txt]...");
  process.exit(2);
}

const root = resolve(target);
const errors = [];
const warnings = [];
const error = (file, message) => errors.push(`${file}: ${message}`);
const warn = (file, message) => warnings.push(`${file}: ${message}`);
const has = (file) => existsSync(join(root, file));
const read = (file) => (has(file) ? readFileSync(join(root, file), "utf8") : "");
const squash = (text) => text.toLowerCase().replace(/&amp;|&/g, "and").replace(/[^a-z0-9]/g, "");

// Windows ignores case in paths; the Linux server that hosts the lab does not.
function existsExactly(path) {
  const parts = relative(root, path).split(/[\\/]/);
  let dir = root;
  for (const part of parts) {
    if (part === "..") { dir = dirname(dir); continue; }
    if (!existsSync(dir) || !statSync(dir).isDirectory() || !readdirSync(dir).includes(part)) return false;
    dir = join(dir, part);
  }
  return true;
}

function filesUnder(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)]);
}

// ---------- 1. Files ----------
const minimumWords = {
  "experiment-name.md": 1, "aim.md": 8, "theory.md": 400,
  "procedure.md": 80,
};
for (const [file, minimum] of Object.entries(minimumWords)) {
  if (!has(file)) { error(file, "missing"); continue; }
  const words = read(file).replace(/^#.*$/gm, file === "experiment-name.md" ? "$&" : "").match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.length < minimum) error(file, `still a stub (${words.length} words, expected at least ${minimum})`);
}

// ---------- 2. Name ----------
const name = read("experiment-name.md").replace(/^#+\s*/, "").trim();
const indexHtml = read("simulation/index.html");
if (name) {
  if (name.includes("\n")) error("experiment-name.md", "must hold one heading line and nothing else");
  const title = indexHtml.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? "";
  if (indexHtml && !squash(title).startsWith(squash(name))) error("simulation/index.html", `<title> is "${title.trim()}" but the experiment is "${name}"`);
  const folder = basename(root);
  if (folder !== "experiment" && squash(folder.replace(/^exp-/, "")) !== squash(name)) warn("experiment-name.md", `"${name}" does not match the folder name "${folder}"`);
}

// ---------- 3. Readable notation ----------
const plain = "write it with <sub>/<sup> or Unicode (H₂O, V<sub>oc</sub>, 10⁻³)";
const notation = [
  [/\bÃ.|â[€†‚ˆ]|Â[°·±²³µ]|\uFFFD/, "broken characters; save the file as UTF-8"],
  [/\b(?:H2O2?|H2SO4|CO2|O2|N2|H2|NH3|CH4|HNO3|KMnO4|CaCO3|Na2CO3|CuSO4|SiO2|Al2O3|TiO2)\b/, `formula without subscripts; ${plain}`],
];
const markup = [
  [/\$[^$\n]+\$|\$\$|\\\(|\\\[/, `LaTeX prints as raw symbols unless the lab enables LaTeXinMD; ${plain}`],
  [/\\(?:frac|text|mathrm|cdot|times|sqrt|Delta|eta|alpha|left|right)\b/, `LaTeX command; ${plain}`],
  [/(?<![\w./-])[A-Za-zΑ-Ωα-ω]{1,2}_\{?[A-Za-z0-9]+/, `raw underscore subscript; ${plain}`],
  [/[A-Za-z0-9)]\^[({]?[-+−]?[A-Za-z0-9]/, `raw caret superscript; ${plain}`],
];
function checkNotation(file, text) {
  text = text.replace(/https?:\/\/\S+/g, "").replace(/\]\([^)]*\)/g, "]");
  if (/^```[^\n]*\n[^`]*\$\$/m.test(text)) error(file, "LaTeX inside a code fence always prints as raw symbols; remove the fence");
  text = text.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  if (latex) text = text.replace(/\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g, "");
  for (const [pattern, message] of latex ? notation : [...notation, ...markup]) {
    const match = text.match(pattern);
    if (!match) continue;
    error(file, `"${match[0].slice(0, 40).replace(/\n/g, " ")}": ${message}`);
    if (pattern === markup[0][0]) break; // the other markup patterns would repeat the same LaTeX
  }
}
for (const file of ["experiment-name.md", "aim.md", "theory.md", "procedure.md"]) checkNotation(file, read(file));

// ---------- 4. Images ----------
const linked = new Set();
for (const file of ["aim.md", "theory.md", "procedure.md"]) {
  const images = [...read(file).matchAll(/!\[([^\]]*)\]\(<?([^)>]+?)>?(?:\s+"[^"]*")?\)/g)];
  if (file === "theory.md" && !images.length) error(file, "has no image; add at least one labelled figure");
  for (const [, alt, source] of images) {
    linked.add(resolve(root, decodeURI(source)));
    if (!alt.trim()) error(file, `image ${source} has no alt text`);
    if (/^https?:/.test(source)) error(file, `image ${source} is hotlinked; save it in images/`);
    else if (!existsExactly(join(root, decodeURI(source)))) error(file, `image ${source} not found (names are case-sensitive)`);
  }
}

for (const image of filesUnder(join(root, "images"))) {
  if (!linked.has(image) && !image.endsWith(".gitkeep")) warn(`images/${basename(image)}`, "not shown in the theory, procedure or aim; link it or remove it");
}

// ---------- 5. Theory and its references ----------
const theory = read("theory.md");
const sections = new Set([...theory.matchAll(/^#{2,4}\s+(\d+(?:\.\d+)*)/gm)].map((m) => m[1]));
if (theory && !sections.size) error("theory.md", "headings are not numbered (use ## 1. Title, ### 1.1 Title)");
// References are optional and live in the last section of the theory: "## N. References".
const [body, referenceList = ""] = theory.split(/^#{2,3}\s+(?:\d+\.?\s+)?references?\s*$/im);
const references = [...referenceList.matchAll(/^\s*(\d+)\.\s+(\S.*)$/gm)];
if (referenceList && !references.length) error("theory.md", "the References section lists nothing; add the source or remove the section");
if (references.length > 2) error("theory.md", `${references.length} references, at most 2 allowed; keep the ones the theory relies on most`);
const cited = new Set([...body.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\](?!\()/g)].flatMap((m) => m[1].split(/\s*,\s*/)));
for (const [, number, source] of references) {
  if (!cited.has(number)) error("theory.md", `reference ${number} is never cited; put [${number}] after what was taken from it`);
  if (!/https?:\/\/|doi|isbn/i.test(source)) warn("theory.md", `reference ${number} has no link, DOI or ISBN`);
}
for (const number of cited) if (!references.some((m) => m[1] === number)) error("theory.md", `cites [${number}], which its References section does not list`);

// ---------- 6. Quizzes ----------
const seen = new Map();
for (const file of ["pretest.json", "posttest.json"]) {
  if (!has(file)) { error(file, "missing"); continue; }
  let quiz;
  try { quiz = JSON.parse(read(file)); } catch (problem) { error(file, `invalid JSON: ${problem.message}`); continue; }
  if (quiz.version !== 2) error(file, '"version" must be 2.0');
  const questions = Array.isArray(quiz.questions) ? quiz.questions : [];
  if (questions.length < 5) error(file, `${questions.length} questions, expected at least 5`);
  const letters = {};
  const untraced = [];
  questions.forEach((item, index) => {
    const label = `question ${index + 1}`;
    const answers = item.answers ?? {};
    const explanations = item.explanations ?? {};
    const keys = Object.keys(answers);
    if (!item.question?.trim()) { error(file, `${label} is empty`); return; }
    if (keys.length < 2 || keys.some((key) => !String(answers[key]).trim())) error(file, `${label} has empty answers`);
    if (new Set(keys.map((key) => String(answers[key]).trim())).size < keys.length) error(file, `${label} repeats an answer`);
    if (!keys.includes(item.correctAnswer)) error(file, `${label}: correctAnswer "${item.correctAnswer}" is not one of its answers`);
    if (keys.some((key) => !explanations[key]?.trim())) error(file, `${label} needs an explanation for every answer`);
    if (!["beginner", "intermediate", "advanced"].includes(item.difficulty)) error(file, `${label}: difficulty must be beginner, intermediate or advanced`);
    const section = explanations[item.correctAnswer]?.match(/Theory, Section (\d+(?:\.\d+)*)/)?.[1];
    if (!section) untraced.push(index + 1);
    else if (!sections.has(section)) error(file, `${label} points to Theory, Section ${section}, which does not exist`);
    if (seen.has(squash(item.question))) error(file, `${label} repeats ${seen.get(squash(item.question))}`);
    seen.set(squash(item.question), `${file} ${label}`);
    letters[item.correctAnswer] = (letters[item.correctAnswer] ?? 0) + 1;
  });
  if (untraced.length) error(file, `question ${untraced.join(", ")}: the correct explanation must end with "(Theory, Section N)"`);
  if (questions.length >= 5 && Math.max(...Object.values(letters)) > questions.length * 0.5) warn(file, `one letter is correct in more than half the questions (${JSON.stringify(letters)})`);
  checkNotation(file, questions.flatMap((q) => [q.question, ...Object.values(q.answers ?? {}), ...Object.values(q.explanations ?? {})]).join("\n"));
}

// ---------- 7. Simulation ----------
const simulation = join(root, "simulation");
if (!indexHtml) error("simulation/index.html", "missing");
else {
  const files = filesUnder(simulation);
  const code = { html: "", css: "", js: "" };
  let ownCode = ""; // without the copied kit, which has motion and shading whether used or not, and without scripts the page never loads
  for (const file of files) {
    const extension = file.split(".").pop().toLowerCase();
    const label = relative(root, file).replace(/\\/g, "/");
    if (extension in code) {
      const text = readFileSync(file, "utf8") + "\n";
      code[extension] += text;
      if (!["kit.js", "kit3d.js", "three.min.js", "bench.css"].includes(basename(file)) && (extension !== "js" || indexHtml.includes(basename(file)))) ownCode += text;
    } else if (!/^(png|jpe?g|svg|webp|gif|mp3|wav|woff2?|gitkeep|md)$/.test(extension)) error(label, "only HTML, CSS, JS and media files belong in simulation/");
    if (extension === "js") {
      const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
      if (result.status) error(label, `syntax error: ${result.stderr.match(/\w*Error: .*/)?.[0] ?? "does not parse"}`);
    }
  }
  for (const [, link] of indexHtml.matchAll(/<(?:script|link|img|image|source)\b[^>]*?\b(?:src|href)="([^"#]+)"/gi)) {
    if (/^(https?:)?\/\//.test(link)) error("simulation/index.html", `loads ${link} from the network; keep a local copy or remove it`);
    else if (!link.startsWith("data:") && !existsExactly(join(simulation, link.split("?")[0]))) error("simulation/index.html", `${link} not found (names are case-sensitive)`);
  }
  const css = code.css + (code.html.match(/<style[\s\S]*?<\/style>/gi) ?? []).join("\n");
  const variables = Object.fromEntries([...css.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)].reverse().map((m) => [m[1], m[2].trim()]));
  let background = [...css.matchAll(/(?:^|[},\s])body\s*(?:,[^{]*)?\{([^}]*)\}/g)].map((m) => m[1].match(/background(?:-color)?\s*:\s*([^;]+)/)?.[1].trim()).filter(Boolean).pop();
  for (let i = 0; i < 5 && background?.startsWith("var("); i++) background = variables[background.match(/--[\w-]+/)[0]];
  if (!/^(#fff(fff)?|white|rgb\(\s*255\s*,?\s*255\s*,?\s*255\s*\))$/i.test(background ?? "")) error("simulation", `body background is ${background ?? "not set"}, it must be white`);
  if (!/addEventListener|\bon\w+\s*=/.test(code.js + code.html)) error("simulation", "no event handlers; the student has nothing to operate");
  if (!/<meta\s+name="viewport"[^>]*width=device-width/i.test(indexHtml)) error("simulation/index.html", 'needs <meta name="viewport" content="width=device-width, initial-scale=1"> to work on a phone');
  if (!/@media[^{]*max-width/.test(css)) error("simulation", "has no phone layout; use css/bench.css or add an @media (max-width: ...) rule");
  if (!/<(canvas|svg)\b/i.test(code.html + code.js)) error("simulation", "no apparatus is drawn; the bench needs a canvas or SVG");
  if (!/Kit(3D)?\.stage\(|requestAnimationFrame|@keyframes|<animate/.test(ownCode)) error("simulation", "nothing moves; animate the apparatus from its state");
  if (!/Kit\.(metal|wood|glass|liquid|panel|gradient)\(|Kit3D\.stage\(|create(Linear|Radial)Gradient|<(linear|radial)Gradient|drawImage\(|<image\b/.test(ownCode)) error("simulation", "the apparatus is flat; shade its parts, for example with js/kit.js");
  if (!/reset/i.test(code.html + code.js)) error("simulation", "has no reset control");
}

// ---------- 8. Overlap with an existing lab ----------
const words = (text) => text.toLowerCase().replace(/<[^>]+>/g, "").match(/[\p{L}\p{N}]+/gu) ?? [];
const phrases = (text) => { const w = words(text); return w.slice(7).map((_, i) => w.slice(i, i + 8).join(" ")); };
for (const file of against) {
  const other = new Set(phrases(readFileSync(file, "utf8")));
  const own = phrases(body);
  const shared = own.filter((phrase) => other.has(phrase));
  const percent = own.length ? (100 * shared.length) / own.length : 0;
  const message = `${percent.toFixed(1)}% of 8-word phrases also occur in ${basename(file)}`;
  if (percent > 3) error("theory.md", `${message}, limit 3%; rewrite, for example: "${shared[0]}"`);
  else console.log(`theory.md: ${message} (limit 3%)`);
}

for (const line of errors) console.log(`ERROR ${line}`);
for (const line of warnings) console.log(`WARN  ${line}`);
console.log(`${errors.length ? "FAIL" : "PASS"} ${name || basename(root)}: ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
