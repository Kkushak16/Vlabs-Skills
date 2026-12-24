const RESISTORS = [47, 56, 68, 82, 100, 120];
const NEEDED_READINGS = 5;
const NEEDED_SPREAD = 5; // volts between the lowest and highest reading
const SCATTER = 0.003;   // 0.3 % of the reading

const TERMINALS = {
  "S+": { x: 174, y: 222, sign: "+", label: "supply plus" },
  "S-": { x: 174, y: 302, sign: "−", label: "supply minus" },
  "K1": { x: 240, y: 80, sign: "", label: "key left" },
  "K2": { x: 360, y: 80, sign: "", label: "key right" },
  "A+": { x: 446, y: 120, sign: "+", label: "ammeter plus" },
  "A-": { x: 534, y: 120, sign: "−", label: "ammeter minus" },
  "V+": { x: 626, y: 120, sign: "+", label: "voltmeter plus" },
  "V-": { x: 714, y: 120, sign: "−", label: "voltmeter minus" },
  "R1": { x: 470, y: 300, sign: "", label: "resistor left" },
  "R2": { x: 710, y: 300, sign: "", label: "resistor right" },
};

const $ = (id) => document.getElementById(id);
const SVG = "http://www.w3.org/2000/svg";
const state = {};

function svgElement(tag, attributes, parent) {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.append(element);
  return element;
}

function say(text, isWarning = false) {
  $("message").textContent = text;
  $("message").classList.toggle("warning", isWarning);
}

function resetExperiment() {
  Object.assign(state, {
    wires: [], selected: null, dragging: false, volts: 0, keyClosed: false,
    fuseGood: true, supplyTripped: false, readings: [], solved: false, live: null,
    // Every run gets a new resistor within 4 % of a standard value.
    resistance: RESISTORS[Math.floor(Math.random() * RESISTORS.length)] * (0.96 + Math.random() * 0.08),
  });
  $("voltage").value = 0;
  $("answer").value = "";
  $("answer-message").textContent = "";
  say("Drag from one terminal to another to connect a wire, or select one and then the other.");
  update();
}

// ---------- Circuit ----------
function solveNow() {
  return solveCircuit(state.wires, { ...state, volts: state.supplyTripped ? 0 : state.volts });
}

function updateCircuit() {
  let result = solveNow();
  if (state.fuseGood && Math.abs(result.ammeter) > FUSE_AMPS) {
    state.fuseGood = false;
    say("The ammeter's fuse has melted: more than 500 mA passed through it. Open the key, check the wiring, then replace the fuse.", true);
    result = solveNow();
  }
  if (!state.supplyTripped && Math.abs(result.supply) > SUPPLY_LIMIT_AMPS) {
    state.supplyTripped = true;
    say("The supply has tripped: its terminals are short-circuited. Correct the wiring, then reset the supply.", true);
    result = solveNow();
  }
  state.live = result;
}

const scatter = (value) => value * (1 + (Math.random() * 2 - 1) * SCATTER);
const tidy = (value, digits) => (Number(value.toFixed(digits)) || 0).toFixed(digits); // no "-0.00"

function showMeters() {
  state.shownVolts = Number(tidy(scatter(state.live.voltmeter), 2));
  state.shownMilliamps = Number(tidy(scatter(state.live.ammeter * 1000), 1));
  $("voltmeter-display").textContent = `${tidy(state.shownVolts, 2)} V`;
  $("ammeter-display").textContent = state.fuseGood ? `${tidy(state.shownMilliamps, 1)} mA` : "FUSE";
}

function connect(a, b) {
  const exists = state.wires.some((wire) => wire.includes(a) && wire.includes(b));
  if (!exists) state.wires.push([a, b]);
  say(exists ? "These terminals are already connected." : `Connected ${TERMINALS[a].label} to ${TERMINALS[b].label}.`);
  state.selected = null;
  state.dragging = false;
  update();
}

function chooseTerminal(name) {
  if (state.selected === name) state.selected = null;
  else if (state.selected) return connect(state.selected, name);
  else state.selected = name;
  update();
}

function removeWire(index) {
  const [a, b] = state.wires.splice(index, 1)[0];
  say(`Removed the wire from ${TERMINALS[a].label} to ${TERMINALS[b].label}.`);
  update();
  document.querySelector(`[data-terminal="${a}"]`).focus();
}

function wirePath(a, b) {
  const sag = 24 + Math.hypot(a.x - b.x, a.y - b.y) * 0.12;
  return `M${a.x} ${a.y}C${a.x} ${a.y + sag} ${b.x} ${b.y + sag} ${b.x} ${b.y}`;
}

function onKeyboardPress(element, action) {
  element.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    action();
  });
}

