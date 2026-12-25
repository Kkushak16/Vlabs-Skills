const RESISTORS = [47, 56, 68, 82, 100, 120];
const NICHROME = 1.0e-6;        // Ω·m, theory section 2.3
const WIRE_DIAMETER = 1.0e-4;   // m
const SCATTER = 0.003;          // 0.3 % of the reading
const LABS = {
  1: { name: "Lab 1: Resistance of an unknown resistor", formula: "R = V / I", needed: 5, spread: 5, quantity: (r) => r.volts, range: "between 1 V and 10 V",
    graph: "V against I", hint: "The slope is R. Convert mA to A first.", answer: "Resistance R from the slope (Ω)" },
  2: { name: "Lab 2: Resistivity of a wire", formula: "R = ρL / A", needed: 4, spread: 0.5, quantity: (r) => r.length, range: "at different lengths between 0.20 m and 1.00 m",
    graph: "R against L", hint: "The slope is ρ / A, so ρ = slope × A.", answer: "Resistivity ρ (10⁻⁶ Ω·m)" },
};

const $ = (id) => document.getElementById(id);
const state = {};
const motion = {};
const pointer = { hovered: null, dragging: false, point: { x: 0, y: 0 } };
const status = Kit.banner($("banner"));
const vary = () => 0.96 + Math.random() * 0.08; // every run gets a slightly different specimen

function start(lab) {
  Object.assign(state, {
    lab, placed: new Set(), wires: [], selected: null, volts: 0, length: 0.5, power: false, keyClosed: false,
    fuseGood: true, tripped: false, readings: [], solved: false, showElectrons: $("show-electrons").checked,
    unknown: RESISTORS[Math.floor(Math.random() * RESISTORS.length)] * vary(), resistivity: NICHROME * vary(),
  });
  Object.assign(motion, { placed: Object.fromEntries(Object.keys(PARTS).map((part) => [part, 0])), key: 0, phases: [], specimen: 0 });
  $("voltage").value = 0;
  $("length").value = state.length;
  $("answer").value = "";
  $("answer-message").textContent = "";
  $("lab-name").textContent = LABS[lab].name;
  $("formula").textContent = LABS[lab].formula;
  $("wire-controls").hidden = lab !== 2;
  $("graph-title").textContent = `Graph of ${LABS[lab].graph}`;
  $("graph-hint").textContent = LABS[lab].hint;
  $("answer-label").textContent = LABS[lab].answer;
  status.clear();
  update();
}

// ---------- Circuit ----------
const allPlaced = () => state.placed.size === Object.keys(PARTS).length;
const solveNow = () => solveCircuit(state.wires, { ...state, volts: state.power && !state.tripped ? state.volts : 0 });

function solve() {
  state.resistance = state.lab === 1 ? state.unknown : wireResistance(state.resistivity, state.length, WIRE_DIAMETER);
  state.live = solveNow();
  if (state.fuseGood && Math.abs(state.live.ammeter) > FUSE_AMPS) {
    state.fuseGood = false;
    status.notify("The ammeter's fuse has melted", "More than 500 mA passed through it. Open the key, correct the wiring, then replace the fuse.", "warning", 9000);
    state.live = solveNow();
  }
  if (!state.tripped && Math.abs(state.live.supply) > SUPPLY_LIMIT_AMPS) {
    state.tripped = true;
    status.notify("The supply has tripped", "Its terminals are short-circuited. Correct the wiring, then reset the supply.", "warning", 9000);
    state.live = solveNow();
  }
  readMeters();
}

function readMeters() {
  const read = (value, digits) => Number((value * (1 + (Math.random() * 2 - 1) * SCATTER)).toFixed(digits)) || 0; // no "-0"
  state.shown = { volts: read(state.live.voltmeter, 2), milliamps: read(state.live.ammeter * 1000, 1) };
  const { volts, milliamps } = state.shown;
  $("m-volts").textContent = `${volts.toFixed(2)} V`;
  $("m-amps").textContent = state.fuseGood ? `${milliamps.toFixed(1)} mA` : "Fuse melted";
  $("m-power").textContent = `${((volts * milliamps) / 1000 || 0).toFixed(3)} W`;
  $("m-electrons").textContent = Math.abs(milliamps) < 0.05 ? "0" : `${(Math.abs(milliamps) / 1000 / 1.602e-19 / 1e17).toFixed(2)} × 10¹⁷`;
}

