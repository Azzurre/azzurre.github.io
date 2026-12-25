(() => {
  const $ = (query) => document.querySelector(query);
  const root = document.documentElement;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const contrast = matchMedia("(forced-colors: active)");
  const area = $(".guide"),
    canvas = area.querySelector("canvas");
  const hero = $(".sculpture"),
    work = $("#work"),
    repo = $("#repositories"),
    about = $("#about"),
    experience = $("#experience"),
    contact = $("#contact");
  const slot = $(".hand"),
    gallery = $(".projects"),
    panel = $(".repo-panel");
  const targets =
    ".project,.repo-filters,.repo-item,.pages,.refresh,.chapters a,.story article,#timeline article,.email,#cv,.actions a,figcaption button";
  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
  const tween = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  const box = (el) => el.getBoundingClientRect();
  const center = (r) => r.top + r.height * 0.5;
  const stages = ["hero", "point", "palm", "open", "experience", "wave"];
  let rig,
    failed = false,
    active = false,
    raf = 0,
    current,
    goal,
    last = 0,
    clock = 0,
    hovered,
    held = 0,
    dirty = true;
  let px = 0,
    py = 0,
    prevPose = "",
    loader;
  const posters = new Map();
  function still(name) {
    if (name === prevPose) return;
    if (!posters.has(name)) {
      const img = new Image();
      img.src = "assets/hand/" + name + ".webp";
      img.alt = "";
      area.appendChild(img);
      posters.set(name, img);
    }
    const img = posters.get(name);
    prevPose = name;
    function show() {
      if (prevPose === name)
        for (const item of posters.values()) item.classList.toggle("show", item === img);
    }
    if (img.complete) show();
    else img.onload = show;
  }
  function init() {
    if (!active || failed || rig) return;
    if (!window.HandRig) {
      if (loader) return;
      loader = document.createElement("script");
      loader.src = "assets/rig.min.js?v=1";
      loader.onload = init;
      loader.onerror = () => {
        failed = true;
      };
      document.head.append(loader);
      return;
    }
    try {
      const gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
        failIfMajorPerformanceCaveat: true,
      });
      if (!gl) throw Error("Use image poses");
      rig = window.HandRig.build(canvas);
    } catch {
      failed = true;
    }
  }
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    rig?.dispose();
    rig = null;
    area.classList.remove("live");
    failed = true;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    failed = false;
    init();
  });
  function geometry() {
    const W = innerWidth,
      H = innerHeight,
      small = W <= 800;
    const ar = box(about),
      rr = box(repo),
      er = box(experience),
      cr = box(contact),
      wr = box(work),
      hr = box(hero);
    const end = root.scrollHeight - H - scrollY;
    let focus = hovered?.isConnected ? hovered : null;
    const hover = focus ? box(focus) : null;
    if (hover && (hover.bottom < 80 || hover.top > H)) focus = null;
    const head = (el, t) => {
      const b = box(el);
      return [b.right - Math.min(55, b.width * 0.14), center(b), Math.min(130, b.width * 0.38), t];
    };
    const rightRail = (el, progress, t) => {
      const r = box(el);
      const size = Math.min((W - r.right) * 1.04, 310, H * 0.44);
      const y = clamp(
        H * (0.44 + 0.13 * Math.sin(progress * Math.PI)),
        r.top + size * 0.22,
        r.bottom - size * 0.28,
      );
      const over = focus && (el.contains(focus) || (el === gallery && focus.matches(".project")));
      const aim = over ? clamp(center(hover), 130, H - 60) : y;
      return [r.right + size * (over ? 0.39 : 0.465), aim, size, t];
    };
    const launch = clamp(scrollY / Math.max(250, wr.top + scrollY - H * 0.3));
    const hSize = Math.min(hr.height * 0.97, hr.width * 1.12);
    const start = [
      hr.left + hr.width * 0.54 - 0.04 * hSize,
      hr.top + hr.height * 0.2 + 0.3 * hSize,
      hSize,
      0,
    ];
    const workProgress = clamp((H * 0.4 - wr.top) / wr.height);
    const project = small
      ? head($("#work .heading"), 0.18)
      : rightRail(gallery, workProgress, 0.15 + 0.085 * workProgress);
    const repoProgress = clamp((H * 0.56 - rr.top) / rr.height);
    const activity = small
      ? head($(".repo-heading"), 0.3 + 0.2 * repoProgress)
      : rightRail(panel, repoProgress, 0.3 + 0.2 * repoProgress);
    const art = box(slot);
    const narrative = [
      art.left + art.width * 0.5,
      center(art),
      art.width * 1.12,
      0.56 + 0.24 * clamp((H * 0.52 - ar.top) / (ar.height - H * 0.22)),
    ];
    const tl = box($("#timeline"));
    const experienceTarget =
      focus && experience.contains(focus) && focus.matches("article") ? center(hover) : H * 0.51;
    const exp = small
      ? head($("#experience>div"), 0.87)
      : [
          er.left + (tl.left - er.left) * 0.56,
          clamp(experienceTarget, er.top + 260, er.bottom - 130),
          Math.min((tl.left - er.left) * 0.93, 340, H * 0.43),
          0.87,
        ];
    const goodbye = small
      ? [
          cr.right - Math.min(60, cr.width * 0.145),
          center(box($("#contact h2"))),
          Math.min(144, cr.width * 0.34),
          1,
        ]
      : [cr.right - cr.width * 0.134, center(cr), Math.min(cr.width * 0.3, cr.height * 0.93, 360), 1];
    const change = (r, span = 0.5) => smooth((H * 0.72 - r.top) / Math.min(H * span, 420));
    let target = tween(start, project, smooth(launch));
    if (launch > 0 && launch < 1) {
      target[0] += Math.sin(launch * Math.PI) * W * (small ? 0.075 : 0.034);
      target[1] -= Math.sin(launch * Math.PI) * H * 0.06;
    }

    // On narrow screens keep the hand in the sticky title until the next title is close.
    // Draw the transfer through the outer gutter, not across the last line of copy.
    function mobileTransfer(a, b, amt) {
      const pos = tween(a, b, amt);
      const mid = smooth(Math.min(amt, 1 - amt) * 5);
      pos[0] = mix(pos[0], W - 14, mid);
      pos[2] = mix(pos[2], 48, mid);
      return pos;
    }
    const transfer = (r) => smooth((Math.min(330, H * 0.48) - r.top) / Math.min(200, H * 0.27));
    target = small ? mobileTransfer(target, activity, transfer(rr)) : tween(target, activity, change(rr));
    // Cross into the opposite column along the gap, keeping paragraphs readable.
    function cross(current, next, line, t) {
      const pos = tween(current, next, t);
      const mid = smooth(Math.min(t, 1 - t) * 4.8);
      pos[1] = mix(pos[1], line, mid);
      pos[2] = mix(pos[2], small ? 78 : 140, mid);
      return pos;
    }
    target = small
      ? mobileTransfer(target, narrative, transfer(ar))
      : cross(target, narrative, ar.top, change(ar, 0.47));
    target = small
      ? mobileTransfer(target, exp, transfer(er))
      : cross(target, exp, er.top, change(er, 0.52));
    const final = smooth(1 - end / Math.min(cr.height * 0.95, H * 0.45));
    target = small ? mobileTransfer(target, goodbye, final) : cross(target, goodbye, cr.top, final);
    if (small && H < 530 && launch === 1 && final < 0.98 && (target[1] < 80 || target[1] > H)) {
      target[0] = W - 33;
      target[1] = 118;
      target[2] = 82;
    }
    target[1] = clamp(target[1], 70 + target[2] * 0.24, H - target[2] * 0.16);
    if (focus && focus.matches(".project") && !small && launch === 1) {
      target[1] = clamp(center(box(focus.querySelector(".cover"))), 130, H - 80);
    }
    return [...target, px, py, focus ? 1 : 0];
  }
  function step(now) {
    raf = 0;
    if (!active || document.hidden || document.querySelector("dialog[open]")) return;
    const dt = Math.min(48, now - last);
    last = now;
    clock += dt / 1000;
    if (dirty || !goal) {
      goal = geometry();
      dirty = false;
    }
    if (!current) current = goal.slice();
    const ease = 1 - Math.exp(-dt / 74);
    current.forEach((value, i) => {
      current[i] = mix(value, goal[i], i === 3 ? 1 - Math.exp(-dt / 94) : ease);
    });
    const [x, y, size, t, u, v, f] = current;
    const sway = Math.sin(clock * 1.5) * 2;
    const shift = (f * 5 + held * 6) * (t > 0.1 && t < 0.51 ? -1 : 1);
    held *= Math.exp(-dt / 155);
    const twist = Math.sin(clock * 1.26) * 0.9 + u * 1.1;
    area.style.transform =
      "translate3d(" +
      (x + shift - size / 2 + u * 3) +
      "px," +
      (y + sway - size / 2 + v * 2) +
      "px,0) scale(" +
      size / 512 +
      ")";
    if (rig) {
      rig.pose(t, clock, u, v, Math.min(1, f + held));
      if (!area.classList.contains("live")) area.classList.add("live");
    } else {
      still(stages[t < 0.1 ? 0 : t < 0.53 ? 1 : t < 0.66 ? 2 : t < 0.84 ? 3 : t < 0.93 ? 4 : 5]);
      const img = posters.get(prevPose);
      img.style.transform = "rotate(" + (twist + (t > 0.93 ? Math.sin(clock * 2.5) * 13 : 0)) + "deg)";
    }
    raf = requestAnimationFrame(step);
  }
  function resume() {
    cancelAnimationFrame(raf);
    raf = 0;
    if (active && !document.hidden) {
      dirty = true;
      last = performance.now();
      raf = requestAnimationFrame(step);
    }
  }
  function mode() {
    active = !motion.matches && !contrast.matches && root.dataset.motion !== "off";
    root.toggleAttribute("data-guide", active);
    area.hidden = !active;
    current = null;
    goal = null;
    if (active) {
      still("hero");
      init();
    }
    resume();
  }
  function point(e) {
    const pointer = e.type.startsWith("pointer");
    if (pointer) {
      px = clamp(e.clientX / innerWidth) * 2 - 1;
      py = clamp(e.clientY / innerHeight) * 2 - 1;
    }
    hovered = e.target.closest?.(targets);
    dirty = true;
  }
  addEventListener("pointermove", point, { passive: true });
  addEventListener(
    "pointerdown",
    (e) => {
      point(e);
      held = 1;
    },
    { passive: true },
  );
  addEventListener("focusin", point);
  addEventListener("pointerout", (e) => {
    if (!e.relatedTarget) {
      hovered = null;
      px = py = 0;
      dirty = true;
    }
  });
  addEventListener(
    "scroll",
    () => {
      dirty = true;
      hovered = null;
    },
    { passive: true },
  );
  addEventListener("resize", () => {
    dirty = true;
  });
  document.addEventListener("visibilitychange", resume);
  document.querySelectorAll("dialog").forEach((d) => d.addEventListener("close", resume));
  new ResizeObserver(() => {
    dirty = true;
  }).observe(document.body);
  new MutationObserver(mode).observe(root, { attributes: true, attributeFilter: ["data-motion"] });
  motion.addEventListener("change", mode);
  contrast.addEventListener("change", mode);
  mode();
})();
