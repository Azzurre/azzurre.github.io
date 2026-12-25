// Collect only public aggregates. No token or private repository data leaves the runner.
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const account = "Azzurre";
const number = (s) => Number(s.replaceAll(",", ""));

export function parseCalendar(html) {
  const attributes = (s) =>
    Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  const counts = new Map();
  for (const match of html.matchAll(/<tool-tip\b([^>]*)>\s*(No|[\d,]+) contributions? on /gi)) {
    counts.set(attributes(match[1]).for, match[2].toLowerCase() === "no" ? 0 : number(match[2]));
  }
  const days = [];
  for (const [tag] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
    const props = attributes(tag);
    const date = props["data-date"],
      level = Number(props["data-level"]),
      count = counts.get(props.id);
    if (
      !Number.isSafeInteger(count) ||
      !Number.isInteger(level) ||
      level < 0 ||
      level > 4 ||
      (level === 0) !== (count === 0)
    )
      throw Error("Invalid GitHub calendar cell on " + date);
    days.push([date, count, level]);
  }
  days.sort(([a], [b]) => a.localeCompare(b));
  if (
    days.length < 365 ||
    days.length > 372 ||
    days.some(([date], i) => i && Date.parse(date) - Date.parse(days[i - 1][0]) !== 86400000)
  )
    throw Error("Incomplete GitHub calendar");
  const heading = html.match(
    /id="js-contribution-activity-description"[^>]*>\s*([\d,]+)\s+contributions?/i,
  );
  if (heading && days.reduce((n, d) => n + d[1], 0) !== number(heading[1]))
    throw Error("Calendar total mismatch");
  return days;
}
async function github(path, auth = true) {
  const headers = { Accept: "application/vnd.github+json" };
  if (auth && process.env.GITHUB_TOKEN) headers.Authorization = "Bearer " + process.env.GITHUB_TOKEN;
  const res = await fetch("https://api.github.com" + path, { headers, signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw Error("GitHub API " + res.status + " on " + path);
  return res.json();
}
async function load() {
  const response = await fetch("https://github.com/users/" + account + "/contributions", {
    headers: { "Accept-Language": "en-US" },
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw Error("GitHub calendar " + response.status);
  const days = parseCalendar(await response.text());
  const commits = await github("/search/commits?q=author%3A" + account + "+is%3Apublic&per_page=1");
  if (commits.incomplete_results || !Number.isSafeInteger(commits.total_count))
    throw Error("Incomplete commit search");
  const languages = {};
  for (let page = 1; ; page++) {
    const list = await github("/users/" + account + "/repos?type=owner&per_page=100&page=" + page);
    for (const repo of list) {
      if (repo.fork || repo.private || !repo.size) continue;
      const totals = await github("/repos/" + account + "/" + encodeURIComponent(repo.name) + "/languages");
      for (const [name, bytes] of Object.entries(totals)) languages[name] = (languages[name] || 0) + bytes;
    }
    if (list.length < 100) break;
  }
  if (!Object.keys(languages).length) throw Error("Missing languages");
  return { days, commits: commits.total_count, languages };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const profile = await load();
  console.log(
    profile.days.length +
      " days • " +
      profile.commits +
      " commits • " +
      Object.keys(profile.languages).length +
      " languages",
  );
  await writeFile("activity.json", JSON.stringify(profile) + "\n");
}
