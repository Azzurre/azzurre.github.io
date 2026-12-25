// Articulated hand rendered in 3D, packed into ten transparent 4 × 2 sheets.
// Hold the last decoded pose during loading so rapid scrolls never show a blank frame.
(() => {
  const section = document.getElementById("about");
  const links = Array.from(section.querySelectorAll(".chapters a"));
  const articles = links.map((link) => document.querySelector(link.hash));
  const canvas = document.getElementById("gesture");
  const context = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  const hand = canvas.parentElement;
  const sheets = new Map();
  let near = false,
    enabled,
    tick,
    lastTime = 0,
    shown = -1,
    current = -1,
    target = 0;
  function sheet(i) {
    if (i < 0 || i > 9 || sheets.has(i)) return;
    const img = new Image();
    sheets.set(i, img);
    img.decoding = "async";
    img.onload = () => {
      if (near && enabled && !tick) tick = requestAnimationFrame(draw);
    };
    img.src = "assets/hand/" + i + ".webp";
  }
  function draw(now) {
    tick = 0;
    if (!near || !enabled || !context) return;
    const elapsed = Math.min(now - lastTime, 55);
    lastTime = now;
    current += (target - current) * (1 - Math.exp(-elapsed / 74));
    if (Math.abs(target - current) < 0.08) current = target;
    const index = Math.round(current),
      which = Math.floor(index / 8);
    sheet(which);
    sheet(which + 1);
    sheet(which - 1);
    sheet(Math.floor(target / 8));
    // Limit the number of decoded texture sheets held in memory.
    for (const key of sheets.keys())
      if (Math.abs(key - which) > 2 && key !== Math.floor(target / 8)) sheets.delete(key);
    const img = sheets.get(which);
    if (shown !== index && img?.complete && img.naturalWidth) {
      context.clearRect(0, 0, 640, 640);
      context.drawImage(
        img,
        (index % 4) * 640,
        (Math.floor(index / 4) % 2) * 640,
        640,
        640,
        0,
        0,
        640,
        640,
      );
      shown = index;
      hand.classList.add("ready");
    }
    if (current !== target) tick = requestAnimationFrame(draw);
  }
  const clamp = (x) => Math.max(0, Math.min(1, x));
  function sync() {
    if (!near) return;
    const bounds = section.getBoundingClientRect();
    const mobile = innerWidth <= 800;
    const focal = mobile ? Math.max(innerHeight * 0.45, 265) : innerHeight * 0.4;
    const boxes = articles.map((el) => el.getBoundingClientRect());
    let active = 0;
    boxes.forEach((rect, i) => {
      if (rect.top <= focal) active = i;
    });
    links.forEach((link, i) => {
      if (i === active) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
      link.style.setProperty(
        "--fill",
        i < active
          ? 1
          : i > active
            ? 0
            : enabled
              ? Math.max(0.14, clamp((focal - boxes[i].top) / boxes[i].height))
              : 1,
      );
    });
    if (!enabled) return;
    target = 79 * clamp((innerHeight * 0.76 - bounds.top) / (bounds.height + innerHeight * 0.42));
    if (current < 0) current = target;
    if (!tick) tick = requestAnimationFrame(draw);
  }
  function mode() {
    enabled = !reduced.matches && root.dataset.motion !== "off" && !navigator.connection?.saveData;
    if (!enabled) {
      hand.classList.remove("ready");
      current = shown = -1;
    }
    sync();
  }
  mode();
  new MutationObserver(mode).observe(root, { attributes: true, attributeFilter: ["data-motion"] });
  reduced.addEventListener("change", mode);
  new IntersectionObserver(
    ([entry]) => {
      near = entry.isIntersecting;
      if (!near) {
        current = -1;
        return;
      }
      sync();
    },
    { rootMargin: "350px 0px" },
  ).observe(section);
  addEventListener("scroll", sync, { passive: true });
  addEventListener("resize", sync);
  new ResizeObserver(sync).observe(document.body);
})();
