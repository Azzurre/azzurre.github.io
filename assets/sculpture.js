// Project a stack of circular cross-sections along a selection of space curves.
(() => {
  const canvas = document.querySelector("#art");
  const ctx = canvas.getContext("2d");
  const { sin, cos, PI, hypot } = Math;
  const tau = PI * 2;
  const shapes = [
    ["Trefoil", 0.83, 420, (t) => [sin(t) + 2 * sin(2 * t), cos(t) - 2 * cos(2 * t), -1.26 * sin(3 * t)]],
    ["Orbit", 0.98, 350, (t) => [2.65 * cos(t), 2.05 * sin(t), 1.65 * sin(3 * t)]],
    [
      "Figure eight",
      0.64,
      495,
      (t) => [(2.1 + cos(2 * t)) * cos(3 * t), (2.1 + cos(2 * t)) * sin(3 * t), 1.28 * sin(4 * t)],
    ],
  ];
  let index = 0,
    phase = 0,
    last = 0,
    frame,
    visible = true;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let playing = !reduced.matches;
  const motion = document.getElementById("motion");

  let turn = 0;
  function draw() {
    const dark = document.documentElement.dataset.theme === "dark";
    const w = canvas.width,
      h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const [, radius, count, curve] = shapes[index];
    const a = turn * 0.85 - 0.38 + 0.38 * sin(phase),
      b = turn * 1.8 + 0.34 * cos(phase * 0.76);
    const tilt = turn * 0.72 - 0.38 + 0.13 * sin(phase);
    function project(t) {
      const [x, y, z] = curve(t);
      const v = y * cos(a) - z * sin(a),
        k = y * sin(a) + z * cos(a);
      const u = x * cos(b) + k * sin(b);
      return [u * cos(tilt) - v * sin(tilt), u * sin(tilt) + v * cos(tilt), k * cos(b) - x * sin(b)];
    }
    const parts = [];
    let l = Infinity,
      r = -Infinity,
      top = Infinity,
      bottom = -Infinity;
    for (let i = 0; i < count; i++) {
      const t = (i * tau) / count;
      const [x, y, z] = project(t);
      const [x1, y1, z1] = project(t + 0.001);
      const dx = x1 - x,
        dy = y1 - y,
        dz = z1 - z;
      const length = hypot(dx, dy, dz);
      const rx = radius * Math.sqrt(1 - (dx / length) ** 2);
      const ry = radius * Math.sqrt(1 - (dy / length) ** 2);
      l = Math.min(l, x - rx);
      r = Math.max(r, x + rx);
      top = Math.min(top, y - ry);
      bottom = Math.max(bottom, y + ry);
      parts.push({ x, y, z, angle: Math.atan2(dy, dx), thin: Math.abs(dz) / length });
    }
    const scale = Math.min((w * 0.94) / (r - l), (h * 0.9) / (bottom - top));
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(scale, scale);
    ctx.translate(-(r + l) / 2, -(top + bottom) / 2);
    ctx.beginPath();
    for (const { x, y } of parts) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.lineWidth = radius * 1.94;
    ctx.strokeStyle = dark ? "#182ca9" : "#0d2088";
    ctx.stroke();
    parts.sort((p, q) => p.z - q.z);
    ctx.lineWidth = 0.0135;
    for (const { x, y, z, angle, thin } of parts) {
      const lit = Math.max(0, Math.min(1, (z + 2.5) / 5));
      const tone = dark ? 9 : 0;
      const color = (level) => "hsl(229 99% " + (level + tone) + "%)";
      const gradient = ctx.createLinearGradient(x - 0.41, y - 0.78, x + 0.41, y + 0.78);
      gradient.addColorStop(0, color(42 + lit * 29));
      gradient.addColorStop(0.34, color(24 + lit * 32));
      gradient.addColorStop(0.7, color(12 + lit * 27));
      gradient.addColorStop(1, color(6 + lit * 19));
      ctx.beginPath();
      ctx.ellipse(x, y, Math.max(0.009, thin * radius), radius, angle, 0, tau);
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.strokeStyle = "rgba(190,215,255," + (0.28 + lit * 0.44) + ")";
      ctx.stroke();
    }
    ctx.restore();
  }
  function tick(now) {
    if (!playing || !visible || document.documentElement.dataset.motion === "off") return;
    if (now - last >= 1000 / 30) {
      if (!reduced.matches) {
        const target = Math.min(1, scrollY / Math.max(480, innerHeight * 0.78));
        turn += (target - turn) * 0.19;
      }
      phase += Math.min(now - last, 65) * 0.00036;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    const running = playing && document.documentElement.dataset.motion !== "off";
    motion.setAttribute("aria-label", running ? "Pause rotation" : "Play rotation");
    motion.querySelector("use").setAttribute("href", running ? "#pause" : "#play");
    if (running && visible) frame = requestAnimationFrame(tick);
  }
  function change(step) {
    index = (index + step + shapes.length) % shapes.length;
    document.querySelector("#shape").textContent = "0" + (index + 1) + " / " + shapes[index][0];
    phase = 0;
    draw();
  }
  document.querySelector("#prev").onclick = () => change(-1);
  document.querySelector("#next").onclick = () => change(1);
  motion.onclick = () => {
    if (document.documentElement.dataset.motion === "off") {
      document.getElementById("effects").click();
      playing = true;
      sync();
      return;
    }
    playing = !playing;
    sync();
  };
  reduced.addEventListener("change", () => {
    playing = !reduced.matches;
    sync();
  });
  new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width && canvas.height) draw();
  }).observe(canvas);
  new MutationObserver(() => {
    draw();
    sync();
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-motion"],
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  sync();
})();
