// Refreshes data/stats.json from the GitHub API: stars and forks of every repository the
// profile mentions, the latest Reims-Go release, the contribution calendar, and merged pull
// requests to other people's repositories. Needs GITHUB_TOKEN (or a logged-in `gh`).
// If the API fails, the old stats stay, so a render never breaks for want of a network.
// Usage: node scripts/fetch.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const root = new URL('..', import.meta.url);
const config = JSON.parse(await readFile(new URL('data/config.json', root), 'utf8'));
const user = config.user;

let token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
if (!token) {
  try { token = execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim(); } catch { /* none */ }
}
if (!token) {
  console.error('fetch: no GITHUB_TOKEN and no gh login; keeping the old stats');
  process.exit(0);
}
const headers = { authorization: `bearer ${token}`, 'user-agent': 'profile-readme-refresh' };

async function gql(query, variables = {}, { allowNotFound = false } = {}) {
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST', headers, body: JSON.stringify({ query, variables }),
  });
  const body = await r.json();
  const errors = body.errors ?? [];
  const onlyNotFound = errors.every((error) => error.type === 'NOT_FOUND');
  if (!r.ok || (errors.length > 0 && !(allowNotFound && onlyNotFound))) {
    throw new Error(`GraphQL: ${JSON.stringify(body.errors ?? body)}`);
  }
  return body.data;
}

// Every repository named anywhere in the config.
const named = new Set();
for (const s of config.sections) {
  if (s.featured) named.add(s.featured.repo);
  for (const w of s.works ?? []) named.add(w.repo);
  for (const c of s.repos ?? []) named.add(c.repo);
}
config.peaks.forEach((p) => named.add(p.repo));

try {
  const me = await gql(`query($login: String!) {
    user(login: $login) {
      followers { totalCount }
      repositories(ownerAffiliations: OWNER, isFork: false, first: 100, privacy: PUBLIC) {
        totalCount
        nodes { stargazerCount }
      }
      contributionsCollection {
        contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
      }
    }
  }`, { login: user });

  const names = [...named];
  const fields = names.map((full, i) => {
    const [owner, name] = full.split('/');
    return `r${i}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) {
      nameWithOwner stargazerCount forkCount primaryLanguage { name } latestRelease { tagName publishedAt }
    }`;
  });
  // GitHub returns partial data alongside NOT_FOUND errors for unreadable repositories.
  const repos = await gql(`query { ${fields.join('\n')} }`, {}, { allowNotFound: true });

  const statsPath = new URL('data/stats.json', root);
  let before = '';
  try { before = await readFile(statsPath, 'utf8'); } catch { /* first run */ }
  const previousStats = before ? JSON.parse(before) : { repoStats: {} };

  // Merged pull requests to repositories owned by someone else.
  const merged = {};
  let mergedTotal = 0;
  for (let page = 1; page <= 10; page += 1) {
    const q = encodeURIComponent(`is:pr is:merged author:${user} -user:${user}`);
    const r = await fetch(`https://api.github.com/search/issues?q=${q}&per_page=100&page=${page}`, { headers });
    if (!r.ok) throw new Error(`search → HTTP ${r.status}`);
    const body = await r.json();
    mergedTotal = body.total_count;
    for (const item of body.items) {
      const repo = item.repository_url.replace('https://api.github.com/repos/', '');
      merged[repo] = (merged[repo] ?? 0) + 1;
    }
    if (page * 100 >= body.total_count) break;
  }

  const u = me.user;
  const days = u.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
  const repoStats = {};
  for (const [i, full] of names.entries()) {
    const r = repos[`r${i}`];
    if (!r) {
      console.warn(`fetch: skipping ${full}`);
      if (previousStats.repoStats?.[full]) repoStats[full] = previousStats.repoStats[full];
      continue;
    }
    repoStats[r.nameWithOwner] = {
      stars: r.stargazerCount,
      forks: r.forkCount,
      language: r.primaryLanguage?.name ?? null,
      release: r.latestRelease ? { tag: r.latestRelease.tagName, at: r.latestRelease.publishedAt.slice(0, 10) } : null,
    };
  }
  const stats = {
    fetchedAt: new Date().toISOString(),
    followers: u.followers.totalCount,
    repos: u.repositories.totalCount,
    stars: u.repositories.nodes.reduce((sum, r) => sum + r.stargazerCount, 0),
    contributions: u.contributionsCollection.contributionCalendar.totalContributions,
    days: days.map((d) => [d.date, d.contributionCount]),
    mergedTotal,
    merged: Object.fromEntries(Object.entries(merged).sort((a, b) => b[1] - a[1])),
    repoStats,
  };
  // Days as one line each keeps the diff readable.
  const json = JSON.stringify(stats, null, 1).replace(/\[\n\s+"(\d{4}-\d\d-\d\d)",\n\s+(\d+)\n\s+\]/g, '["$1", $2]');
  // Leave the file alone when only the timestamp would change.
  const strip = (text) => text.replace(/"fetchedAt": "[^"]*",/, '');
  if (strip(before) === strip(`${json}\n`)) {
    console.log('fetch: no change');
    process.exit(0);
  }
  await writeFile(statsPath, `${json}\n`);
  console.log(`fetch: ${stats.stars} stars, ${stats.repos} repos, ${stats.contributions} contributions, ${mergedTotal} merged PRs`);
} catch (err) {
  console.error(`fetch: ${err.message}; keeping the old stats`);
}
