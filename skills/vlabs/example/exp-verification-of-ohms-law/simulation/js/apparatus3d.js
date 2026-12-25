// What the bench looks like in 3D. Reads the state, never changes it.
const WIRE_UNITS_PER_METRE = 5;
// x, z is the centre of each part on the bench; size is its outline [width, height, depth].
const PARTS = {
  supply: { label: "DC supply", x: -5, z: -2.3, size: [3.4, 2.5, 2.8] },
  key: { label: "Plug key", x: -4.9, z: 2.5, size: [2.4, 1, 1.2] },
  ammeter: { label: "Ammeter", x: -0.6, z: -2.4, size: [2.5, 2.5, 2] },
  voltmeter: { label: "Voltmeter", x: 3.6, z: -2.4, size: [2.5, 2.5, 2] },
  specimen: { label: "Specimen", x: 1.9, z: 2.5, size: [6.4, 0.8, 1.6] },
};
const TERMINALS = {
  "S+": { part: "supply", x: 1.25, y: 0.5, z: 1, label: "supply +" },
  "S-": { part: "supply", x: -1.25, y: 0.5, z: 1, label: "supply −" },
  "K1": { part: "key", x: -0.8, y: 0.62, z: 0, label: "key left" },
  "K2": { part: "key", x: 0.8, y: 0.62, z: 0, label: "key right" },
  "A+": { part: "ammeter", x: -0.95, y: 0.5, z: 0.65, label: "ammeter +" },
  "A-": { part: "ammeter", x: 0.95, y: 0.5, z: 0.65, label: "ammeter −" },
  "V+": { part: "voltmeter", x: -0.95, y: 0.5, z: 0.65, label: "voltmeter +" },
  "V-": { part: "voltmeter", x: 0.95, y: 0.5, z: 0.65, label: "voltmeter −" },
  "R1": { part: "specimen", x: -2.5, y: 0.5, z: -0.2, label: "specimen left" },
  "R2": { part: "specimen", x: 2.5, y: 0.5, z: -0.2, label: "specimen right" },
};
const signOf = (name) => (/^[SAV]/.test(name) ? (name.endsWith("+") ? "+" : "−") : "");

