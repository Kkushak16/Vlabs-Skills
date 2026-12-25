// What the bench looks like. Reads the state, never changes it.
const BENCH = { width: 1200, height: 600, surface: 520 };
const WIRE_PIXELS_PER_METRE = 410;

// Order of assembly. x, y, w, h is the space each part takes on the bench.
const PARTS = {
  supply: { label: "DC supply", x: 40, y: 250, w: 250, h: 270 },
  key: { label: "Plug key", x: 345, y: 440, w: 160, h: 80 },
  ammeter: { label: "Ammeter", x: 590, y: 66, w: 180, h: 194 },
  voltmeter: { label: "Voltmeter", x: 880, y: 66, w: 180, h: 194 },
  specimen: { label: "Specimen", x: 640, y: 424, w: 520, h: 96 },
};

const TERMINALS = {
  "S+": { x: 215, y: 478, sign: "+", label: "supply +" },
  "S-": { x: 110, y: 478, sign: "−", label: "supply −" },
  "K1": { x: 375, y: 478, sign: "", label: "key left" },
  "K2": { x: 475, y: 478, sign: "", label: "key right" },
  "A+": { x: 630, y: 236, sign: "+", label: "ammeter +" },
  "A-": { x: 730, y: 236, sign: "−", label: "ammeter −" },
  "V+": { x: 920, y: 236, sign: "+", label: "voltmeter +" },
  "V-": { x: 1020, y: 236, sign: "−", label: "voltmeter −" },
  "R1": { x: 690, y: 452, sign: "", label: "specimen left" },
  "R2": { x: 1100, y: 452, sign: "", label: "specimen right" },
};

function terminalAt(state, name) {
  if (name === "R2" && state.lab === 2) return { ...TERMINALS.R2, x: TERMINALS.R1.x + state.length * WIRE_PIXELS_PER_METRE };
  return TERMINALS[name];
}
const wirePath = (state, [a, b]) => Kit.curve(terminalAt(state, a), terminalAt(state, b));

