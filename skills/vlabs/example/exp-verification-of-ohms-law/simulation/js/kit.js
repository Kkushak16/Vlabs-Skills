// Bench kit for Virtual Labs simulations. Copy this file and css/bench.css into a new
// experiment unchanged; write the apparatus and the model in your own files.
// Drawing functions take a 2D context and logical bench units (see Kit.stage).
const Kit = (() => {
  const INK = "#0f172a", SLATE = "#334155", MUTED = "#64748b", LINE = "#cbd5e1";
  const FONT = "Arial, Helvetica, sans-serif";
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const ease = (t) => 1 - (1 - clamp(t)) ** 3;

  // ---------- Stage: sharp canvas with zoom, animation loop, pointer in bench units ----------
  // draw(ctx, seconds, dt) paints a frame. hits() lists {id, x, y, w, h} or {id, x, y, r}; the last match wins.
  // canDrag(id): dragging this id calls onDown, onMove, onUp. Any other id calls onTap. Dragging elsewhere moves the view.
  // Wheel or pinch zooms. focus({x, y, w, h}) shows one part closely, focus(null) the whole bench.
  function stage(canvas, { width, height, draw, hits = () => [], canDrag = () => false, onDown, onMove, onUp, onTap }) {
    const ctx = canvas.getContext("2d"), fingers = new Map();
    const cam = { zoom: 1, x: width / 2, y: height / 2 }, goal = { ...cam };
    let pressed = null, pinch = 0, last = 0;
    const base = () => Math.min(canvas.width / width, canvas.height / height);
    const settle = (c) => { // keeps the bench in view
      c.zoom = clamp(c.zoom, 1, 8);
      for (const [axis, length, pixels] of [["x", width, canvas.width], ["y", height, canvas.height]]) {
        const half = pixels / (base() * c.zoom) / 2;
        c[axis] = half * 2 >= length ? length / 2 : clamp(c[axis], half, length - half);
      }
    };
    const view = () => {
      const scale = base() * cam.zoom;
      return { scale, left: canvas.width / 2 - cam.x * scale, top: canvas.height / 2 - cam.y * scale };
    };
    const toBench = ({ clientX, clientY }) => {
      const area = canvas.getBoundingClientRect(), { scale, left, top } = view();
      return { x: ((clientX - area.left) * (canvas.width / area.width) - left) / scale, y: ((clientY - area.top) * (canvas.height / area.height) - top) / scale };
    };
    const jump = () => { settle(goal); Object.assign(cam, goal); };
    // Zooms and keeps the point under the finger or pointer where it is.
    const zoomAt = (factor, at) => {
      const before = toBench(at);
      goal.zoom = cam.zoom * factor; goal.x = cam.x; goal.y = cam.y; jump();
      const after = toBench(at);
      goal.x += before.x - after.x; goal.y += before.y - after.y; jump();
    };
    const fit = () => {
      const ratio = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      if (canvas.width && canvas.height) jump();
    };
    const hitAt = ({ x, y }) => hits().findLast((h) => (h.r ? Math.hypot(x - h.x, y - h.y) <= h.r : x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h))?.id ?? null;
    const middle = () => { const [a, b] = [...fingers.values()]; return { clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2, gap: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) }; };
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      fingers.set(event.pointerId, { clientX: event.clientX, clientY: event.clientY });
      if (fingers.size === 2) { if (pressed?.drag) onUp?.(null); pressed = null; pinch = middle().gap; return; }
      if (fingers.size > 2) return;
      const point = toBench(event), id = hitAt(point);
      pressed = { id, startX: event.clientX, startY: event.clientY, drag: id !== null && canDrag(id) };
      if (pressed.drag) onDown?.(id, point);
    });
    canvas.addEventListener("pointermove", (event) => {
      const before = fingers.get(event.pointerId), point = toBench(event);
      const dx = before ? event.clientX - before.clientX : 0, dy = before ? event.clientY - before.clientY : 0;
      const centre = fingers.size === 2 ? middle() : null;
      if (before) fingers.set(event.pointerId, { clientX: event.clientX, clientY: event.clientY });
      if (centre) {
        const now = middle(), from = toBench(centre), to = toBench(now);
        goal.x = cam.x + from.x - to.x; goal.y = cam.y + from.y - to.y; goal.zoom = cam.zoom; jump();
        zoomAt(now.gap / (pinch || now.gap), now);
        pinch = now.gap;
      } else if (before && pressed && !pressed.drag) {
        const pixels = canvas.width / canvas.getBoundingClientRect().width / view().scale;
        Object.assign(goal, { zoom: cam.zoom, x: cam.x - dx * pixels, y: cam.y - dy * pixels }); jump();
      } else {
        const id = hitAt(point);
        canvas.style.cursor = id !== null ? "pointer" : cam.zoom > 1 ? "grab" : "default";
        onMove?.(id, point, dx);
      }
    });
    const release = (event, cancelled) => {
      if (!fingers.delete(event.pointerId) || !pressed) return;
      const { id, startX, startY, drag } = pressed;
      pressed = null;
      if (drag) onUp?.(cancelled ? null : hitAt(toBench(event)));
      else if (!cancelled && id !== null && Math.hypot(event.clientX - startX, event.clientY - startY) < 8) onTap?.(id);
    };
    canvas.addEventListener("pointerup", (event) => release(event, false));
    canvas.addEventListener("pointercancel", (event) => release(event, true));
    canvas.addEventListener("wheel", (event) => { event.preventDefault(); zoomAt(Math.exp(-event.deltaY * 0.0015), event); }, { passive: false });
    new ResizeObserver(fit).observe(canvas);
    fit();
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000), glide = reducedMotion.matches ? 1 : 1 - Math.exp(-dt * 9);
      last = now;
      for (const key of ["zoom", "x", "y"]) cam[key] += (goal[key] - cam[key]) * glide;
      const { scale, left, top } = view();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, left, top);
      draw(ctx, now / 1000, dt);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    return {
      zoomBy(factor) { goal.zoom = goal.zoom * factor; settle(goal); },
      focus(area) {
        if (area) Object.assign(goal, { zoom: Math.min(canvas.width / area.w, canvas.height / area.h) * 0.86 / base(), x: area.x + area.w / 2, y: area.y + area.h / 2 });
        else Object.assign(goal, { zoom: 1, x: width / 2, y: height / 2 });
        settle(goal);
      },
    };
  }

  // ---------- Text with <sub> and <sup> ----------
  function text(ctx, content, x, y, { size = 14, color = INK, weight = "normal", align = "left", font = FONT } = {}) {
    let level = 0;
    const pieces = String(content).split(/(<\/?su[bp]>)/).flatMap((piece) => {
      if (piece === "<sub>") level = 1;
      else if (piece === "<sup>") level = -1;
      else if (/^<\/su[bp]>$/.test(piece)) level = 0;
      else if (piece) return [{ piece, level }];
      return [];
    });
    const style = (p) => { ctx.font = `${weight} ${p.level ? size * 0.72 : size}px ${font}`; };
    ctx.save();
    ctx.fillStyle = color;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const total = pieces.reduce((sum, p) => { style(p); return sum + ctx.measureText(p.piece).width; }, 0);
    let at = align === "center" ? x - total / 2 : align === "right" ? x - total : x;
    for (const p of pieces) { style(p); ctx.fillText(p.piece, at, y + p.level * size * (p.level > 0 ? 0.22 : 0.38)); at += ctx.measureText(p.piece).width; }
    ctx.restore();
    return total;
  }

  // ---------- Materials ----------
  function gradient(ctx, x0, y0, x1, y1, colors) {
    const fill = ctx.createLinearGradient(x0, y0, x1, y1);
    colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color));
    return fill;
  }
  const METALS = {
    steel: ["#64748b", "#e2e8f0", "#f8fafc", "#94a3b8", "#475569"],
    brass: ["#92610f", "#f3d27a", "#fff3c4", "#d49b2a", "#7c4f0a"],
    copper: ["#7c2d12", "#ea9a6b", "#ffe0cc", "#c2602f", "#6b240d"],
    dark: ["#0f172a", "#475569", "#64748b", "#1e293b", "#0f172a"],
  };
  function box(ctx, x, y, w, h, { radius = 8, fill = "#fff", stroke = SLATE, line = 1.5, dash = [] } = {}) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.setLineDash(dash); ctx.stroke(); }
    ctx.restore();
  }
  // Soft contact shadow under anything that stands on the bench.
  function shadow(ctx, x, y, w, depth = 9) {
    ctx.save();
    ctx.translate(x + w / 2, y);
    ctx.scale(1, depth / (w / 2));
    const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, w / 2);
    fill.addColorStop(0, "rgba(15,23,42,.32)");
    fill.addColorStop(1, "rgba(15,23,42,0)");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function bench(ctx, y, width, depth = 60) {
    ctx.fillStyle = gradient(ctx, 0, y, 0, y + depth, ["#f1f5f9", "#dbe3ec", "#b8c4d3"]);
    ctx.fillRect(-width, y, width * 3, depth * 9); // reaches past the edges when the canvas has another shape
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(-width, y, width * 3, 1.5);
  }
  // A metal part. vertical: true for upright cylinders and rods.
  function metal(ctx, x, y, w, h, { kind = "steel", vertical = true, radius = 4 } = {}) {
    box(ctx, x, y, w, h, { radius, line: 1, stroke: "rgba(15,23,42,.55)", fill: vertical ? gradient(ctx, x, 0, x + w, 0, METALS[kind]) : gradient(ctx, 0, y, 0, y + h, METALS[kind]) });
  }
  function wood(ctx, x, y, w, h, radius = 5) {
    box(ctx, x, y, w, h, { radius, stroke: "#7c5a35", fill: gradient(ctx, 0, y, 0, y + h, ["#e7c99b", "#d3ab72", "#b98a50"]) });
    ctx.save();
    ctx.strokeStyle = "rgba(124,90,53,.25)";
    for (let line = y + 7; line < y + h - 3; line += 8) { ctx.beginPath(); ctx.moveTo(x + 6, line); ctx.bezierCurveTo(x + w * 0.3, line + 4, x + w * 0.6, line - 4, x + w - 6, line + 1); ctx.stroke(); }
    ctx.restore();
  }
  // Upright glass vessel. Contents go between back and front: glass(...,"back"); liquid(...); glass(...,"front").
  function glass(ctx, x, y, w, h, side, rim = Math.min(14, w * 0.08)) {
    ctx.save();
    if (side === "back") {
      ctx.fillStyle = gradient(ctx, x, 0, x + w, 0, ["rgba(148,163,184,.30)", "rgba(241,245,249,.18)", "rgba(148,163,184,.30)"]);
      ctx.beginPath(); ctx.roundRect(x, y, w, h, [0, 0, 14, 14]); ctx.fill();
      ctx.strokeStyle = "rgba(100,116,139,.55)"; ctx.beginPath(); ctx.ellipse(x + w / 2, y, w / 2, rim, 0, Math.PI, Math.PI * 2); ctx.stroke();
    } else {
      ctx.strokeStyle = "rgba(71,85,105,.75)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, [0, 0, 14, 14]); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x + w / 2, y, w / 2, rim, 0, 0, Math.PI); ctx.stroke();
      ctx.fillStyle = gradient(ctx, x + w * 0.06, 0, x + w * 0.2, 0, ["rgba(255,255,255,0)", "rgba(255,255,255,.65)", "rgba(255,255,255,0)"]);
      ctx.fillRect(x + w * 0.06, y + 10, w * 0.14, h - 24);
    }
    ctx.restore();
  }
  // Liquid filling a vessel to `level` (0 to 1) with a moving surface. rgb: "20,184,166".
  function liquid(ctx, x, y, w, h, level, rgb, time = 0) {
    if (level <= 0) return;
    const top = y + h * (1 - clamp(level)), swing = reducedMotion.matches ? 0 : Math.sin(time * 2) * 1.2;
    ctx.save();
    ctx.fillStyle = gradient(ctx, x, 0, x + w, 0, [`rgba(${rgb},.50)`, `rgba(${rgb},.24)`, `rgba(${rgb},.50)`]);
    ctx.beginPath(); ctx.roundRect(x + 2, top, w - 4, y + h - top - 2, [0, 0, 12, 12]); ctx.fill();
    ctx.fillStyle = `rgba(${rgb},.42)`; ctx.strokeStyle = `rgba(${rgb},.9)`;
    ctx.beginPath(); ctx.ellipse(x + w / 2, top, w / 2 - 2, Math.min(9, w * 0.05) + swing, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function graduations(ctx, x, y, h, from, to, step, { unit = "", side = 1 } = {}) {
    for (let value = from; value <= to + step / 1e6; value += step) {
      const at = y + (h * (value - from)) / (to - from);
      ctx.strokeStyle = SLATE; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, at); ctx.lineTo(x + 9 * side, at); ctx.stroke();
      text(ctx, `${Number(value.toFixed(6))}${unit}`, x + 13 * side, at + 4, { size: 11, color: SLATE, align: side > 0 ? "left" : "right" });
    }
  }
  function flame(ctx, x, y, size, time) {
    if (size <= 0) return;
    const flicker = reducedMotion.matches ? 0 : Math.sin(time * 17) * 0.06 + Math.sin(time * 29) * 0.04;
    for (const [scale, color] of [[1, "rgba(249,115,22,.55)"], [0.68, "rgba(251,191,36,.8)"], [0.36, "rgba(96,165,250,.9)"]]) {
      const h = size * scale * (1 + flicker), w = size * 0.3 * scale;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(x - w, y); ctx.bezierCurveTo(x - w * 1.3, y - h * 0.5, x - w * 0.2, y - h * 0.6, x, y - h); ctx.bezierCurveTo(x + w * 0.2, y - h * 0.6, x + w * 1.3, y - h * 0.5, x + w, y); ctx.fill();
    }
  }

  // ---------- Instruments ----------
  function panel(ctx, x, y, w, h, title) {
    ctx.save();
    ctx.shadowColor = "rgba(15,23,42,.18)"; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
    box(ctx, x, y, w, h, { radius: 10, stroke: null, fill: "#e2e8f0" });
    ctx.restore();
    box(ctx, x, y, w, h, { radius: 10, stroke: "#64748b", line: 1.8, fill: gradient(ctx, x, y, x + w, y + h, ["#ffffff", "#f1f5f9", "#cbd5e1"]) });
    for (const [sx, sy] of [[x + 11, y + 11], [x + w - 11, y + 11], [x + 11, y + h - 11], [x + w - 11, y + h - 11]]) {
      ctx.fillStyle = "#94a3b8"; ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
    }
    if (title) text(ctx, title, x + w / 2, y + 23, { size: 14, weight: "bold", align: "center" });
  }
  function display(ctx, x, y, w, h, value, { on = true, color = "#f8fafc" } = {}) {
    box(ctx, x, y, w, h, { radius: 5, stroke: "#475569", fill: gradient(ctx, 0, y, 0, y + h, ["#0b1220", "#1e293b"]) });
    text(ctx, value, x + w / 2, y + h / 2 + h * 0.19, { size: h * 0.54, weight: "bold", align: "center", color: on ? color : "#64748b", font: "Consolas, 'Courier New', monospace" });
  }
  // Moving-pointer dial. value and range in the same unit.
  function dial(ctx, x, y, radius, value, min, max, { unit = "", ticks = 5 } = {}) {
    const from = Math.PI * 1.1, sweep = Math.PI * 0.8, angle = (v) => from + sweep * clamp((v - min) / (max - min), -0.05, 1.05);
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, radius * 1.1, Math.PI * 1.03, Math.PI * 1.97); ctx.closePath();
    ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = LINE; ctx.stroke();
    ctx.strokeStyle = SLATE;
    for (let i = 0; i <= ticks * 5; i++) {
      const a = from + (sweep * i) / (ticks * 5), major = i % 5 === 0, inner = radius * (major ? 0.82 : 0.9);
      ctx.lineWidth = major ? 1.6 : 0.8;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner); ctx.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius); ctx.stroke();
      if (major) text(ctx, min + ((max - min) * i) / (ticks * 5), x + Math.cos(a) * radius * 0.68, y + Math.sin(a) * radius * 0.68 + 4, { size: 10, align: "center", color: SLATE });
    }
    text(ctx, unit, x, y - radius * 0.3, { size: 13, weight: "bold", align: "center", color: MUTED });
    const a = angle(value);
    ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * radius * 0.94, y + Math.sin(a) * radius * 0.94); ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function knob(ctx, x, y, radius, fraction) {
    ctx.save();
    ctx.shadowColor = "rgba(15,23,42,.35)"; ctx.shadowBlur = 7; ctx.shadowOffsetY = 3;
    ctx.fillStyle = gradient(ctx, x - radius, y - radius, x + radius, y + radius, ["#94a3b8", "#334155", "#0f172a"]);
    ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const a = Math.PI * 0.75 + clamp(fraction) * Math.PI * 1.5;
    ctx.save();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * radius * 0.35, y + Math.sin(a) * radius * 0.35); ctx.lineTo(x + Math.cos(a) * radius * 0.82, y + Math.sin(a) * radius * 0.82); ctx.stroke();
    ctx.restore();
  }
  function lamp(ctx, x, y, on, color = "#22c55e") {
    ctx.save();
    if (on) { ctx.shadowColor = color; ctx.shadowBlur = 10; }
    ctx.fillStyle = on ? color : "#cbd5e1"; ctx.strokeStyle = SLATE;
    ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function terminal(ctx, x, y, { color = "#1e293b", sign = "", selected = false } = {}) {
    if (selected) { ctx.fillStyle = "rgba(37,99,235,.25)"; ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = gradient(ctx, x - 11, y - 11, x + 11, y + 11, ["#f8fafc", color, color]);
    ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#0b1220"; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
    if (sign) text(ctx, sign, x, y - 16, { size: 16, weight: "bold", align: "center", color });
  }

  // ---------- Cables, pipes and what flows in them ----------
  function curve(a, b, sag = 30 + Math.hypot(a.x - b.x, a.y - b.y) * 0.1) {
    return [a, { x: a.x, y: a.y + sag }, { x: b.x, y: b.y + sag }, b];
  }
  function along([p, q, r, s], t) {
    const u = 1 - t, mix = (k) => u ** 3 * p[k] + 3 * u * u * t * q[k] + 3 * u * t * t * r[k] + t ** 3 * s[k];
    return { x: mix("x"), y: mix("y") };
  }
  function cable(ctx, path, { color = "#dc2626", width = 7, plugs = true } = {}) {
    const [p, q, r, s] = path;
    const stroke = (style, line, dx = 0, dy = 0) => {
      ctx.strokeStyle = style; ctx.lineWidth = line;
      ctx.beginPath(); ctx.moveTo(p.x + dx, p.y + dy); ctx.bezierCurveTo(q.x + dx, q.y + dy, r.x + dx, r.y + dy, s.x + dx, s.y + dy); ctx.stroke();
    };
    ctx.save();
    ctx.lineCap = "round";
    stroke("rgba(15,23,42,.14)", width, 3, 6);
    stroke("rgba(15,23,42,.65)", width + 1.5);
    stroke(color, width);
    stroke("rgba(255,255,255,.45)", width * 0.25, -1, -1.5);
    if (plugs) for (const end of [p, s]) metal(ctx, end.x - 6, end.y - 3, 12, 17, { kind: "dark", radius: 3 });
    ctx.restore();
  }
  // Moving dots. phase grows with time × rate; pass a negative rate for the other direction.
  function flow(ctx, path, phase, { spacing = 26, color = "#facc15", radius = 3.4, sign = "" } = {}) {
    let length = 0;
    for (let i = 1, before = path[0]; i <= 16; i++) { const next = along(path, i / 16); length += Math.hypot(next.x - before.x, next.y - before.y); before = next; }
    const count = Math.max(1, Math.round(length / spacing));
    for (let i = 0; i < count; i++) {
      const { x, y } = along(path, (((i + phase) / count) % 1 + 1) % 1);
      ctx.fillStyle = color; ctx.strokeStyle = "rgba(15,23,42,.55)"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (sign) text(ctx, sign, x, y + radius * 0.75, { size: radius * 2.4, weight: "bold", align: "center" });
    }
  }
  // Rising bubbles or drifting particles. Keep one pool per source and call it every frame.
  function bubbles(ctx, pool, dt, { x, y, w, top, rate, rgb = "255,255,255", max = 90 }) {
    if (rate > 0 && pool.length < max && Math.random() < rate * dt) pool.push({ x: x + Math.random() * w, y, r: 1.5 + Math.random() * 3, wobble: Math.random() * 6 });
    for (let i = pool.length - 1; i >= 0; i--) {
      const b = pool[i];
      b.y -= (28 + b.r * 13) * dt;
      if (b.y < top) { pool.splice(i, 1); continue; }
      const bx = b.x + Math.sin(b.y / 11 + b.wobble) * 2.5;
      ctx.fillStyle = `rgba(${rgb},.55)`; ctx.strokeStyle = "rgba(51,65,85,.5)"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(bx, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.beginPath(); ctx.arc(bx - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.28, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ---------- Prompts on the bench ----------
  function ghost(ctx, x, y, w, h, label, active) {
    box(ctx, x, y, w, h, { radius: 10, dash: [8, 6], line: active ? 2 : 1.2, stroke: active ? INK : "#94a3b8", fill: active ? "rgba(226,232,240,.45)" : "rgba(241,245,249,.35)" });
    if (label) text(ctx, label, x + w / 2, y + h / 2 + 5, { size: 13, weight: "bold", align: "center", color: active ? INK : "#94a3b8" });
  }
  function callout(ctx, x, y, title, detail) {
    ctx.save();
    ctx.font = `bold 14px ${FONT}`;
    const w = Math.max(ctx.measureText(title).width, ctx.measureText(detail).width * 0.88) + 32;
    ctx.shadowColor = "rgba(15,23,42,.2)"; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
    box(ctx, x - w / 2, y, w, 48, { radius: 8, stroke: null });
    ctx.restore();
    box(ctx, x - w / 2, y, w, 48, { radius: 8, stroke: INK, fill: "#fff" });
    text(ctx, title, x, y + 20, { size: 14, weight: "bold", align: "center" });
    text(ctx, detail, x, y + 37, { size: 12, align: "center", color: SLATE });
  }
  // Draws a part dropping into place. progress runs from 0 to 1.
  function dropIn(ctx, progress, paint, height = 70) {
    if (progress <= 0) return;
    ctx.save();
    ctx.globalAlpha = clamp(progress * 1.6);
    ctx.translate(0, -(1 - ease(progress)) * height);
    paint();
    ctx.restore();
  }

  // ---------- Graph ----------
  function niceStep(span) {
    const raw = span / 5, power = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].find((m) => m * power >= raw) * power;
  }
  // axes: {label, max, min = 0}. series: {points: [[x, y]], color, line, dots, label}.
  function chart(canvas, { x, y, series, empty = "" }) {
    const ratio = Math.max(2, window.devicePixelRatio || 1), W = canvas.clientWidth || 800, H = canvas.clientHeight || 380;
    canvas.width = W * ratio; canvas.height = H * ratio;
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    const left = 70, right = W - 22, top = 40, bottom = H - 54, x0 = x.min ?? 0, y0 = y.min ?? 0;
    const px = (v) => left + ((v - x0) / (x.max - x0)) * (right - left), py = (v) => bottom - ((v - y0) / (y.max - y0)) * (bottom - top);
    const stepX = niceStep(x.max - x0), stepY = niceStep(y.max - y0), show = (v) => Number(v.toPrecision(6));
    ctx.lineWidth = 1; ctx.strokeStyle = "#e2e8f0";
    for (let v = Math.ceil(x0 / stepX) * stepX; v <= x.max * 1.0001; v += stepX) { ctx.beginPath(); ctx.moveTo(px(v), top); ctx.lineTo(px(v), bottom); ctx.stroke(); text(ctx, show(v), px(v), bottom + 18, { size: 12, align: "center", color: SLATE }); }
    for (let v = Math.ceil(y0 / stepY) * stepY; v <= y.max * 1.0001; v += stepY) { ctx.beginPath(); ctx.moveTo(left, py(v)); ctx.lineTo(right, py(v)); ctx.stroke(); text(ctx, show(v), left - 9, py(v) + 4, { size: 12, align: "right", color: SLATE }); }
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, bottom); ctx.lineTo(right, bottom); ctx.stroke();
    text(ctx, x.label, (left + right) / 2, H - 12, { size: 13, weight: "bold", align: "center" });
    ctx.save(); ctx.translate(20, (top + bottom) / 2); ctx.rotate(-Math.PI / 2); text(ctx, y.label, 0, 0, { size: 13, weight: "bold", align: "center" }); ctx.restore();
    let legend = left;
    for (const { points, color, line, dots, label } of series) {
      ctx.save();
      ctx.beginPath(); ctx.rect(left - 6, top - 6, right - left + 12, bottom - top + 12); ctx.clip();
      ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = 2.4; ctx.lineJoin = "round";
      if (line && points.length > 1) { ctx.beginPath(); points.forEach(([a, b], i) => ctx[i ? "lineTo" : "moveTo"](px(a), py(b))); ctx.stroke(); }
      if (dots) for (const [a, b] of points) { ctx.beginPath(); ctx.arc(px(a), py(b), 5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.restore();
      if (label && points.length) { ctx.fillStyle = color; ctx.fillRect(legend, 16, 18, 4); legend += 26 + text(ctx, label, legend + 24, 22, { size: 12, color: SLATE }) + 20; }
    }
    if (empty && series.every((s) => !s.points.length)) text(ctx, empty, (left + right) / 2, (top + bottom) / 2, { size: 14, align: "center", color: MUTED });
  }

  // ---------- Files ----------
  function download(name, blob) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob); link.download = name; link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const savePNG = (canvas, name) => canvas.toBlob((blob) => download(name, blob));
  const saveCSV = (rows, name) => download(name, new Blob(["\ufeff" + rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\r\n")], { type: "text/csv" }));

  // ---------- Status banner ----------
  // guide() sets the standing instruction. notify() covers it for a while; hovering pauses the countdown.
  function banner(element) {
    const [title, detail, bar] = ["strong", "span", "i"].map((tag) => element.querySelector(tag));
    let standing = ["", "", "ready"], left = 0, timer = null;
    const show = ([a, b, level]) => {
      if (title.textContent !== a) title.textContent = a;
      if (detail.textContent !== b) detail.textContent = b;
      element.dataset.level = level;
    };
    const tick = () => {
      if (element.matches(":hover")) return;
      left -= 100;
      bar.style.transform = `scaleX(${clamp(left / Number(element.dataset.total))})`;
      if (left <= 0) { clearInterval(timer); timer = null; show(standing); }
    };
    const clear = () => { clearInterval(timer); timer = null; bar.style.transform = "scaleX(0)"; show(standing); };
    return {
      guide(a, b, level = "ready") { standing = [a, b, level]; if (!timer) show(standing); },
      notify(a, b, level = "ready", milliseconds = 5000) {
        clearInterval(timer);
        left = milliseconds; element.dataset.total = milliseconds;
        show([a, b, level]);
        element.classList.remove("pop"); void element.offsetWidth; element.classList.add("pop");
        timer = setInterval(tick, 100);
      },
      clear,
    };
  }

  return { stage, text, gradient, box, shadow, bench, metal, wood, glass, liquid, graduations, flame, panel, display, dial, knob, lamp, terminal, curve, along, cable, flow, bubbles, ghost, callout, dropIn, chart, savePNG, saveCSV, banner, clamp, ease, reducedMotion };
})();
