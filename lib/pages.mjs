import { changelog, count, day, esc, fileSize } from './text.mjs';

/**
 * What a page may load: only the site's own files, and YouTube videos. Scripts and styles inside a page never run, so
 * text that somehow got through as HTML still can't do anything. (GitHub Pages can't send these rules as headers.)
 */
const RULES = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  'frame-src https://www.youtube-nocookie.com',
  "base-uri 'none'",
  "form-action 'none'",
  "require-trusted-types-for 'script'",
  "trusted-types 'none'"
].join('; ');
const outside = (url, label, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${esc(url)}" rel="noopener">${esc(label)}</a>`;
const list = items => esc(items.join(', '));

const DOWN = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M10 3v9m-4-4 4 4 4-4M4 16h12" fill="none" stroke="currentColor" stroke-width="2"/></svg>';

/** The button for the newest version. A version with several jars (one a loader) leads to the list of versions. */
function downloadButton(mod, versionsUrl) {
  if (!mod.latest) return '<p class="none">No download yet</p>';
  const { files, number, beta } = mod.latest;
  const label = `<span>Download ${esc(number)}${beta ? ' beta' : ''}</span>`;
  return files.length === 1
    ? `<a class="button" href="${esc(files[0].url)}">${DOWN}${label}</a>`
    : `<a class="button" href="${esc(versionsUrl)}">${DOWN}${label}</a>`;
}

/** base: the way from the page back to the site's main folder. */
function layout(site, { title, text, base, url, image, body, cls = '' }) {
  const links = site.links.map(link => `<li>${outside(link.url, link.label)}</li>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${esc(RULES)}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(text)}">
<meta name="theme-color" content="#101211">
<meta name="color-scheme" content="dark">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(text)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${esc(url)}">
<link rel="icon" type="image/png" href="${base}assets/logo.png">
<link rel="preload" href="${base}assets/latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}assets/style.css?v=${site.stamp}">
<script src="${base}assets/app.js?v=${site.stamp}" defer></script>
</head>
<body${cls ? ` class="${cls}"` : ''}>
<a class="skip" href="#content">Skip to content</a>
<header class="top">
<a class="brand" href="${base || './'}"><img src="${base}assets/logo.png" width="36" height="36" alt=""><span>${esc(site.name)}</span></a>
<nav aria-label="Links"><ul>${links}</ul></nav>
</header>
<main id="content">
${body}
</main>
<footer>
<p>Versions and download counts come from each mod's GitHub releases. Last checked ${esc(day(site.checked))}, ${esc(site.checked.toISOString().slice(11, 16))} UTC.</p>
<p>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
</footer>
</body>
</html>
`;
}

function row(mod) {
  const words = [mod.name, mod.summary, ...(mod.tags ?? [])].join(' ').toLowerCase();
  // Pairs that really exist: the filters must not match the loader of one jar with the Minecraft version of another.
  const files = mod.releases.flatMap(version => version.files);
  const pairs = (files.length ? files : [mod]).flatMap(file => file.minecraft.flatMap(mc => file.loaders.map(loader => `${mc}|${loader}`)));
  return `<li class="row accent-${mod.slug}" data-words="${esc(words)}" data-pairs="${esc(JSON.stringify([...new Set(pairs)]))}">
<img src="${mod.slug}/icon.webp" width="72" height="72" alt="" loading="lazy">
<div class="row-text">
<h3><a href="${mod.slug}/">${esc(mod.name)}</a></h3>
<p>${esc(mod.summary)}</p>
</div>
<dl>
<div><dt>Minecraft</dt><dd>${list(mod.allMinecraft)}</dd></div>
<div><dt>Loader</dt><dd>${list(mod.allLoaders)}</dd></div>
<div><dt>Updated</dt><dd>${mod.latest ? esc(day(mod.latest.date)) : 'Not yet released'}</dd></div>
</dl>
</li>`;
}

export function homePage(site, mods, featured) {
  const options = values => values.map(value => `<option>${esc(value)}</option>`).join('');
  const minecraft = [...new Set(mods.flatMap(mod => mod.allMinecraft))].sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
  const loaders = [...new Set(mods.flatMap(mod => mod.allLoaders))].sort();
  const body = `<section class="featured accent-${featured.slug}">
<a class="cover" href="${featured.slug}/" tabindex="-1" aria-hidden="true"><img src="${featured.slug}/${featured.cover.large}" width="${featured.cover.width}" height="${featured.cover.height}" alt="" fetchpriority="high"></a>
<div class="featured-text">
<img src="${featured.slug}/icon.webp" width="88" height="88" alt="">
<h1><a href="${featured.slug}/">${esc(featured.name)}</a></h1>
<p>${esc(featured.summary)}</p>
<p class="facts"><span>${list(featured.allLoaders)}</span> <span>Minecraft ${list(featured.allMinecraft)}</span></p>
<div class="actions">${downloadButton(featured, `${featured.slug}/#versions`)}<a class="button plain" href="${featured.slug}/">See the mod</a></div>
</div>
</section>
<section class="wrap all">
<h2>All mods</h2>
<form class="filters" role="search" hidden>
<label class="search"><span>Search</span><input id="search" type="search" placeholder="Name or what it does" autocomplete="off"></label>
<label><span>Minecraft</span><select id="minecraft"><option value="">All versions</option>${options(minecraft)}</select></label>
<label><span>Loader</span><select id="loader"><option value="">All loaders</option>${options(loaders)}</select></label>
</form>
<ul class="rows">${mods.map(row).join('')}</ul>
<p class="empty" role="status"></p>
</section>`;
  return layout(site, { title: site.name, text: site.description, base: '', url: site.url, image: `${site.url}${featured.slug}/share.jpg`, body });
}

function versionItem(mod, version, open) {
  const files = version.files.map(file => `<li class="file">
<div><p class="file-name">${esc(file.name)}</p>
<p class="facts"><span>${list(file.loaders)}</span> <span>Minecraft ${list(file.minecraft)}</span> <span>${fileSize(file.size)}</span> <span>${count(file.downloads, 'download')}</span></p></div>
<a class="button small" href="${esc(file.url)}" aria-label="Download ${esc(file.name)}">${DOWN}<span>Download</span></a>
${file.sha256 ? `<details class="hash"><summary>File checksum</summary><code>SHA-256: ${file.sha256}</code></details>` : ''}
</li>`).join('');
  return `<li class="version">
<header><h3>${esc(version.number)}${version.beta ? ' <span class="beta">Beta</span>' : ''}</h3><time datetime="${esc(version.date)}">${esc(day(version.date))}</time></header>
<ul class="files">${files}</ul>
${version.changelog.trim() ? `<details class="changes"${open ? ' open' : ''}><summary>What changed in ${esc(version.number)}</summary><div class="prose">${changelog(version.changelog, mod.repo, version.tag)}</div></details>` : ''}
</li>`;
}

export function modPage(site, mod) {
  const named = item => (item.url ? outside(item.url, item.name) : esc(item.name)) + (item.note ? ` <span>${esc(item.note)}</span>` : '');
  const block = (title, items) => items.length ? `<section><h2>${title}</h2><ul>${items.map(item => `<li>${item}</li>`).join('')}</ul></section>` : '';
  const repo = `https://github.com/${mod.repo}`;
  const links = [
    outside(repo, 'Source code'),
    outside(mod.issues ?? `${repo}/issues`, 'Report a bug'),
    ...mod.links.map(link => outside(link.url, link.label)),
    ...site.links.filter(link => !link.url.startsWith('https://github.com/')).map(link => outside(link.url, link.label))
  ];
  const gallery = mod.gallery.map((item, i) => `<li><a class="shot" href="${esc(item.large)}" data-index="${i}" data-title="${esc(item.title)}" data-text="${esc(item.text ?? '')}">
<img src="${esc(item.small)}" width="800" height="450" alt="" loading="lazy"><span class="shot-title">${esc(item.title)}</span></a>${item.text ? `<p>${esc(item.text)}</p>` : ''}</li>`).join('');
  const versions = mod.releases.length
    ? `<ol class="versions">${mod.releases.map(version => versionItem(mod, version, version === mod.latest)).join('')}</ol>`
    : '<p>There is no download yet. Check back soon.</p>';

  const body = `<section class="mod-head">
<div class="wrap">
<p class="back"><a href="../">All mods</a></p>
<div class="mod-title">
<img src="icon.webp" width="112" height="112" alt="">
<div><h1>${esc(mod.name)}</h1><p>${esc(mod.summary)}</p></div>
<div class="mod-get">${downloadButton(mod, '#versions')}
${mod.latest ? `<p class="facts"><span>${list([...new Set(mod.latest.files.flatMap(file => file.loaders))])}</span> <span>Minecraft ${list([...new Set(mod.latest.files.flatMap(file => file.minecraft))])}</span></p>` : ''}</div>
</div>
<nav class="tabs" aria-label="${esc(mod.name)}">
<a href="#description">Description</a><a href="#gallery">Gallery</a><a href="#versions">Versions</a>
</nav>
</div>
</section>
<div class="wrap mod-body">
<div class="panels">
<section class="panel prose" id="description" aria-label="Description">${mod.html}</section>
<section class="panel" id="gallery" aria-label="Gallery"><ul class="shots">${gallery}</ul></section>
<section class="panel" id="versions" aria-label="Versions">${versions}</section>
</div>
<aside aria-label="About ${esc(mod.name)}">
${block('You need', mod.requires.map(named))}
${block('Works with', mod.worksWith.map(named))}
${block('Links', links)}
<section><h2>Details</h2><dl>
<div><dt>Downloads</dt><dd>${count(mod.downloads, 'download').split(' ')[0]}</dd></div>
${mod.latest ? `<div><dt>Updated</dt><dd>${esc(day(mod.latest.date))}</dd></div>` : ''}
${mod.sides ? `<div><dt>Install on</dt><dd>${esc(mod.sides)}</dd></div>` : ''}
<div><dt>License</dt><dd>${mod.licenseUrl ? outside(mod.licenseUrl, mod.license) : esc(mod.license)}</dd></div>
${mod.credits ? `<div><dt>Credits</dt><dd>${esc(mod.credits)}</dd></div>` : ''}
</dl></section>
</aside>
</div>
<dialog class="viewer" aria-label="Picture">
<img alt="">
<div class="viewer-bar"><p><strong></strong> <span></span></p>
<div><button type="button" data-step="-1">Previous</button><button type="button" data-step="1">Next</button><button type="button" data-close>Close</button></div></div>
</dialog>`;
  return layout(site, {
    title: `${mod.name} - ${site.name}`, text: mod.summary, base: '../', url: `${site.url}${mod.slug}/`,
    image: `${site.url}${mod.slug}/share.jpg`, body, cls: `accent-${mod.slug}`
  });
}

/** GitHub shows this page at any address, so its links start from the site's own address. */
export function missingPage(site) {
  const base = new URL(site.url).pathname;
  const body = `<section class="wrap missing"><h1>This page isn't here</h1><p>The link may be old, or have a typo in it.</p><p><a class="button" href="${base}">See all mods</a></p></section>`;
  return layout(site, { title: `Page not found - ${site.name}`, text: site.description, base, url: site.url, image: `${site.url}${site.featured}/share.jpg`, body });
}