// ---------- Actions ----------
function place(part) {
  state.placed.add(part);
  if (allPlaced()) status.notify("The bench is ready", "Now wire the circuit. Drag from one terminal to another.", "active");
  update();
}
function connect(a, b) {
  const known = state.wires.findIndex((wire) => wire.includes(a) && wire.includes(b));
  if (known < 0) { state.wires.push([a, b]); motion.phases.push(0); }
  state.selected = null;
  status.notify(known < 0 ? "Wire connected" : "Already connected", `${TERMINALS[a].label} to ${TERMINALS[b].label}. Click a wire to remove it.`, "ready", 2500);
  update();
}
function removeWire(index) {
  const [a, b] = state.wires.splice(index, 1)[0];
  motion.phases.splice(index, 1);
  status.notify("Wire removed", `${TERMINALS[a].label} to ${TERMINALS[b].label}`, "ready", 2500);
  update();
}
function setVoltage(volts) { state.volts = Kit.clamp(volts, 0, 10); $("voltage").value = state.volts; update(); }
function toggleKey() { state.keyClosed = !state.keyClosed; update(); }
function togglePower() { state.power = !state.power; update(); }

function record() {
  const { volts, milliamps } = state.shown;
  if (Math.abs(volts) < 0.05 || Math.abs(milliamps) < 0.5) return status.notify("Nothing to record yet", "Both meters must show a reading. Check the wiring, the power, the key and the voltage.", "warning");
  state.readings.push({ volts, milliamps, length: state.length });
  if (volts < 0 || milliamps < 0) status.notify("Recorded, but a meter reads negative", "Its leads are exchanged. Correct the wiring and delete this reading in the table.", "warning", 8000);
  else status.notify("Reading recorded", `${volts.toFixed(2)} V and ${milliamps.toFixed(1)} mA${state.lab === 2 ? ` at ${state.length.toFixed(2)} m` : ""}`, "active", 3000);
  update();
}

function checkAnswer(event) {
  event.preventDefault();
  const answer = Number($("answer").value), lab = LABS[state.lab];
  const truth = state.lab === 1 ? state.unknown : state.resistivity * 1e6;
  const near = (value) => Math.abs(value / truth - 1) <= 0.05;
  let reply;
  if (state.readings.length < lab.needed) reply = `Record at least ${lab.needed} readings first.`;
  else if (near(answer)) {
    state.solved = true;
    reply = state.lab === 1 ? `Correct. R = ${truth.toFixed(1)} Ω. The points lie on a straight line through the origin, so the resistor is ohmic.`
      : `Correct. ρ = ${truth.toFixed(2)} × 10⁻⁶ Ω·m. The resistance is proportional to the length.`;
  } else if (near(answer * 1000)) reply = "Not yet. Convert the current from mA to A.";
  else if (state.lab === 1 && near(1 / answer)) reply = "Not yet. That is I divided by V. The slope is V divided by I.";
  else if (state.lab === 2 && near(answer * 7.854e-3)) reply = "Not yet. That is the slope. Multiply it by the area A.";
  else reply = "Not yet. Choose two readings far apart and calculate the slope between them.";
  $("answer-message").textContent = reply;
  update();
}

// ---------- Guidance: worked out from the apparatus, never from a Next button ----------
function guidance() {
  const lab = LABS[state.lab], values = state.readings.map(lab.quantity), count = values.length;
  if (!allPlaced()) return [1, "Set up the bench", `Place the apparatus: ${state.placed.size} of 5 parts are on the bench.`];
  if (state.solved) return state.power || state.keyClosed ? [5, "Shut down", "Open the key and switch the power off."] : [5, "Experiment complete", "Switch lab, or reset to repeat it with another specimen."];
  if (count >= lab.needed && Math.max(...values) - Math.min(...values) >= lab.spread) return [4, "Find the result", "Open Graph and result, calculate the slope and enter your answer."];
  if (!isWiredCorrectly(state.wires, state.resistance)) return [2, "Wire the circuit", "Supply, key, ammeter and specimen in one loop. Voltmeter across the specimen."];
  if (!state.power || !state.keyClosed) return [2, "The circuit is complete", "Switch the power on and close the key."];
  return [3, "Take readings", `Record at least ${lab.needed} readings ${lab.range}. Recorded: ${count}.`];
}

