// 3D bench kit for Virtual Labs simulations. Needs three.min.js and kit.js before it.
// Copy unchanged; build your apparatus in apparatus.js. Units: 1 = 10 cm. y is up and the bench top is y = 0.
// The fronts of instruments face +z, towards the student.
const Kit3D = (() => {
  const { Vector3, Box3, Group, Mesh } = THREE;
  const ISOMETRIC = new THREE.Spherical(40, Math.acos(1 / Math.sqrt(3)), Math.PI / 4); // equal angles to all three axes
  const FRONT = new THREE.Spherical(40, 1.2, 0.22); // for reading an instrument
  const cache = {};
  const once = (key, make) => (cache[key] ??= make());

  // ---------- Materials ----------
  const standard = (key, options) => once(key, () => new THREE.MeshStandardMaterial(options));
  const mat = {
    steel: () => standard("steel", { color: "#c9d1da", metalness: 1, roughness: 0.28 }),
    brass: () => standard("brass", { color: "#e9bd55", metalness: 0.75, roughness: 0.32 }),
    copper: () => standard("copper", { color: "#d9804f", metalness: 0.75, roughness: 0.34 }),
    plastic: (color = "#e8edf3") => standard(`plastic${color}`, { color, roughness: 0.45 }),
    rubber: (color = "#1f2937") => standard(`rubber${color}`, { color, roughness: 0.85 }),
    wood: () => once("wood", () => new THREE.MeshStandardMaterial({ map: grain(), roughness: 0.62 })),
    glass: () => once("glass", () => new THREE.MeshPhysicalMaterial({ color: "#dbeafe", transparent: true, opacity: 0.24, roughness: 0.04, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })),
    liquid: (color = "#38bdf8") => once(`liquid${color}`, () => new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity: 0.5, roughness: 0.08, depthWrite: false })),
    cable: (color) => standard(`cable${color}`, { color, roughness: 0.45, transparent: true }), // fades while the student looks at one part
    glow: (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.4 }), // its own copy: set emissiveIntensity
  };
  function grain() {
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    canvas.width = 512; canvas.height = 256;
    ctx.fillStyle = "#c99d63"; ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 70; i++) {
      const y = (i * 256) / 70 + Math.sin(i * 7) * 2;
      ctx.strokeStyle = i % 3 ? "rgba(120,78,36,.20)" : "rgba(255,226,180,.25)"; ctx.lineWidth = 1 + (i % 4) * 0.5;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(170, y + Math.sin(i) * 7, 340, y - Math.cos(i) * 7, 512, y); ctx.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  // ---------- Shapes. x, y, z is the centre of the base, so a shape at y = 0 stands on the bench ----------
  function mesh(geometry, material, x = 0, y = 0, z = 0) {
    const made = new Mesh(geometry, material);
    made.position.set(x, y, z);
    made.castShadow = made.receiveShadow = material.opacity === 1;
    return made;
  }
  function box(w, h, d, material, x = 0, y = 0, z = 0, radius = 0.06) {
    return mesh(new THREE.RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w / 2.1, h / 2.1, d / 2.1)), material, x, y + h / 2, z);
  }
  function rod(radius, h, material, x = 0, y = 0, z = 0, topRadius = radius) {
    return mesh(new THREE.CylinderGeometry(topRadius, radius, h, 40), material, x, y + h / 2, z);
  }
  // A vessel turned around its axis. profile: [[radius, height], ...] from the bottom up.
  const turned = (profile, material, x = 0, y = 0, z = 0) => mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 48), material, x, y, z);

  // Cylindrical glass with liquid in it. setLevel(0 to 1).
  function vessel(radius, h, color, x = 0, y = 0, z = 0) {
    const group = new Group(), inner = radius - 0.05;
    group.position.set(x, y, z);
    const glass = turned([[0, 0], [radius, 0], [radius, h], [radius + 0.04, h + 0.03], [inner, h + 0.03], [inner, 0.05], [0, 0.05]], mat.glass());
    const liquid = mesh(new THREE.CylinderGeometry(inner - 0.015, inner - 0.015, 1, 48).translate(0, 0.5, 0), mat.liquid(color), 0, 0.06, 0);
    glass.renderOrder = 2; liquid.renderOrder = 1;
    group.add(glass, liquid);
    group.setLevel = (level) => { liquid.visible = level > 0.002; liquid.scale.y = Math.max(0.002, Kit.clamp(level)) * (h - 0.08); };
    group.setLevel(0);
    return group;
  }

  // A flat surface facing +z, painted with the 2D kit. paint(ctx, w, h) works in units of 1/100. Call redraw(key): it repaints only when key changes.
  function face(w, h, paint, x, y, z, { glow = 0.25, sharpness = 3.2 } = {}) {
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    canvas.width = Math.round(w * 100 * sharpness); canvas.height = Math.round(h * 100 * sharpness);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
    const made = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: "#ffffff", emissiveIntensity: glow, roughness: 0.55, transparent: true }), x, y + h / 2, z);
    made.castShadow = false; made.receiveShadow = false;
    made.userData.flat = true;
    let last;
    made.redraw = (key = "") => {
      if (key === last) return;
      last = key;
      ctx.setTransform(sharpness, 0, 0, sharpness, 0, 0);
      ctx.clearRect(0, 0, w * 100, h * 100);
      paint(ctx, w * 100, h * 100);
      texture.needsUpdate = true;
    };
    made.redraw();
    return made;
  }
  // Text lying on a horizontal surface, or standing if flat is false.
  function print(content, w, h, x, y, z, { size = 18, color = "#0f172a", flat = true } = {}) {
    const made = face(w, h, (ctx, W, H) => Kit.text(ctx, content, W / 2, H / 2 + size * 0.36, { size, color, weight: "bold", align: "center" }), x, y - h / 2, z, { glow: 0 });
    if (flat) { made.rotation.x = -Math.PI / 2; made.position.y = y + 0.008; }
    return made;
  }

  function knob(radius, x, y, z) { // turns about z; set with turn(0 to 1)
    const group = new Group(), body = rod(radius, 0.26, mat.rubber("#111827"), 0, 0, 0, radius * 0.88);
    body.rotation.x = Math.PI / 2; body.position.set(0, 0, 0.13);
    const pointer = box(0.05, radius * 0.75, 0.03, mat.plastic("#f8fafc"), 0, radius * 0.15, 0.27, 0.01);
    group.add(body, pointer);
    group.position.set(x, y, z);
    group.turn = (fraction) => { group.rotation.z = Math.PI * (0.75 - 1.5 * Kit.clamp(fraction)); };
    group.turn(0);
    return group;
  }
  // Binding post. A cable ends at its top; the invisible ball makes it easy to touch.
  function post(id, color, x, y, z) {
    const group = new Group();
    group.position.set(x, y, z);
    group.add(rod(0.17, 0.06, mat.steel()), rod(0.12, 0.2, mat.plastic(color), 0, 0.06), rod(0.06, 0.08, mat.brass(), 0, 0.26));
    const ball = mesh(once("ball", () => new THREE.SphereGeometry(0.36, 12, 8)), once("hidden", () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, color: "#2563eb" })).clone(), 0, 0.18, 0);
    ball.userData = { id, helper: true };
    group.add(ball);
    group.highlight = (on) => { ball.material.opacity = on ? 0.35 : 0; };
    return group;
  }

  // ---------- Cables and pipes ----------
  // points: Vector3 list. Returns a group with the curve; dispose() it before building a new one.
  function tube(points, { color = "#dc2626", radius = 0.055, material = mat.cable(color), plugs = true } = {}) {
    const group = new Group(), curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
    group.add(mesh(new THREE.TubeGeometry(curve, 72, radius, 10), material));
    if (plugs) for (const end of [points[0], points.at(-1)]) group.add(rod(radius * 1.9, 0.24, material, end.x, end.y - 0.12, end.z, radius * 1.6));
    Object.assign(group, { curve, radius, dispose() { group.removeFromParent(); group.children.forEach((child) => child.geometry.dispose()); } });
    return group;
  }
  // An arc between two posts, bulging sideways by swing.
  function arc(a, b, height, swing = 0) {
    const across = new Vector3(a.z - b.z, 0, b.x - a.x).normalize();
    const part = (t, y) => new Vector3().lerpVectors(a, b, t).addScaledVector(across, swing * Math.sin(Math.PI * t)).setY(y), top = Math.max(a.y, b.y) + height;
    const side = new Vector3(b.x - a.x, 0, b.z - a.z).normalize().addScaledVector(across, swing).normalize().multiplyScalar(0.3); // leaves the plug sideways, so plugs can be stacked
    return [a, a.clone().add(side).setY(a.y + 0.05), part(0.25, top * 0.9), part(0.5, top), part(0.75, top * 0.9), b.clone().sub(side).addScaledVector(across, swing * 0.6).setY(b.y + 0.05), b];
  }
  // Dots moving along a curve. set(curve or null, phase): phase grows with time × rate, negative for the other way.
  function flow({ color = "#facc15", radius = 0.085, spacing = 0.42, max = 60 } = {}) {
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(radius, 12, 8), standard(`flow${color}`, { color, emissive: color, emissiveIntensity: 0.45, roughness: 0.4, transparent: true }), max);
    const place = new THREE.Matrix4(), at = new Vector3();
    dots.frustumCulled = false; dots.count = 0; dots.userData.helper = true;
    dots.set = (curve, phase) => {
      const count = curve ? Math.min(max, Math.max(1, Math.round(curve.getLength() / spacing))) : 0;
      dots.count = count;
      for (let i = 0; i < count; i++) { curve.getPointAt((((i + phase) / count) % 1 + 1) % 1, at); dots.setMatrixAt(i, place.makeTranslation(at.x, at.y, at.z)); }
      dots.instanceMatrix.needsUpdate = true;
    };
    return dots;
  }
  // Bubbles rising in a vessel. step(dt, rate per second, height of the surface above the source).
  function bubbles(radius, x, y, z, max = 60) {
    const cloud = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), once("bubble", () => new THREE.MeshPhysicalMaterial({ color: "#ffffff", transparent: true, opacity: 0.75, roughness: 0.05 })), max);
    const pool = [], place = new THREE.Matrix4();
    let due = 0;
    cloud.position.set(x, y, z); cloud.frustumCulled = false; cloud.count = 0; cloud.userData.helper = true;
    cloud.step = (dt, rate, height) => {
      due = Math.min(3, due + rate * dt);
      while (due >= 1) { due--; if (pool.length < max) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * radius; pool.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0, r: 0.018 + Math.random() * 0.035 }); } }
      for (let i = pool.length - 1; i >= 0; i--) { pool[i].y += (0.5 + pool[i].r * 14) * dt; if (pool[i].y + pool[i].r > height) pool.splice(i, 1); }
      cloud.count = pool.length;
      pool.forEach((b, i) => cloud.setMatrixAt(i, place.makeScale(b.r, b.r, b.r).setPosition(b.x, b.y, b.z)));
      cloud.instanceMatrix.needsUpdate = true;
    };
    return cloud;
  }

  // Dashed outline of a part that is still to be placed.
  function ghost(id, [w, h, d], x, z) {
    const group = new Group(), shape = new THREE.BoxGeometry(w, h, d);
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(shape), new THREE.LineDashedMaterial({ color: "#64748b", dashSize: 0.16, gapSize: 0.11 }));
    lines.computeLineDistances();
    const fill = new Mesh(shape, new THREE.MeshBasicMaterial({ color: "#94a3b8", transparent: true, opacity: 0.08, depthWrite: false }));
    fill.userData = { id, helper: true };
    group.add(lines, fill);
    group.position.set(x, h / 2 + 0.01, z);
    group.activate = (on) => { lines.material.color.set(on ? "#0f172a" : "#94a3b8"); fill.material.opacity = on ? 0.16 : 0.05; };
    return group;
  }

  // ---------- Stage ----------
  // bench: [width, depth]. height: of the tallest part. update(seconds, dt) runs before every frame.
  // canDrag(id): dragging this id calls onDown, onMove, onUp. Any other id calls onTap. Dragging elsewhere turns the view.
  function stage(canvas, { bench: [benchWidth, benchDepth], height = 3, update, canDrag = () => false, onDown, onMove, onUp, onTap }) {
    const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120), parts = new Map(), tubes = new Map();
    const callout = Object.assign(document.createElement("div"), { className: "callout", hidden: true });
    canvas.after(callout);
    const nothing = { scene, parts, tubes, failed: true, add: (name, group) => parts.set(name, group), cable: (name) => tubes.set(name, { curve: null }), clearCables: () => tubes.clear(), focus() {}, zoomBy() {}, callout() {}, check: () => ["WebGL is not available, nothing was checked"] };
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch {
      canvas.hidden = true;
      const note = Object.assign(document.createElement("p"), { className: "empty", textContent: "This browser cannot show 3D. Turn on hardware acceleration or use another browser. The controls and readings still work." });
      canvas.after(note);
      const tick = (now) => { update?.(now / 1000, 0.016); requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      return nothing;
    }
    const small = matchMedia("(pointer: coarse)").matches;
    let ratio = Math.min(2, Math.max(small ? 1 : 1.5, window.devicePixelRatio || 1)); // extra pixels keep edges smooth on ordinary monitors
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    const room = new THREE.PMREMGenerator(renderer);
    scene.environment = room.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.5;
    const sun = new THREE.DirectionalLight("#ffffff", 2.2), reach = Math.hypot(benchWidth, benchDepth) / 2 + 1;
    sun.position.set(-5, 14, 9); sun.castShadow = true;
    sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 40 });
    sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
    scene.add(sun);
    const top = box(benchWidth, 0.3, benchDepth, mat.plastic("#dfe5ec"), 0, -0.3, 0, 0.08);
    top.castShadow = false;
    scene.add(top);

    const controls = new THREE.OrbitControls(camera, canvas);
    Object.assign(controls, { enableDamping: !Kit.reducedMotion.matches, dampingFactor: 0.12, zoomToCursor: true, minPolarAngle: 0.25, maxPolarAngle: 1.42, screenSpacePanning: true });
    const middle = new Vector3(0, height * 0.3, 0);
    const whole = new Box3(new Vector3(-benchWidth / 2, -0.3, -benchDepth / 2), new Vector3(benchWidth / 2, height, benchDepth / 2));
    let travel = null, focused = null, moved = false;

    // Pixels per unit that show the whole box from this direction.
    function scaleFor(region, angle, target, margin) {
      const probe = new THREE.OrthographicCamera(), corner = new Vector3();
      probe.position.setFromSpherical(angle).add(target); probe.lookAt(target); probe.updateMatrixWorld();
      let x = 0.01, y = 0.01;
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? region.max.x : region.min.x, i & 2 ? region.max.y : region.min.y, i & 4 ? region.max.z : region.min.z).applyMatrix4(probe.matrixWorldInverse);
        x = Math.max(x, Math.abs(corner.x)); y = Math.max(y, Math.abs(corner.y));
      }
      return Math.min(canvas.clientWidth / 2 / x, canvas.clientHeight / 2 / y) * margin;
    }
    function goal(name) {
      const part = parts.get(name);
      if (!part) return { target: middle.clone(), angle: ISOMETRIC.clone(), zoom: scaleFor(whole, ISOMETRIC, middle, 0.97) };
      const region = new Box3().setFromObject(part), target = region.getCenter(new Vector3());
      return { target, angle: FRONT.clone(), zoom: scaleFor(region, FRONT, target, 0.86) };
    }
    const angleNow = () => new THREE.Spherical().setFromVector3(new Vector3().subVectors(camera.position, controls.target));
    function setView({ target, angle, zoom }) {
      controls.target.copy(target);
      camera.position.setFromSpherical(angle).add(target);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    // Cables turn to glass while the student looks at one part, so that they never hide a reading.
    function fade(on) {
      for (const [key, material] of Object.entries(cache)) if (/^(cable|flow)/.test(key)) { material.opacity = on ? 0.12 : 1; material.depthWrite = !on; }
    }
    function focus(name = null) {
      focused = name; moved = false;
      fade(Boolean(parts.get(name)));
      const to = goal(name);
      if (Kit.reducedMotion.matches) return setView(to);
      travel = { from: { target: controls.target.clone(), angle: angleNow(), zoom: camera.zoom }, to, t: 0 };
    }
    function zoomBy(factor) { travel = null; moved = true; camera.zoom = Kit.clamp(camera.zoom * factor, controls.minZoom, controls.maxZoom); camera.updateProjectionMatrix(); }
    controls.addEventListener("start", () => { travel = null; moved = true; });

    function fit() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      Object.assign(camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
      const base = goal(null).zoom;
      controls.minZoom = base * 0.7; controls.maxZoom = Math.max(base * 9, 260);
      if (!moved) { travel = null; setView(goal(focused)); } else camera.updateProjectionMatrix();
    }
    new ResizeObserver(fit).observe(canvas);

    // ---------- Pointer ----------
    const ray = new THREE.Raycaster(), spot = new THREE.Vector2(), plane = new THREE.Plane();
    let pressed = null;
    function aim(event) {
      const area = canvas.getBoundingClientRect();
      spot.set(((event.clientX - area.left) / area.width) * 2 - 1, 1 - ((event.clientY - area.top) / area.height) * 2);
      ray.setFromCamera(spot, camera);
    }
    function pick(event) {
      aim(event);
      let solid = null, front = Infinity;
      for (const { object, distance } of ray.intersectObjects(scene.children, true)) {
        let node = object, id, shown = true;
        for (let up = object; up; up = up.parent) shown &&= up.visible;
        if (!shown) continue;
        while (node && (id = node.userData.id) === undefined) node = node.parent;
        // A terminal wins over the part just in front of it; otherwise the nearest thing decides.
        if (distance > front + 0.7) break;
        if (id !== undefined && canDrag(id)) return id;
        if (solid === null && !object.isLine) { solid = id ?? ""; front = distance; }
      }
      return solid || null;
    }
    const worldPoint = (event, through) => { aim(event); plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new Vector3()), through); return ray.ray.intersectPlane(plane, new Vector3()) ?? through.clone(); };
    canvas.addEventListener("pointerdown", (event) => {
      if (pressed) { if (pressed.drag) onUp?.(null); pressed = null; controls.enabled = true; return; } // a second finger: pinch
      const id = event.button === 0 ? pick(event) : null;
      pressed = { id, x: event.clientX, y: event.clientY, lastX: event.clientX, drag: id !== null && canDrag(id), pointer: event.pointerId };
      if (!pressed.drag) return;
      controls.enabled = false;
      const hit = ray.intersectObjects(scene.children, true)[0];
      pressed.through = hit ? hit.point.clone() : middle.clone();
      canvas.setPointerCapture(event.pointerId);
      onDown?.(id, worldPoint(event, pressed.through));
    }, true);
    canvas.addEventListener("pointermove", (event) => {
      if (pressed?.drag) {
        onMove?.(pick(event), worldPoint(event, pressed.through), event.clientX - pressed.lastX);
        pressed.lastX = event.clientX;
      } else if (!pressed && event.pointerType === "mouse") {
        const id = pick(event);
        canvas.style.cursor = id === null ? "grab" : "pointer";
        onMove?.(id, null, 0);
      }
    });
    const release = (event, cancelled) => {
      if (!pressed || pressed.pointer !== event.pointerId) return;
      const { id, x, y, drag } = pressed;
      pressed = null; controls.enabled = true;
      if (drag) onUp?.(cancelled ? null : pick(event));
      else if (!cancelled && id !== null && Math.hypot(event.clientX - x, event.clientY - y) < 8) onTap?.(id);
    };
    canvas.addEventListener("pointerup", (event) => release(event, false));
    canvas.addEventListener("pointercancel", (event) => release(event, true));

    // ---------- Loop ----------
    let last = 0, slow = 0, onScreen = true, note = null;
    new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; }).observe(canvas);
    renderer.setAnimationLoop((now) => {
      const gap = now - last, dt = Math.min(0.05, gap / 1000);
      last = now;
      update?.(now / 1000, dt);
      if (!onScreen) return;
      if (travel) {
        travel.t = Math.min(1, travel.t + dt / 0.6);
        const t = Kit.ease(travel.t), { from, to } = travel, mix = THREE.MathUtils.lerp;
        setView({ target: from.target.clone().lerp(to.target, t), angle: new THREE.Spherical(40, mix(from.angle.phi, to.angle.phi, t), mix(from.angle.theta, to.angle.theta, t)), zoom: Math.exp(mix(Math.log(from.zoom), Math.log(to.zoom), t)) });
        if (travel.t === 1) travel = null;
      }
      controls.update();
      // A slow device gets fewer pixels. It never goes back up, which would flicker.
      slow = gap > 30 && gap < 200 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 45 && ratio > 1) { ratio = Math.max(1, ratio - 0.5); slow = 0; renderer.setPixelRatio(ratio); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); }
      if (note) {
        const at = note.clone().project(camera), half = callout.offsetWidth / 2 + 6;
        callout.style.left = `${Kit.clamp(((at.x + 1) / 2) * canvas.clientWidth, half, canvas.clientWidth - half)}px`;
        callout.style.top = `${Kit.clamp(((1 - at.y) / 2) * canvas.clientHeight, callout.offsetHeight + 6, canvas.clientHeight - 6)}px`;
      }
      renderer.render(scene, camera);
    });
    fit();

    // ---------- Collisions ----------
    function solidParts() {
      const solids = [];
      scene.updateMatrixWorld(true);
      for (const [name, part] of parts) if (part.visible) part.traverseVisible((node) => { if (node.isMesh && !node.isInstancedMesh && !node.userData.helper) solids.push({ name, flat: node.userData.flat, box: new Box3().setFromObject(node, true) }); });
      return solids;
    }
    const nearEnd = (p, points) => p.distanceTo(points[0]) < 0.42 || p.distanceTo(points.at(-1)) < 0.42;
    function cableProblems({ name, radius, points }, solids, others) {
      const found = new Set(), free = points.filter((p) => !nearEnd(p, points));
      for (const p of points) if (p.y < radius - 0.01) found.add(`${name} passes through the bench`);
      for (const p of free) for (const solid of solids) if (solid.box.distanceToPoint(p) < radius * 0.8) found.add(`${name} passes through ${solid.name}`);
      for (const other of others) if (free.some((p) => other.points.some((q) => p.distanceTo(q) < (radius + other.radius) * 0.9))) found.add(`${name} and ${other.name} cross`);
      return found;
    }
    const run = ([name, { curve, radius }]) => ({ name, radius, points: curve.getSpacedPoints(120) });
    // Joins two points with a cable, at a height where it touches nothing. It keeps its height while it can, so it does not jump.
    // With no free height it swings a little to one side.
    const routes = new Map();
    function cable(name, a, b, { color, radius = 0.055, id, solids = solidParts() }) {
      const others = [...tubes].map(run), heights = Array.from({ length: 12 }, (_, i) => 0.5 + i * 0.2);
      const choices = [routes.get(name) ?? [0.7, 0], ...[0, 0.5, -0.5, 1, -1].flatMap((swing) => heights.map((height) => [height, swing]))];
      let best = null;
      for (const [height, swing] of choices) {
        const points = arc(a, b, height, swing), curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
        const count = cableProblems({ name, radius, points: curve.getSpacedPoints(120) }, solids, others).size;
        if (!best || count < best.count) best = { points, route: [height, swing], count };
        if (!count) break;
      }
      routes.set(name, best.route);
      const made = tube(best.points, { color, radius });
      made.userData.id = id;
      tubes.set(name, made); scene.add(made);
      return made;
    }
    function clearCables() { for (const made of tubes.values()) made.dispose(); tubes.clear(); }

    // Run check() in every state. It must return an empty list.
    function check() {
      const problems = new Set(), solids = solidParts(), size = new Vector3();
      for (const [name, part] of parts) {
        if (!part.visible) continue;
        const region = solids.filter((solid) => solid.name === name).reduce((all, { box: b }) => all.union(b), new Box3());
        if (region.min.y < -0.02) problems.add(`${name} sinks ${(-region.min.y).toFixed(2)} into the bench`);
        if (region.min.y > 0.02) problems.add(`${name} floats ${region.min.y.toFixed(2)} above the bench`);
        if (region.min.x < -benchWidth / 2 || region.max.x > benchWidth / 2 || region.min.z < -benchDepth / 2 || region.max.z > benchDepth / 2) problems.add(`${name} hangs over the edge of the bench`);
      }
      solids.forEach((a, i) => solids.slice(i + 1).forEach((b) => {
        const shared = a.box.clone().intersect(b.box);
        if (a.name !== b.name) { if (!shared.isEmpty() && Math.min(...shared.getSize(size)) > 0.01) problems.add(`${a.name} and ${b.name} collide`); return; }
        // Two visible surfaces in one plane flicker.
        for (const [axis, u, v] of [["x", "y", "z"], ["y", "x", "z"], ["z", "x", "y"]]) {
          const overlap = (k) => Math.min(a.box.max[k], b.box.max[k]) - Math.max(a.box.min[k], b.box.min[k]);
          if ((a.flat || b.flat) && Math.abs(a.box.max[axis] - b.box.max[axis]) < 0.002 && overlap(u) > 0.05 && overlap(v) > 0.05) problems.add(`${a.name}: two surfaces share one plane and will flicker`);
        }
      }));
      const runs = [...tubes].map(run);
      runs.forEach((one, i) => { for (const problem of cableProblems(one, solids, runs.slice(i + 1))) problems.add(problem); });
      return [...problems];
    }
    return {
      scene, parts, tubes, cable, clearCables, focus, zoomBy, check,
      add(name, group) { parts.set(name, group); scene.add(group); return group; },
      callout(at, title, detail) { note = at; callout.hidden = !at; if (at && callout.dataset.text !== title + detail) { callout.dataset.text = title + detail; callout.replaceChildren(Object.assign(document.createElement("strong"), { textContent: title }), detail); } },
    };
  }
  // A part dropping into place. progress runs from 0 to 1.
  function dropIn(group, progress) { group.visible = progress > 0; group.position.y = (1 - Kit.ease(progress)) * 1.6; }

  return { stage, mat, mesh, box, rod, turned, vessel, face, print, knob, post, tube, arc, flow, bubbles, ghost, dropIn };
})();
