// Match the five story links to the reader's position.
(() => {
  const links = Array.from(document.querySelectorAll(".chapters a"));
  const articles = links.map((a) => document.querySelector(a.hash));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let near = false;
  function sync() {
    if (!near) return;
    const focal = innerWidth <= 800 ? Math.max(innerHeight * 0.45, 265) : innerHeight * 0.4;
    const rects = articles.map((el) => el.getBoundingClientRect());
    let active = 0;
    rects.forEach((r, i) => {
      if (r.top <= focal) active = i;
    });
    const animate = !reduced.matches && document.documentElement.dataset.motion !== "off";
    links.forEach((link, i) => {
      if (i === active) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
      link.style.setProperty(
        "--fill",
        i < active
          ? 1
          : i > active
            ? 0
            : animate
              ? Math.max(0.14, Math.min(1, (focal - rects[i].top) / rects[i].height))
              : 1,
      );
    });
  }
  new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting;
    sync();
  }).observe(document.getElementById("about"));
  addEventListener("scroll", sync, { passive: true });
  addEventListener("resize", sync);
  new ResizeObserver(sync).observe(document.body);
})();
