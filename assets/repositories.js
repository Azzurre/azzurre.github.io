(() => {
  const $ = (id) => document.getElementById(id);
  const el = (type, cls, text) => {
    const item = document.createElement(type);
    if (cls) item.className = cls;
    if (text != null) item.textContent = text;
    return item;
  };
  const link = (url, cls, text) => {
    const a = el("a", cls, text);
    a.href = url;
    return a;
  };
  const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const time = (ms) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const lastCommit = (r) => Date.parse(r.latest?.date) || 0;
  const count = (r) => r.commits ?? -1;
  const sorters = {
    new: (a, b) => lastCommit(b) - lastCommit(a),
    push: (a, b) => Date.parse(b.pushed_at) - Date.parse(a.pushed_at),
    count: (a, b) => count(b) - count(a),
    name: (a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  };
  const search = $("find-repo"),
    lang = $("language"),
    type = $("origin"),
    order = $("order"),
    list = $("repo-list");
  const size = 5;
  let repos = [],
    page = 0,
    prevData;
  const normal = (s) => s.toLowerCase().replace(/[ _.-]/g, "");
  function row(r, latest) {
    const item = el("article", "repo-item");
    const name = el("div", "repo-name");
    const a = link(r.html_url, "repo-title", r.name);
    name.append(a);
    if (r.fork) name.append(el("span", "repo-note", "Fork"));
    if (r.archived) name.append(el("span", "repo-note", "Archived"));
    if (r === latest) name.append(el("span", "latest", "Latest commit"));
    const lang = el("span", "lang", r.language || "—");
    lang.dataset.language = r.language || "";
    const tally =
      r.commits == null
        ? "View history"
        : r.commits.toLocaleString("en-GB") + (r.commits === 1 ? " commit" : " commits");
    const commits =
      r.commits === 0
        ? el("span", "count", tally)
        : link(r.html_url + "/commits/" + encodeURIComponent(r.default_branch) + "/", "count", tally);
    commits.title = "Default branch · " + r.default_branch;
    const update = el("div", "update");
    if (r.latest) {
      const subject = link(r.latest.url, "subject", r.latest.message || r.latest.sha.slice(0, 7));
      subject.title = r.latest.message + " · " + r.latest.sha.slice(0, 7);
      const code = link(r.latest.url, "hash", r.latest.sha.slice(0, 7));
      update.append(code, subject);
    } else update.textContent = r.commits === 0 ? "Empty repository" : "Commit details unavailable";
    const pushed = order.value === "push";
    const when = pushed ? r.pushed_at : r.latest?.date;
    const stamp = el("time", "repo-date", when ? date.format(new Date(when)) : "—");
    if (when) {
      stamp.dateTime = when;
      stamp.title = (pushed ? "Last push" : "Latest commit") + " · " + new Date(when).toLocaleString();
    }
    item.append(name, lang, commits, update, stamp);
    return item;
  }
  function draw() {
    const q = normal(search.value);
    const items = repos.filter(
      (r) =>
        (!q || normal(r.name).includes(q)) &&
        (!type.value || (r.fork ? "fork" : "own") === type.value) &&
        (!lang.value || (r.language || "Other") === lang.value),
    );
    const latest = items.filter((r) => r.latest).sort(sorters.new)[0];
    items.sort((a, b) => sorters[order.value](a, b) || sorters.new(a, b) || sorters.name(a, b));
    const pages = Math.max(1, Math.ceil(items.length / size));
    page = Math.min(page, pages - 1);
    const start = page * size;
    const rows = items.slice(start, start + size).map((r) => row(r, latest));
    if (!rows.length)
      rows.push(
        el(
          "p",
          "empty-list",
          repos.length ? "No repositories match these filters." : "No repositories available.",
        ),
      );
    const focus = document.activeElement;
    const previousFocus = list.contains(focus) ? [focus.href, focus.className] : null;
    list.replaceChildren(...rows);
    if (previousFocus)
      Array.from(list.querySelectorAll("a"))
        .find((a) => a.href === previousFocus[0] && a.className === previousFocus[1])
        ?.focus({ preventScroll: true });
    const measured = items.filter((r) => r.commits != null);
    const total = measured.reduce((n, r) => n + r.commits, 0);
    $("repo-summary").textContent =
      items.length +
      (items.length === 1 ? " repository" : " repositories") +
      (measured.length
        ? " · " +
          total.toLocaleString("en-GB") +
          (measured.length === items.length ? " commits" : " known commits")
        : "");
    $("reset-filters").hidden = !search.value && !type.value && !lang.value && order.value === "new";
    $("older").disabled = !page;
    $("newer").disabled = page >= pages - 1;
    $("page").textContent = page + 1 + " / " + pages;
    document.querySelector(".pages").hidden = pages <= 1;
  }
  const change = () => {
    page = 0;
    draw();
  };
  for (const element of [lang, type, order]) element.onchange = change;
  search.oninput = change;
  $("reset-filters").onclick = () => {
    search.value = lang.value = type.value = "";
    order.value = "new";
    change();
    search.focus({ preventScroll: true });
  };
  function turn(step) {
    page += step;
    draw();
    if (list.getBoundingClientRect().top < 80)
      document.querySelector(".repo-filters").scrollIntoView({ block: "start" });
  }
  $("older").onclick = () => turn(-1);
  $("newer").onclick = () => turn(1);
  function update({ repos: data, status, checkedAt, retryAt }) {
    const statusText = {
      live: "Live · Checked at " + time(checkedAt) + " · Updates every 5 min",
      cached: "Last checked " + (checkedAt ? new Date(checkedAt).toLocaleString("en-GB") : ""),
      loading: "Checking GitHub…",
      partial: "Some commit details are unavailable",
      limited: "GitHub rate limit · Saved data · Retry at " + time(retryAt),
      offline: "GitHub unavailable · Showing saved data",
      snapshot: "Saved GitHub data",
    };
    $("connection").dataset.status = status;
    $("connection").textContent = statusText[status];
    $("refresh").disabled = status === "loading" || status === "limited";
    const key = JSON.stringify(data);
    if (key === prevData) return;
    prevData = key;
    repos = data;
    const old = lang.value;
    const languages = Array.from(new Set(data.map((r) => r.language || "Other"))).sort();
    lang.replaceChildren(new Option("All languages", ""), ...languages.map((x) => new Option(x, x)));
    if (languages.includes(old)) lang.value = old;
    draw();
  }
  const refresh = window.githubFeed.start(window.repositorySnapshot || [], update);
  $("refresh").onclick = refresh;
})();