const PAINT = {
  supply(ctx, state) {
    const { x, y, w, h } = PARTS.supply, live = state.power && !state.tripped;
    Kit.shadow(ctx, x - 12, y + h, w + 24, 11);
    Kit.panel(ctx, x, y, w, h, "DC POWER SUPPLY");
    Kit.display(ctx, x + 18, y + 38, 102, 44, state.tripped ? "TRIP" : state.power ? state.volts.toFixed(1) : "---", { on: live, color: state.tripped ? "#fca5a5" : "#f8fafc" });
    Kit.display(ctx, x + 130, y + 38, 102, 44, live ? Math.abs(state.live.supply).toFixed(3) : "---", { on: live });
    Kit.text(ctx, "VOLTS", x + 69, y + 97, { size: 11, align: "center", color: "#475569" });
    Kit.text(ctx, "AMPERES", x + 181, y + 97, { size: 11, align: "center", color: "#475569" });
    Kit.knob(ctx, x + 70, y + 142, 26, state.volts / 10);
    Kit.box(ctx, x + 124, y + 124, 108, 36, { radius: 7, fill: state.power ? "#0f172a" : "#fff" });
    Kit.lamp(ctx, x + 142, y + 142, live);
    Kit.text(ctx, state.power ? "POWER ON" : "POWER", x + 156, y + 146, { size: 12, weight: "bold", color: state.power ? "#fff" : "#0f172a" });
  },
  key(ctx, state, seconds, swing) {
    const { K1, K2 } = TERMINALS;
    Kit.shadow(ctx, 340, 520, 170);
    Kit.wood(ctx, 350, 492, 150, 28);
    for (const { x } of [K1, K2]) Kit.metal(ctx, x - 13, 474, 26, 20, { kind: "brass" });
    ctx.save();
    ctx.translate(K1.x, 470);
    ctx.rotate(-0.6 * (1 - swing));
    Kit.metal(ctx, -4, -5, 112, 9, { kind: "brass", vertical: false });
    Kit.metal(ctx, 92, -24, 20, 22, { kind: "dark", radius: 6 });
    ctx.restore();
    Kit.text(ctx, state.keyClosed ? "KEY CLOSED" : "KEY OPEN", 425, 511, { size: 11, weight: "bold", align: "center", color: "#3f2a12" });
  },
  meter(ctx, part, title, dialValue, max, unit, reading, on) {
    const { x, y, w, h } = part;
    Kit.shadow(ctx, x, y + h, w, 6);
    Kit.panel(ctx, x, y, w, h, title);
    Kit.dial(ctx, x + w / 2, y + 100, 62, dialValue, 0, max, { unit });
    Kit.display(ctx, x + 32, y + 113, w - 64, 27, reading, { on });
  },
  ammeter(ctx, state) {
    PAINT.meter(ctx, PARTS.ammeter, "AMMETER", state.fuseGood ? state.shown.milliamps : 0, 500, "mA", state.fuseGood ? `${state.shown.milliamps.toFixed(1)} mA` : "FUSE", state.fuseGood);
  },
  voltmeter(ctx, state) {
    PAINT.meter(ctx, PARTS.voltmeter, "VOLTMETER", state.shown.volts, 10, "V", `${state.shown.volts.toFixed(2)} V`, true);
  },
  specimen(ctx, state) {
    const { x, y, w, h } = PARTS.specimen, start = TERMINALS.R1, end = terminalAt(state, "R2");
    const heat = Kit.clamp((state.live.specimen ** 2 * state.resistance) / 3);
    Kit.shadow(ctx, x - 10, y + h, w + 20);
    Kit.wood(ctx, x, y, w, h);
    if (state.lab === 1) {
      Kit.metal(ctx, start.x, 449, end.x - start.x, 6, { vertical: false, radius: 3 });
      ctx.save();
      if (heat > 0.02) { ctx.shadowColor = `rgba(239,68,68,${heat})`; ctx.shadowBlur = 24; }
      Kit.box(ctx, 815, 433, 160, 38, { radius: 16, stroke: "#7c5a35", fill: Kit.gradient(ctx, 0, 433, 0, 471, ["#fdf6e3", "#ecd9b0", "#c9a66b"]) });
      ctx.restore();
      Kit.text(ctx, "R = ?", 895, 457, { size: 15, weight: "bold", align: "center" });
      Kit.text(ctx, "UNKNOWN RESISTOR", 895, 505, { size: 12, weight: "bold", align: "center", color: "#3f2a12" });
      return;
    }
    const full = WIRE_PIXELS_PER_METRE;
    ctx.save();
    ctx.lineCap = "round"; ctx.lineWidth = 2.5; ctx.strokeStyle = "#64748b";
    ctx.beginPath(); ctx.moveTo(start.x, 452); ctx.lineTo(start.x + full, 452); ctx.stroke();
    if (heat > 0.02) { ctx.shadowColor = "#ef4444"; ctx.shadowBlur = 16 * heat; ctx.strokeStyle = `rgba(239,68,68,${0.25 + heat * 0.7})`; ctx.beginPath(); ctx.moveTo(start.x, 452); ctx.lineTo(end.x, 452); ctx.stroke(); }
    ctx.restore();
    Kit.box(ctx, start.x - 14, 476, full + 28, 30, { radius: 3, stroke: "#a16207", fill: "#fef9c3" });
    ctx.strokeStyle = "#334155"; ctx.lineWidth = 1;
    for (let cm = 0; cm <= 100; cm += 2) {
      const at = start.x + (cm / 100) * full;
      ctx.beginPath(); ctx.moveTo(at, 476); ctx.lineTo(at, cm % 10 ? 481 : 486); ctx.stroke();
      if (cm % 20 === 0) Kit.text(ctx, `${cm}`, at, 501, { size: 11, align: "center" });
    }
    Kit.metal(ctx, end.x - 3, 452, 6, 32, { kind: "brass" });
    const left = state.length > 0.6; // keeps the label clear of the cable that follows the contact
    Kit.text(ctx, "NICHROME WIRE, SCALE IN cm", left ? x + 14 : x + w - 14, y + h - 3, { size: 10, weight: "bold", align: left ? "left" : "right", color: "#3f2a12" });
  },
};