// ---------- Page ----------
function update() {
  solve();
  const [step, title, detail] = guidance(), next = Object.keys(PARTS).find((part) => !state.placed.has(part));
  status.guide(title, detail, state.power && state.keyClosed ? "active" : "ready");
  $("progress").textContent = `Stage ${step} of 5`;
  $("voltage-value").textContent = `${state.volts.toFixed(1)} V`;
  $("length-value").textContent = `${state.length.toFixed(2)} m`;
  for (const [id, on, label] of [["power", state.power, `Power: ${state.power ? "on" : "off"}`], ["key", state.keyClosed, `Key: ${state.keyClosed ? "closed" : "open"}`]]) {
    $(id).textContent = label; $(id).setAttribute("aria-pressed", on); $(id).disabled = !allPlaced();
  }
  $("record").disabled = !allPlaced();
  $("place-tools").hidden = allPlaced();
  $("wire-tools").hidden = !allPlaced();
  for (const button of $("place-tools").querySelectorAll("[data-part]")) {
    const placed = state.placed.has(button.dataset.part);
    button.className = placed ? "done" : button.dataset.part === next ? "next" : "";
    button.disabled = placed;
  }
  $("replace-fuse").hidden = state.fuseGood;
  $("reset-supply").hidden = !state.tripped;
  $("m-count").textContent = state.readings.length;
  updateWireButton();
  drawResults();
}

function updateWireButton() {
  const a = $("wire-from").value, b = $("wire-to").value;
  $("wire-button").disabled = a === b;
  $("wire-button").textContent = state.wires.some((wire) => wire.includes(a) && wire.includes(b)) ? "Disconnect" : "Connect";
}

const rowsFor = () => state.readings.map(({ volts, milliamps, length }, i) => (state.lab === 1 ? [i + 1, volts.toFixed(2), milliamps.toFixed(1)] : [i + 1, length.toFixed(2), volts.toFixed(2), milliamps.toFixed(1), ((volts / milliamps) * 1000).toFixed(1)]));
const headings = () => (state.lab === 1 ? ["No.", "V (V)", "I (mA)"] : ["No.", "L (m)", "V (V)", "I (mA)", "R = V / I (Ω)"]);

function drawResults() {
  $("table-head").innerHTML = `<tr>${headings().map((heading) => `<th scope="col">${heading}</th>`).join("")}<th scope="col">Remove</th></tr>`;
  $("table-body").replaceChildren(...rowsFor().map((cells, i) => {
    const row = document.createElement("tr");
    for (const cell of cells) row.insertCell().textContent = cell;
    const button = document.createElement("button");
    button.type = "button"; button.textContent = "Delete"; button.setAttribute("aria-label", `Delete reading ${i + 1}`);
    button.addEventListener("click", () => { state.readings.splice(i, 1); update(); $("tab-table").focus(); });
    row.insertCell().append(button);
    return row;
  }));
  $("table-empty").hidden = state.readings.length > 0;
  $("save-csv").disabled = !state.readings.length;
  if (!$("graph-dialog").open || $("panel-graph").hidden) return;
  const first = state.lab === 1;
  const good = state.readings.filter((r) => r.volts > 0 && r.milliamps > 0); // reversed meters fall outside the axes
  const points = good.map((r) => (first ? [r.milliamps, r.volts] : [r.length, (r.volts / r.milliamps) * 1000]));
  const x = first ? { label: "Current I (mA)", max: 250 } : { label: "Length L (m)", max: 1.1 };
  const y = first ? { label: "Voltage V (V)", max: 10 } : { label: "Resistance R (Ω)", max: 150 };
  const slope = first ? state.unknown / 1000 : wireResistance(state.resistivity, 1, WIRE_DIAMETER);
  // The line appears only after the student has found the result.
  const line = state.solved ? [[0, 0], [x.max, slope * x.max]] : [];
  Kit.chart($("graph"), { x, y, empty: "Your readings appear here.", series: [{ points: line, line: true, color: "#64748b", label: "Straight line through the origin" }, { points, dots: true, color: "#dc2626", label: "Your readings" }] });
}

function showTab(name) {
  for (const tab of ["graph", "table"]) { $(`tab-${tab}`).setAttribute("aria-selected", tab === name); $(`panel-${tab}`).hidden = tab !== name; }
  $("save-png").disabled = name !== "graph";
  drawResults();
}

