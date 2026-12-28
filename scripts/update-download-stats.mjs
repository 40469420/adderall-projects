import { readFile, writeFile, rename } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const OWNER = '40469420';
export const PACKAGES = {
  'gamepad-overlay': /-(setup\.exe|windows-x64\.zip)$/i,
  'Stick-Abuse-Limited': /-(setup|portable)-[\d.]+\.exe$/i,
  'WarMusic': /^WarMusic-[\d.]+-win-x64(?:\.exe|-portable\.zip)$/i,
  'aimer-sense': /^(?:Aimer-Sense-v[\d.]+-Windows-x64\.zip|aimer-sense\.dll)$/i
};
const API = 'https://api.github.com';
const token = process.env.GITHUB_TOKEN;

async function page(url, request = fetch) {
  const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'adderall-project-library' };
  const make = auth => request(url, {
    headers: auth ? { ...headers, Authorization: 'Bearer ' + auth } : headers,
    signal: AbortSignal.timeout(20000)
  });
  let response = await make(token);
  // A repository-scoped Actions token may not be permitted to read other repos.
  if (token && [401, 403, 404].includes(response.status)) response = await make();
  if (!response.ok) throw new Error('GitHub API unavailable: HTTP ' + response.status);
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error('Invalid GitHub list');
  return data;
}

export async function allPages(url, readPage = page) {
  const result = [];
  for (let n = 1; n <= 1000; n++) {
    const batch = await readPage(url + '?per_page=100&page=' + n);
    if (!Array.isArray(batch)) throw new Error('Invalid GitHub list');
    result.push(...batch);
    if (batch.length < 100) return result;
  }
  throw new Error('Pagination safety limit reached; keeping last complete snapshot');
}

export async function countPackages(repo, readPage = page) {
  if (!Object.hasOwn(PACKAGES, repo)) throw new Error('Unknown repository');
  const releases = await allPages(API + '/repos/' + OWNER + '/' + repo + '/releases', readPage);
  let total = 0;
  for (const release of releases) {
    if (release.draft === true) continue;
    if (release.draft !== false || !Number.isSafeInteger(release.id)) throw new Error('Invalid release');
    // Enumerate all asset pages by release ID, not just the embedded asset array.
    const assets = await allPages(API + '/repos/' + OWNER + '/' + repo + '/releases/' + release.id + '/assets', readPage);
    for (const asset of assets) {
      if (typeof asset.name !== 'string') throw new Error('Invalid release asset');
      if (!PACKAGES[repo].test(asset.name)) continue;
      if (!Number.isSafeInteger(asset.download_count) || asset.download_count < 0) throw new Error('Invalid package download count');
      total += asset.download_count;
      if (!Number.isSafeInteger(total)) throw new Error('Invalid sum');
    }
  }
  return total;
}

export async function refresh(destination = 'download-stats.json') {
  const counts = {};
  // Only publish once every repository has been fully enumerated.
  for (const repo of Object.keys(PACKAGES)) counts[repo] = await countPackages(repo);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (!Number.isSafeInteger(total)) throw new Error('Invalid combined sum');
  const snapshot = { schema: 1, updatedAt: new Date().toISOString(), counts, total };
  const temp = destination + '.tmp';
  await writeFile(temp, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
  await rename(temp, destination);
  console.log(JSON.stringify(snapshot));
  return snapshot;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await refresh(process.argv[2]);
}