function buildTerminals() {
  for (const [name, { x, y, sign, label }] of Object.entries(TERMINALS)) {
    const group = svgElement("g", { class: "terminal", role: "button", tabindex: 0, "data-terminal": name, "aria-label": `Terminal: ${label}` }, $("terminals"));
    svgElement("circle", { class: "touch-area", cx: x, cy: y, r: 22 }, group);
    svgElement("circle", { class: sign === "+" ? "pin plus" : "pin", cx: x, cy: y, r: 9 }, group);
    // Signs sit inside the instrument, away from the wires below and beside it.
    if (sign) {
      const beside = name.startsWith("S");
      svgElement("text", { x: beside ? x - 20 : x, y: beside ? y + 6 : y - 14 }, group).textContent = sign;
    }
    group.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      group.focus();
      chooseTerminal(name);
      state.dragging = state.selected === name;
    });
    onKeyboardPress(group, () => chooseTerminal(name));
  }
}

function benchPoint(event) {
  return new DOMPoint(event.clientX, event.clientY).matrixTransform($("circuit").getScreenCTM().inverse());
}

window.addEventListener("pointermove", (event) => {
  if (!state.dragging) return;
  $("ghost-wire").setAttribute("d", wirePath(TERMINALS[state.selected], benchPoint(event)));
  $("ghost-wire").removeAttribute("hidden");
});
window.addEventListener("pointerup", (event) => {
  if (!state.dragging) return;
  state.dragging = false;
  $("ghost-wire").setAttribute("hidden", "");
  const end = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-terminal]")?.dataset.terminal;
  if (end && end !== state.selected) connect(state.selected, end);
});
window.addEventListener("pointercancel", () => {
  state.dragging = false;
  $("ghost-wire").setAttribute("hidden", "");
});

// ---------- Drawing ----------
function drawBench() {
  $("wires").replaceChildren();
  state.wires.forEach(([a, b], index) => {
    const d = wirePath(TERMINALS[a], TERMINALS[b]);
    const wire = svgElement("g", { class: "wire", role: "button", tabindex: 0, "aria-label": `Remove wire from ${TERMINALS[a].label} to ${TERMINALS[b].label}` }, $("wires"));
    svgElement("path", { class: "touch-area", d }, wire);
    svgElement("path", { class: a.endsWith("+") || b.endsWith("+") ? "strand plus" : "strand", d }, wire);
    wire.addEventListener("click", () => removeWire(index));
    onKeyboardPress(wire, () => removeWire(index));
  });
  for (const terminal of document.querySelectorAll(".terminal")) terminal.classList.toggle("selected", terminal.dataset.terminal === state.selected);
  $("key-arm").setAttribute("transform", state.keyClosed ? "" : "rotate(-24 250 80)");
  $("key-label").textContent = state.keyClosed ? "Key (closed)" : "Key (open)";
  $("key").setAttribute("aria-pressed", state.keyClosed);
  $("knob-mark").setAttribute("transform", `rotate(${-135 + state.volts * 27} 99 284)`);
  $("supply-display").textContent = state.supplyTripped ? "TRIP" : `${state.volts.toFixed(1)} V`;
  $("voltage-value").textContent = `${state.volts.toFixed(1)} V`;
  $("replace-fuse").hidden = state.fuseGood;
  $("reset-supply").hidden = !state.supplyTripped;
}

function drawTable() {
  $("readings").replaceChildren(...state.readings.map((reading, index) => {
    const row = document.createElement("tr");
    for (const value of [index + 1, reading.volts.toFixed(2), reading.milliamps.toFixed(1)]) row.insertCell().textContent = value;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Delete";
    button.setAttribute("aria-label", `Delete reading ${index + 1}`);
    button.addEventListener("click", () => { state.readings.splice(index, 1); update(); $("record").focus(); });
    row.insertCell().append(button);
    return row;
  }));
  $("no-readings").hidden = state.readings.length > 0;
}