// motion: {placed: {part: 0..1}, key: 0..1, phases: [per wire], specimen: phase}
function paintBench(ctx, state, motion, seconds, pointer) {
  const placedAll = Object.keys(PARTS).every((part) => state.placed.has(part));
  const next = Object.keys(PARTS).find((part) => !state.placed.has(part));
  Kit.bench(ctx, BENCH.surface, BENCH.width, 80);
  for (const x of [566, 1078]) Kit.metal(ctx, x, 274, 12, 246);
  Kit.metal(ctx, 550, 260, 556, 15, { vertical: false });

  for (const [part, { label, x, y, w, h }] of Object.entries(PARTS)) if (!state.placed.has(part)) Kit.ghost(ctx, x, y, w, h, part === next ? "" : label, part === next);
  for (const part of Object.keys(PARTS)) Kit.dropIn(ctx, motion.placed[part], () => PAINT[part](ctx, state, seconds, motion.key));

  const flowing = state.showElectrons;
  if (placedAll && flowing && Math.abs(state.live.specimen) > 1e-4) {
    const from = TERMINALS.R1, to = terminalAt(state, "R2");
    const straight = [from, { x: from.x + (to.x - from.x) / 3, y: from.y }, { x: from.x + ((to.x - from.x) * 2) / 3, y: from.y }, to];
    Kit.flow(ctx, straight, motion.specimen, { sign: "−", radius: 4 });
  }
  state.wires.forEach((wire, i) => {
    const path = wirePath(state, wire);
    Kit.cable(ctx, path, { color: wire.some((name) => name.endsWith("+")) ? "#dc2626" : "#1d4ed8" });
    if (flowing && Math.abs(state.live.wires[i]) > 1e-4) Kit.flow(ctx, path, motion.phases[i], { sign: "−", radius: 4 });
  });
  if (placedAll) for (const [name, { sign }] of Object.entries(TERMINALS)) {
    const { x, y } = terminalAt(state, name);
    Kit.terminal(ctx, x, y, { sign, color: sign === "+" ? "#b91c1c" : "#1e293b", selected: state.selected === name || pointer.hovered === name });
  }
  if (state.selected && pointer.dragging) {
    ctx.globalAlpha = 0.6;
    Kit.cable(ctx, Kit.curve(terminalAt(state, state.selected), pointer.point), { color: "#64748b", plugs: false });
    ctx.globalAlpha = 1;
  }
  if (next) {
    const { label, x, y, w, h } = PARTS[next], step = Object.keys(PARTS).indexOf(next) + 1;
    Kit.callout(ctx, Kit.clamp(x + w / 2, 150, 1050), y + h / 2 - 24, `Step ${step} of 5: place the ${label.toLowerCase().replace("dc", "DC")}`, "Click the dashed outline or its button above");
  }
}

function makeBench(canvas, state, motion, pointer, handlers) {
  const stage = Kit.stage(canvas, {
    ...BENCH, ...handlers,
    hits: () => benchHits(state),
    draw(ctx, seconds, dt) { advance(dt); paintBench(ctx, state, motion, seconds, pointer); },
  });
  return { ...stage, focus: (part) => stage.focus(PARTS[part] ?? null) };
}

// Clickable areas in bench units, back to front.
function benchHits(state) {
  const unplaced = Object.entries(PARTS).filter(([part]) => !state.placed.has(part));
  if (unplaced.length) return unplaced.map(([part, { x, y, w, h }]) => ({ id: `place:${part}`, x, y, w, h }));
  return [
    { id: "knob", x: 110, y: 392, r: 32 },
    { id: "power", x: 164, y: 374, w: 108, h: 36 },
    { id: "key", x: 395, y: 400, w: 95, h: 72 },
    ...state.wires.flatMap((wire, i) => Array.from({ length: 25 }, (_, step) => ({ id: `wire:${i}`, r: 11, ...Kit.along(wirePath(state, wire), (step + 1) / 26) }))),
    ...Object.keys(TERMINALS).map((name) => ({ id: name, r: 22, x: terminalAt(state, name).x, y: terminalAt(state, name).y })),
  ];
}