function makeBench(canvas, state, motion, pointer, handlers) {
  const { mat, box, rod, face, print, knob, post } = Kit3D;
  const posts = {}, ghosts = {}, live = {};
  const stage = Kit3D.stage(canvas, { bench: [14.4, 8.4], height: 2.6, update, ...handlers });

  const build = {
    supply(group) {
      group.add(box(3.4, 2.5, 2, mat.plastic("#b9c5d3"), 0, 0, -0.4), box(3.4, 0.5, 0.86, mat.plastic("#334155"), 0, 0, 0.97));
      for (const x of [-1.72, 1.72]) for (const y of [0.9, 1.15, 1.4, 1.65]) group.add(box(0.02, 0.09, 1.2, mat.rubber(), x, y, -0.4, 0.005));
      live.supply = face(3.1, 1.75, (ctx, w) => {
        const on = state.power && !state.tripped;
        Kit.box(ctx, 1, 1, w - 2, 173, { radius: 8, fill: "#f8fafc", stroke: "#94a3b8" });
        Kit.text(ctx, "DC POWER SUPPLY", w / 2, 22, { size: 17, weight: "bold", align: "center" });
        Kit.display(ctx, 8, 34, 140, 56, state.tripped ? "TRIP" : state.power ? state.volts.toFixed(1) : "---", { on, color: state.tripped ? "#fca5a5" : "#f8fafc" });
        Kit.display(ctx, 162, 34, 140, 56, on ? Math.abs(state.live.supply).toFixed(3) : "---", { on });
        Kit.text(ctx, "VOLTS", 78, 106, { size: 13, align: "center", color: "#334155" });
        Kit.text(ctx, "AMPERES", 232, 106, { size: 13, align: "center", color: "#334155" });
        Kit.text(ctx, "VOLTAGE", 78, 171, { size: 11, align: "center", color: "#334155" });
        Kit.text(ctx, state.power ? "ON" : "OFF", 232, 171, { size: 13, weight: "bold", align: "center" });
      }, 0, 0.66, 0.612);
      live.knob = knob(0.21, -0.77, 0.96, 0.6);
      live.knob.userData.id = "knob";
      live.button = box(0.62, 0.3, 0.14, mat.glow("#16a34a"), 0.77, 0.82, 0.67, 0.05);
      live.button.userData.id = "power";
      group.add(live.supply, live.knob, live.button);
    },
    key(group) {
      group.add(box(2.4, 0.3, 1.2, mat.wood()));
      for (const x of [-0.8, 0.8]) group.add(box(0.42, 0.32, 0.6, mat.brass(), x, 0.3, 0, 0.03));
      live.lever = new THREE.Group();
      live.lever.position.set(-0.8, 0.72, 0.42);
      live.lever.userData.id = "key";
      live.lever.add(box(1.95, 0.08, 0.16, mat.brass(), 0.87, -0.04, 0, 0.02), rod(0.13, 0.36, mat.rubber(), 1.72, 0.04, 0));
      // The lever hinges and rests in front of the terminals, clear of both plugs.
      group.add(live.lever, box(0.16, 0.42, 0.1, mat.brass(), -0.8, 0.3, 0.355, 0.01), box(0.16, 0.36, 0.1, mat.brass(), 0.8, 0.3, 0.355, 0.01));
      live.keyLabel = face(1.1, 0.24, (ctx, w) => Kit.text(ctx, state.keyClosed ? "CLOSED" : "OPEN", w / 2, 18, { size: 17, weight: "bold", align: "center", color: "#3f2a12" }), 0, 0.03, 0.608, { glow: 0 });
      group.add(live.keyLabel);
    },
    meter(group, name, title, max, unit) {
      group.add(box(2.5, 2.5, 1.2, mat.plastic("#c5d0dc"), 0, 0, -0.4), box(2.5, 0.5, 0.86, mat.plastic("#334155"), 0, 0, 0.57));
      live[name] = face(2.26, 1.8, (ctx, w) => {
        const current = name === "ammeter", on = !current || state.fuseGood, value = current ? state.shown.milliamps : state.shown.volts;
        Kit.box(ctx, 1, 1, w - 2, 178, { radius: 8, fill: "#f8fafc", stroke: "#94a3b8" });
        Kit.text(ctx, title, w / 2, 21, { size: 17, weight: "bold", align: "center" });
        Kit.dial(ctx, w / 2, 124, 88, on ? value : 0, 0, max, { unit });
        Kit.display(ctx, w / 2 - 74, 136, 148, 38, on ? `${value.toFixed(current ? 1 : 2)} ${unit}` : "FUSE", { on });
      }, 0, 0.6, 0.212);
      group.add(live[name]);
    },
    ammeter: (group) => build.meter(group, "ammeter", "AMMETER", 500, "mA"),
    voltmeter: (group) => build.meter(group, "voltmeter", "VOLTMETER", 10, "V"),
    specimen(group) {
      group.add(box(6.4, 0.3, 1.6, mat.wood()));
      const line = (length, radius, material) => { const made = rod(radius, length, material, 0, 0, 0); made.rotation.z = Math.PI / 2; return made; };
      live.unknown = new THREE.Group();
      const leads = line(4.9, 0.035, mat.steel()), body = line(1.7, 0.24, mat.plastic("#e6d3a8"));
      leads.position.set(0, 0.55, 0.12); body.position.set(0, 0.55, 0.12);
      live.unknown.add(leads, body, print("R = ?", 1.2, 0.3, 0, 0.82, 0.12, { size: 24 }), print("UNKNOWN RESISTOR", 2.6, 0.3, 0, 0.3, 0.6, { size: 18, color: "#3f2a12" }));
      live.wire = new THREE.Group();
      const rest = line(5.1, 0.022, mat.steel()), hot = line(1, 0.03, mat.glow("#b91c1c"));
      rest.position.set(0, 0.52, 0.12); hot.position.set(0, 0.52, 0.12);
      live.hot = hot;
      const scale = face(5.4, 0.42, (ctx, w, h) => {
        ctx.fillStyle = "#fef3b0"; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#1e293b";
        for (let cm = 0; cm <= 100; cm++) { const at = 20 + cm * 5; ctx.lineWidth = cm % 10 ? 0.7 : 1.3; ctx.beginPath(); ctx.moveTo(at, 0); ctx.lineTo(at, cm % 10 ? (cm % 5 ? 7 : 11) : 16); ctx.stroke(); if (cm % 10 === 0) Kit.text(ctx, `${cm}`, at, 32, { size: 15, align: "center" }); }
        Kit.text(ctx, "cm", w - 4, 12, { size: 11, align: "right" });
      }, 0, 0, 0, { glow: 0.05 });
      scale.rotation.x = -Math.PI / 2; scale.position.set(0, 0.31, 0.53);
      live.wire.add(rest, hot, scale);
      for (const x of [-2.5, 2.5]) live.wire.add(box(0.1, 0.24, 0.12, mat.brass(), x * 1.02, 0.3, 0.12, 0.02));
      live.contact = new THREE.Group(); // slides with the terminal R2
      live.contact.add(box(0.3, 0.2, 0.5, mat.brass(), 0, 0.3, -0.32, 0.03), box(0.07, 0.04, 0.5, mat.brass(), 0, 0.545, -0.02, 0.01));
      group.add(box(0.36, 0.2, 0.36, mat.brass(), -2.5, 0.3, -0.2, 0.03), live.unknown, live.wire, live.contact);
    },
  };
  for (const [name, { x, z, size }] of Object.entries(PARTS)) {
    const group = stage.add(name, new THREE.Group());
    group.position.set(x, 0, z);
    build[name](group);
    ghosts[name] = Kit3D.ghost(`place:${name}`, size, x, z);
    stage.scene.add(ghosts[name]);
  }
  for (const [name, { part, x, y, z }] of Object.entries(TERMINALS)) {
    posts[name] = post(name, signOf(name) === "+" ? "#dc2626" : "#111827", x, y, z);
    stage.parts.get(part).add(posts[name]);
    if (signOf(name)) stage.parts.get(part).add(print(signOf(name), 0.36, 0.36, x - Math.sign(x) * 0.36, y, z, { size: 34, color: "#ffffff" }));
  }

  // Top of a post. Every further cable on it plugs into the one below.
  function socket(name, wireIndex) {
    const { part, x, y, z } = TERMINALS[name], below = state.wires.slice(0, wireIndex).filter((wire) => wire.includes(name)).length;
    return new THREE.Vector3(PARTS[part].x + (name === "R2" ? contactX() : x), y + 0.4 + below * 0.27, PARTS[part].z + z);
  }
  const contactX = () => (state.lab === 2 ? -2.5 + state.length * WIRE_UNITS_PER_METRE : 2.5);
  const flows = [];
  const specimenFlow = Kit3D.flow({ radius: 0.07 });
  stage.scene.add(specimenFlow);
  let built = "", loose = null;

  function layCables() {
    const key = JSON.stringify([state.wires, contactX()]);
    if (key === built) return;
    built = key;
    stage.clearCables();
    state.wires.forEach((wire, i) => {
      const [a, b] = wire.map((name) => socket(name, i));
      stage.cable(`cable ${wire.join(" to ")}`, a, b, { color: wire.some((name) => name.endsWith("+")) ? "#dc2626" : "#1d4ed8", id: `wire:${i}` });
      if (!flows[i]) stage.scene.add((flows[i] = Kit3D.flow()));
    });
  }

  function update(seconds, dt) {
    advance(dt);
    const names = Object.keys(PARTS), next = names.find((name) => !state.placed.has(name));
    for (const name of names) {
      Kit3D.dropIn(stage.parts.get(name), motion.placed[name]);
      ghosts[name].visible = !state.placed.has(name);
      ghosts[name].activate(name === next);
    }
    const heat = Kit.clamp((state.live.specimen ** 2 * state.resistance) / 3);
    live.supply.redraw(`${state.power}${state.tripped}${state.volts}${state.live.supply.toFixed(3)}`);
    live.knob.turn(state.volts / 10);
    live.button.material.emissiveIntensity = state.power && !state.tripped ? 0.9 : 0;
    live.button.material.color.set(state.power ? "#16a34a" : "#64748b");
    live.ammeter.redraw(`${state.shown.milliamps}${state.fuseGood}`);
    live.voltmeter.redraw(`${state.shown.volts}`);
    live.keyLabel.redraw(`${state.keyClosed}`);
    live.lever.rotation.z = 0.75 * (1 - motion.key);
    live.unknown.visible = state.lab === 1;
    live.wire.visible = state.lab === 2;
    live.contact.position.x = posts.R2.position.x = contactX();
    live.hot.position.x = (contactX() - 2.5) / 2;
    live.hot.scale.y = contactX() + 2.5;
    live.hot.material.emissiveIntensity = heat * 2.2;

    layCables();
    const cables = [...stage.tubes.values()], moving = (amps) => state.showElectrons && Math.abs(amps) > 1e-4;
    flows.forEach((dots, i) => dots.set(cables[i] && moving(state.live.wires[i]) ? cables[i].curve : null, motion.phases[i]));
    const { x, z } = PARTS.specimen, y = state.lab === 1 ? 0.55 : 0.52;
    specimenFlow.set(moving(state.live.specimen) ? new THREE.LineCurve3(new THREE.Vector3(x - 2.5, y, z + 0.12), new THREE.Vector3(x + contactX(), y, z + 0.12)) : null, motion.specimen);

    for (const [name, made] of Object.entries(posts)) made.highlight(state.selected === name || pointer.hovered === name);
    loose?.dispose(); loose = null;
    if (pointer.dragging && state.selected && pointer.point) stage.scene.add((loose = Kit3D.tube([socket(state.selected, state.wires.length), pointer.point], { color: "#64748b", plugs: false })));
    if (next) {
      const { label, x: at, z: depth, size } = PARTS[next];
      stage.callout(new THREE.Vector3(at, size[1], depth), `Step ${names.indexOf(next) + 1} of ${names.length}: place the ${label.replace(/^[A-Z](?=[a-z])/, (letter) => letter.toLowerCase())}`, "Tap the dashed outline or its button");
    } else stage.callout(null);
  }
  return stage;
}