function drawGraph() {
  const graph = $("graph");
  graph.replaceChildren();
  const x = (milliamps) => 54 + (milliamps / 250) * 366;
  const y = (volts) => 222 - (volts / 10) * 204;
  const text = (content, attributes) => { svgElement("text", attributes, graph).textContent = content; };
  for (let volts = 0; volts <= 10; volts += 2) {
    svgElement("path", { class: "grid", d: `M54 ${y(volts)}H420` }, graph);
    text(volts, { x: 46, y: y(volts) + 4, "text-anchor": "end" });
  }
  for (let milliamps = 0; milliamps <= 250; milliamps += 50) {
    svgElement("path", { class: "grid", d: `M${x(milliamps)} 18V222` }, graph);
    text(milliamps, { x: x(milliamps), y: 240, "text-anchor": "middle" });
  }
  svgElement("path", { class: "axis", d: "M54 18V222H420" }, graph);
  text("Current I (mA)", { x: 237, y: 262, "text-anchor": "middle" });
  text("Voltage V (V)", { transform: "translate(16 120) rotate(-90)", "text-anchor": "middle" });
  // The line appears only after the student has found the resistance.
  if (state.solved) {
    const end = Math.min(250, (10 / state.resistance) * 1000);
    svgElement("path", { class: "fit", d: `M54 222L${x(end)} ${y((end / 1000) * state.resistance)}` }, graph);
  }
  // Negative readings from reversed meters stay in the table but fall outside these axes.
  for (const { volts, milliamps } of state.readings) {
    if (volts >= 0 && milliamps >= 0) svgElement("circle", { class: "point", cx: x(milliamps), cy: y(volts), r: 4.5 }, graph);
  }
}

// ---------- Guidance: worked out from the apparatus, never from a Next button ----------
function currentTask() {
  const volts = state.readings.map((reading) => reading.volts);
  const enough = volts.length >= NEEDED_READINGS && Math.max(...volts) - Math.min(...volts) >= NEEDED_SPREAD;
  if (state.solved) {
    return state.keyClosed || state.volts > 0
      ? [5, "Shut down: turn the supply to 0 V and open the key."]
      : [5, "Experiment complete. Reset to repeat it with another resistor."];
  }
  if (enough) return [4, "Calculate the resistance from the slope of your graph and enter it."];
  if (!isWiredCorrectly(state.wires, state.resistance)) return [1, "Build the circuit: supply, key, ammeter and resistor in one loop, voltmeter across the resistor."];
  if (!state.keyClosed && !volts.length) return [2, "The circuit is complete. Close the key."];
  return [3, `Take at least ${NEEDED_READINGS} readings between 1 V and 10 V. Recorded: ${volts.length}.`];
}

function update() {
  updateCircuit();
  showMeters();
  drawBench();
  drawTable();
  drawGraph();
  const [number, task] = currentTask();
  $("task-count").textContent = `Step ${number} of 5.`;
  if ($("task").textContent !== task) $("task").textContent = task;
}

// ---------- Controls ----------
function toggleKey() {
  state.keyClosed = !state.keyClosed;
  say(state.keyClosed ? "Key closed." : "Key open. No current flows through it.");
  update();
}
$("key").addEventListener("click", toggleKey);
onKeyboardPress($("key"), toggleKey);
$("voltage").addEventListener("input", (event) => { state.volts = Number(event.target.value); update(); });
$("remove-wires").addEventListener("click", () => { state.wires = []; state.selected = null; say("All wires removed."); update(); });
$("replace-fuse").addEventListener("click", () => {
  if (state.keyClosed) return say("Open the key before you replace the fuse.", true);
  state.fuseGood = true;
  say("New fuse fitted.");
  update();
});
$("reset-supply").addEventListener("click", () => { state.supplyTripped = false; say("Supply reset."); update(); });
$("reset").addEventListener("click", resetExperiment);

$("record").addEventListener("click", () => {
  if (Math.abs(state.shownVolts) < 0.05 && Math.abs(state.shownMilliamps) < 0.5) return say("Both meters read zero. There is nothing to record yet.", true);
  const { shownVolts: volts, shownMilliamps: milliamps } = state;
  state.readings.push({ volts, milliamps });
  if (volts < 0 || milliamps < 0) say("Recorded, but a meter reads negative: its leads are exchanged. Correct the wiring and delete this reading.", true);
  else say(`Recorded ${volts.toFixed(2)} V and ${milliamps.toFixed(1)} mA.`);
  update();
});

$("answer-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const answer = Number($("answer").value);
  const near = (value) => Math.abs(value / state.resistance - 1) <= 0.05;
  let reply;
  if (state.readings.length < NEEDED_READINGS) reply = `Record at least ${NEEDED_READINGS} readings first.`;
  else if (near(answer)) { state.solved = true; reply = `Correct. The resistance is ${state.resistance.toFixed(1)} Ω, and the points lie on a straight line: the resistor is ohmic.`; }
  else if (near(answer * 1000)) reply = "Not yet. Convert the current from mA to A.";
  else if (near(1 / answer)) reply = "Not yet. That is I divided by V. The slope is V divided by I.";
  else reply = "Not yet. Choose two readings far apart and divide the difference in V by the difference in I, in amperes.";
  $("answer-message").textContent = reply;
  update();
});

buildTerminals();
resetExperiment();
setInterval(showMeters, 700); // the last digits of a real meter keep moving
