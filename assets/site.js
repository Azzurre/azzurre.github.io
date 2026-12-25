const root = document.documentElement;
const theme = document.getElementById("theme");
function updateTheme() {
  const dark = root.dataset.theme === "dark";
  theme.querySelector("use").setAttribute("href", dark ? "#sun" : "#moon");
  theme.setAttribute("aria-pressed", dark);
  document.querySelector('meta[name="theme-color"]').content =
    getComputedStyle(root).getPropertyValue("--paper");
}
theme.onclick = () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  try {
    localStorage.setItem("portfolio-theme", root.dataset.theme);
  } catch {}
  updateTheme();
};
updateTheme();

const nav = document.getElementById("nav");
const menu = document.getElementById("menuBtn");
function setMenu(open) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", open);
  menu.querySelector("use").setAttribute("href", open ? "#close" : "#menu");
}
menu.onclick = () => {
  const opening = !nav.classList.contains("open");
  setMenu(opening);
  if (opening) nav.querySelector("a").focus();
};
document.addEventListener("click", (e) => {
  if (!menu.contains(e.target)) setMenu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav.classList.contains("open")) {
    setMenu(false);
    menu.focus();
  }
});
document.addEventListener("focusin", (e) => {
  if (!e.target.closest("header")) setMenu(false);
});
const links = Array.from(nav.querySelectorAll("a"));
function activeLink() {
  let current = links.filter((a) => document.querySelector(a.hash).getBoundingClientRect().top < 155).pop();
  if (scrollY + innerHeight >= root.scrollHeight - 2) current = links.at(-1);
  for (const link of links) {
    link.classList.toggle("active", link === current);
    if (link === current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
addEventListener("scroll", activeLink, { passive: true });
activeLink();
document.querySelectorAll("[data-id]").forEach((button) => {
  button.onclick = () => document.getElementById(button.dataset.id).showModal();
});
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
});

// Keep the static links usable if GitHub is offline or rate-limited.
const repos = document.querySelector(".repos");
repos.addEventListener(
  "toggle",
  async () => {
    if (!repos.open) return;
    try {
      const res = await fetch("https://api.github.com/users/Azzurre/repos?sort=pushed&per_page=100");
      if (!res.ok) return;
      const data = await res.json();
      const items = data.filter(
        (repo) =>
          !repo.fork &&
          !repo.archived &&
          repo.size > 0 &&
          !["azzurre.github.io", "Rag", "LiftLens", "TopDown"].includes(repo.name),
      );
      if (!items.length) return;
      const rows = items.map((repo) => {
        const a = document.createElement("a"),
          info = document.createElement("span");
        a.href = "https://github.com/Azzurre/" + encodeURIComponent(repo.name);
        a.textContent = repo.name.replace(/[-_]/g, " ");
        info.textContent = (repo.language || "GitHub") + " ↗";
        a.append(info);
        return a;
      });
      document.querySelector("#repo-list").replaceChildren(...rows);
    } catch {
      /* Keep the static list. */
    }
  },
  { once: true },
);

const effects = document.getElementById("effects");
const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");
function effectLabel() {
  const label = root.dataset.motion === "off" ? "Resume page motion" : "Pause page motion";
  effects.title = label;
  effects.setAttribute("aria-label", label);
  effects.querySelector("use").setAttribute("href", root.dataset.motion === "off" ? "#play" : "#pause");
}
effects.onclick = () => {
  root.dataset.motion = root.dataset.motion === "off" ? "on" : "off";
  try {
    localStorage.setItem("portfolio-motion", root.dataset.motion);
  } catch {}
  effectLabel();
};
effectLabel();
const entrances = new Set();
const reveal = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target;
      reveal.unobserve(el);
      if (lessMotion.matches || root.dataset.motion === "off") continue;
      const start = el.matches(".project")
        ? "perspective(1300px) translateY(42px) rotateX(7deg) scale(.96)"
        : "translateY(26px)";
      const anim = el.animate(
        [
          { opacity: 0.28, transform: start },
          { opacity: 1, transform: "none" },
        ],
        { duration: 680, easing: "cubic-bezier(.19,.75,.2,1)" },
      );
      entrances.add(anim);
      anim.onfinish = anim.oncancel = () => entrances.delete(anim);
    }
  },
  { threshold: 0.03 },
);
function stopEntrances() {
  if (lessMotion.matches || root.dataset.motion === "off") for (const anim of entrances) anim.cancel();
}
new MutationObserver(stopEntrances).observe(root, { attributes: true, attributeFilter: ["data-motion"] });
lessMotion.addEventListener("change", stopEntrances);
document
  .querySelectorAll(".project,.story article,#timeline article,#contact")
  .forEach((el) => reveal.observe(el));
