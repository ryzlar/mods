// Turns a repo's GitHub releases into the versions a mod page shows.

const LOADERS = { neoforge: 'NeoForge', fabric: 'Fabric', quilt: 'Quilt', forge: 'Forge' };

/** A jar players can use: not the sources, the javadoc or a development build. */
export function isModJar(name) {
  return /\.jar$/i.test(name) && !/[-_.](sources?|javadoc|dev)\.jar$/i.test(name);
}

/** The Minecraft version in a jar's name ("my-mod-1.4.0+1.21.8.jar", "my-mod-mc1.21.8-2.0.jar"), or null. */
export function minecraftOf(name) {
  const found = name.match(/(?:\+(?:mc)?|[-_]mc)(\d+\.\d+(?:\.\d+)?)/i);
  return found ? found[1] : null;
}

/** The loader in a jar's name, or null. */
export function loaderOf(name) {
  const found = name.match(/(?:^|[-_+.])(neoforge|fabric|quilt|forge)(?=[-_+.])/i);
  return found ? LOADERS[found[1].toLowerCase()] : null;
}

/** Whether this is the address of a file in one of this repo's GitHub releases. */
export function isDownload(address, repo) {
  if (!URL.canParse(address)) return false;
  const url = new URL(address);
  return url.origin === 'https://github.com' && !url.username && !url.password
    && url.pathname.toLowerCase().startsWith(`/${repo}/releases/download/`.toLowerCase());
}

/** The published releases that have a mod jar, newest first. mod.versions[tag] overrides what is worked out here. */
export function toVersions(releases, mod) {
  return releases
    .filter(release => !release.draft)
    .map(release => {
      const own = mod.versions?.[release.tag_name] ?? {};
      const files = release.assets.filter(asset => isModJar(asset.name)).map(asset => {
        // The download buttons only ever lead to the owner's own releases on GitHub.
        if (!isDownload(asset.browser_download_url, mod.repo)) {
          throw new Error(`${mod.repo} ${release.tag_name}: ${asset.name} has an unexpected download address. Was the repo renamed? Then update "repo".`);
        }
        const minecraft = minecraftOf(asset.name);
        const loader = loaderOf(asset.name);
        return {
          name: asset.name,
          url: asset.browser_download_url,
          size: asset.size,
          downloads: asset.download_count,
          sha256: /^sha256:([0-9a-f]{64})$/.exec(asset.digest ?? '')?.[1] ?? null,
          minecraft: own.minecraft ?? (minecraft ? [minecraft] : mod.minecraft),
          loaders: own.loaders ?? (loader ? [loader] : mod.loaders)
        };
      });
      return {
        tag: release.tag_name,
        number: release.tag_name.replace(/^v(?=\d)/i, ''),
        beta: release.prerelease,
        date: release.published_at,
        changelog: release.body ?? '',
        page: release.html_url,
        files
      };
    })
    .filter(version => version.files.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Every release of a repo. Throws when GitHub can't be read: the build then stops and the old site stays online. */
export async function fetchReleases(repo, token) {
  const all = [];
  for (let page = 1; ; page++) {
    const part = await get(`https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`, repo, token);
    all.push(...part);
    if (part.length < 100) return all;
  }
}

async function get(url, repo, token) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'mod-site-build' };
  if (token) headers.Authorization = `Bearer ${token}`;
  let problem = '';
  for (let attempt = 1; attempt <= 3; attempt++) {
    let response = null;
    try {
      response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
    } catch (error) {
      problem = error.message;
    }
    if (response?.ok) return response.json();
    if (response?.status === 404) {
      throw new Error(`Can't find ${repo}. Check "repo" in mod.json; that repo has to be public.`);
    }
    if (response) {
      problem = `GitHub answered ${response.status}`;
      if (response.status < 500) break;
    }
    await new Promise(done => setTimeout(done, attempt * 2000));
  }
  throw new Error(`Could not read the releases of ${repo}: ${problem}`);
}
