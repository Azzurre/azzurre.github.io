// Public data only. The bundled snapshot and previous checks avoid a commit
// request for every repository on every visit.
(() => {
  const api = "https://api.github.com";
  const owner = "Azzurre";
  const cacheKey = "portfolio.github.Azzurre.v1";
  const interval = 5 * 60 * 1000;

  function readCache() {
    try {
      const value = JSON.parse(localStorage.getItem(cacheKey));
      if (Array.isArray(value?.repos)) return value;
    } catch {
      // Storage can be unavailable in private browsing.
    }
  }

  // Rebuild public URLs rather than trusting links from local storage.
  function repository(item) {
    if (typeof item.name !== "string" || !/^[\w.-]+$/.test(item.name) || item.private)
      throw new Error("Invalid public repository");
    const html_url = `https://github.com/${owner}/${item.name}`;
    const latest = item.latest;
    return {
      name: item.name,
      language: item.language || null,
      description: item.description || "",
      pushed_at: item.pushed_at,
      html_url,
      stargazers_count: item.stargazers_count,
      default_branch: item.default_branch,
      size: item.size,
      fork: !!item.fork,
      archived: !!item.archived,
      commits: Number.isSafeInteger(item.commits) ? item.commits : null,
      latest:
        latest && /^[a-f0-9]{40}$/i.test(latest.sha)
          ? {
              sha: latest.sha,
              message: latest.message,
              date: latest.date,
              url: html_url + "/commit/" + latest.sha,
            }
          : null,
    };
  }

  async function request(path) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch(api + path, {
        credentials: "omit",
        cache: "no-cache",
        signal: controller.signal,
      });
      const links = response.headers.get("Link") || "";
      if (response.status === 409 && path.includes("/commits?")) return { data: [], links };
      if (response.status === 429 || response.status === 403) {
        const wait = Number(response.headers.get("Retry-After")) * 1000;
        const reset = Number(response.headers.get("X-RateLimit-Reset")) * 1000;
        const now = Date.now();
        const retryAt = wait > 0 ? now + wait : reset > now ? reset + 1000 : now + interval;
        throw Object.assign(new Error("GitHub request limit"), { retryAt });
      }
      if (!response.ok) throw new Error("GitHub request failed");
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Invalid GitHub data");
      return { data, links };
    } finally {
      clearTimeout(timeout);
    }
  }

  async function list(previous) {
    const existing = new Map(previous.map((repo) => [repo.name, repo]));
    const next = new Map();
    for (let page = 1; ; page++) {
      const path = `/users/${owner}/repos?type=owner&sort=pushed&per_page=100&page=${page}`;
      const { data, links } = await request(path);
      for (const item of data) {
        const repo = repository(item);
        const old = existing.get(repo.name);
        if (
          old &&
          repo.default_branch === old.default_branch &&
          Date.parse(repo.pushed_at) === Date.parse(old.pushed_at)
        ) {
          repo.commits = old.commits;
          repo.latest = old.latest;
        }
        next.set(repo.name, repo);
      }
      if (!links.includes('rel="next"')) return [...next.values()];
    }
  }

  async function history(repo) {
    // GitHub defaults to the default branch. With one result per page, the
    // last page number counts its complete history, including merge commits.
    const { data, links } = await request(`/repos/${owner}/${repo.name}/commits?per_page=1`);
    const [head] = data;
    if (!head) {
      repo.commits = 0;
      return;
    }
    const last = links.match(/<([^>]+)>;\s*rel="last"/);
    const total = last ? Number(new URL(last[1]).searchParams.get("page")) : links ? null : 1;
    repo.latest = {
      sha: head.sha,
      message: head.commit.message.split(/\r?\n/, 1)[0],
      date: head.commit.committer.date,
      url: repo.html_url + "/commit/" + head.sha,
    };
    repo.commits = Number.isSafeInteger(total) && total > 0 ? total : null;
  }

  function start(snapshot, onUpdate) {
    let repos = snapshot.map(repository);
    let checkedAt = null,
      retryAt = null,
      running = false,
      timer;
    const cached = readCache();
    if (cached) {
      try {
        if (Number.isFinite(cached.checkedAt)) {
          repos = cached.repos.map(repository);
          checkedAt = cached.checkedAt;
        }
        if (Number.isFinite(cached.retryAt) && cached.retryAt > Date.now()) retryAt = cached.retryAt;
      } catch {
        // Keep the original snapshot if the cache was damaged.
      }
    }
    const emit = (status) => onUpdate({ repos, status, checkedAt, retryAt });
    function schedule() {
      clearTimeout(timer);
      const next =
        retryAt ||
        (checkedAt && checkedAt + interval > Date.now() ? checkedAt + interval : Date.now() + interval);
      if (!document.hidden) timer = setTimeout(refresh, Math.max(1000, next - Date.now()));
    }
    async function refresh() {
      if (running || retryAt > Date.now()) return;
      running = true;
      retryAt = null;
      emit("loading");
      let status = "live";
      try {
        repos = await list(repos);
        checkedAt = Date.now();
        const pending = repos.filter((repo) => repo.commits == null || (repo.commits > 0 && !repo.latest));
        if (pending.length) {
          emit("loading");
          async function worker() {
            while (pending.length && !retryAt) {
              try {
                const repo = pending.shift();
                await history(repo);
                if (repo.commits == null) status = "partial";
              } catch (error) {
                if (error.retryAt) retryAt = error.retryAt;
                status = "partial";
              }
            }
          }
          await Promise.all([worker(), worker()]);
        }
      } catch (error) {
        retryAt = error.retryAt || null;
        status = "offline";
      } finally {
        running = false;
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ repos, checkedAt, retryAt }));
        } catch {
          // All filters continue to work with the in-memory results.
        }
        emit(retryAt ? "limited" : status);
        schedule();
      }
    }
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && Date.now() - checkedAt >= interval && !(retryAt > Date.now())) refresh();
      else schedule();
    });
    window.addEventListener("online", refresh);
    emit(retryAt ? "limited" : checkedAt ? "cached" : "snapshot");
    if (!document.hidden && Date.now() - checkedAt >= interval && !retryAt) refresh();
    else schedule();
    return refresh;
  }
  window.githubFeed = { start };
})();