// ---------- Controls ----------
for (const [part, { label }] of Object.entries(PARTS)) {
  const button = document.createElement("button");
  button.type = "button"; button.dataset.part = part; button.textContent = `${Object.keys(PARTS).indexOf(part) + 1}. ${label}`;
  button.addEventListener("click", () => place(part));
  $("place-tools").append(button, " ");
}
const placeAll = document.createElement("button");
placeAll.type = "button"; placeAll.textContent = "Place all";
placeAll.addEventListener("click", () => Object.keys(PARTS).forEach(place));
$("place-tools").append(placeAll);
for (const id of ["wire-from", "wire-to"]) {
  for (const [name, { label }] of Object.entries(TERMINALS)) $(id).add(new Option(label, name));
  $(id).addEventListener("change", updateWireButton);
}
$("wire-to").value = "K1";
$("wire-button").addEventListener("click", () => {
  const a = $("wire-from").value, b = $("wire-to").value, known = state.wires.findIndex((wire) => wire.includes(a) && wire.includes(b));
  if (known < 0) connect(a, b); else removeWire(known);
});
$("wire-clear").addEventListener("click", () => { state.wires = []; motion.phases = []; state.selected = null; update(); });
$("voltage").addEventListener("input", (event) => setVoltage(Number(event.target.value)));
$("length").addEventListener("input", (event) => { state.length = Number(event.target.value); update(); });
$("power").addEventListener("click", togglePower);
$("key").addEventListener("click", toggleKey);
$("record").addEventListener("click", record);
$("reset").addEventListener("click", () => start(state.lab));
$("show-electrons").addEventListener("change", (event) => { state.showElectrons = event.target.checked; });
$("replace-fuse").addEventListener("click", () => {
  if (state.keyClosed) return status.notify("Open the key first", "Never replace a fuse in a live circuit.", "warning");
  state.fuseGood = true;
  status.notify("New fuse fitted", "Check the wiring before you close the key.", "ready");
  update();
});
$("reset-supply").addEventListener("click", () => { state.tripped = false; status.clear(); update(); });
$("switch-lab").addEventListener("click", () => $("lab-dialog").showModal());
for (const button of document.querySelectorAll("[data-lab]")) button.addEventListener("click", () => { $("lab-dialog").close(); start(Number(button.dataset.lab)); });
$("open-graph").addEventListener("click", () => { $("graph-dialog").showModal(); showTab("graph"); });
$("close-graph").addEventListener("click", () => $("graph-dialog").close());
$("tab-graph").addEventListener("click", () => showTab("graph"));
$("tab-table").addEventListener("click", () => showTab("table"));
$("save-png").addEventListener("click", () => Kit.savePNG($("graph"), "ohms-law-graph.png"));
$("save-csv").addEventListener("click", () => Kit.saveCSV([headings(), ...rowsFor()], "ohms-law-readings.csv"));
$("answer-form").addEventListener("submit", checkAnswer);
window.addEventListener("resize", drawResults);

// ---------- Bench. makeBench is in apparatus.js, so the same experiment runs in 2D or 3D ----------
function advance(dt) {
  const still = Kit.reducedMotion.matches;
  for (const part of state.placed) motion.placed[part] = still ? 1 : Math.min(1, motion.placed[part] + dt * 1.8);
  motion.key = still ? Number(state.keyClosed) : Kit.clamp(motion.key + (state.keyClosed ? dt : -dt) * 6);
  if (still) return;
  // Electrons drift against the conventional current. The speed is exaggerated.
  state.live.wires.forEach((amps, i) => { motion.phases[i] -= amps * 14 * dt; });
  motion.specimen -= state.live.specimen * 14 * dt;
}
let turning = false;
start(1);
const bench = makeBench($("bench"), state, motion, pointer, {
  canDrag: (id) => id in TERMINALS || id === "knob",
  onDown(id, point) {
    if (id === "knob") { turning = true; return; }
    if (state.selected && state.selected !== id) return connect(state.selected, id);
    state.selected = state.selected === id ? null : id;
    Object.assign(pointer, { dragging: state.selected !== null, point });
  },
  onMove(id, point, dx) {
    Object.assign(pointer, { hovered: id, point });
    if (turning && dx) setVoltage(state.volts + dx * 0.05);
  },
  onUp(id) {
    if (pointer.dragging && id in TERMINALS && id !== state.selected) connect(state.selected, id);
    pointer.dragging = turning = false;
  },
  onTap(id) {
    if (id.startsWith("place:")) place(id.slice(6));
    else if (id === "power") togglePower();
    else if (id === "key") toggleKey();
    else if (id.startsWith("wire:")) removeWire(Number(id.slice(5)));
  },
});
for (const [part, { label }] of Object.entries(PARTS)) $("look-at").add(new Option(label, part));
const lookAt = (part) => { $("look-at").value = part; bench.focus(part || null); };
$("look-at").addEventListener("change", (event) => lookAt(event.target.value));
$("zoom-in").addEventListener("click", () => bench.zoomBy(1.35));
$("zoom-out").addEventListener("click", () => bench.zoomBy(1 / 1.35));
$("zoom-fit").addEventListener("click", () => lookAt(""));
setInterval(readMeters, 700); // the last digits of a real meter keep moving
$("lab-dialog").showModal();
